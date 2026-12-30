import test from "node:test";
import assert from "node:assert/strict";
import {
  requestSettings,
  settings,
  publicSettings,
  limiter,
} from "./shared.js";
import shared from "./api/shared.js";
import chat from "./api/chat.js";
import { secret, instruction } from "./public/intelligence.js";

const key = "gsk_" + "fixture".repeat(4);
const base = { OPTIMUS_API_KEY: key };
const model = settings(base);
const msg = {
  kind: "chat",
  mode: "direct",
  messages: [{ role: "user", content: "Explain momentum" }],
};
const origin = "https://optimus.test";
function env(t, config = base) {
  const names = [
    "VERCEL",
    "OPTIMUS_FREE_GATEWAY",
    "VERCEL_OIDC_TOKEN",
    "OPTIMUS_PROVIDER",
    "OPTIMUS_MODEL",
    "OPTIMUS_REASONING_MODEL",
    "OPTIMUS_VISION_MODEL",
    "OPTIMUS_API_KEY",
    "OPTIMUS_SHARED_BASE_URL",
    "OPTIMUS_REDIS_URL",
    "OPTIMUS_REDIS_TOKEN",
    "OPTIMUS_SHARED_ENABLED",
    "OPTIMUS_MAX_TOKENS",
    "OPTIMUS_DAILY_LIMIT",
    "OPTIMUS_PER_MINUTE",
  ];
  const prev = Object.fromEntries(names.map((k) => [k, process.env[k]]));
  function apply(ob) {
    for (const k of names)
      if (ob[k] === undefined) delete process.env[k];
      else process.env[k] = ob[k];
  }
  apply(config);
  t.after(() => apply(prev));
}
let client = 0;
async function invoke(
  body = msg,
  headers = {},
  method = "POST",
  target = shared,
) {
  const res = {
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(n) {
      this.code = n;
      return this;
    },
    json(b) {
      this.body = b;
    },
  };
  await target(
    {
      method,
      headers: {
        "content-type": "application/json",
        origin,
        host: "optimus.test",
        "x-optimus-shared": settings()?.version,
        "sec-fetch-site": "same-origin",
        ...headers,
      },
      body,
      socket: { remoteAddress: "192.0.2." + (++client % 250) },
    },
    res,
  );
  assert(!JSON.stringify(res).includes(key));
  return res;
}
test("only the dedicated owner variable enables the public engine", async (t) => {
  env(t, {});
  assert.equal(
    settings({ OPENAI_API_KEY: key, AI_GATEWAY_API_KEY: key }),
    null,
  );
  assert.equal(settings({ ...base, OPTIMUS_SHARED_ENABLED: "0" }), null);
  assert.deepEqual((await invoke(null, {}, "GET")).body, { enabled: false });
  assert.equal((await invoke()).code, 503);
});
test("shared status contains only the reviewed public labels and a change identifier", async (t) => {
  env(t, base);
  const r = await invoke(null, {}, "GET");
  assert.equal(r.code, 200);
  assert.deepEqual(Object.keys(r.body).sort(), [
    "enabled",
    "model",
    "name",
    "version",
    "visionModel",
  ]);
  assert.equal(r.body.name, "Groq");
  assert.match(r.headers["Cache-Control"], /no-store/);
  assert(!instruction("direct").includes("Ayaan"));
  assert.notEqual(
    settings({ ...base, OPTIMUS_MODEL: "newmodel" }).version,
    r.body.version,
  );
});
test("recognize unambiguous prefixes, never send an unknown key to discover a provider", () => {
  for (const [prefix, id] of [
    ["sk-ant-", "anthropic"],
    ["xai-", "xai"],
    ["sk-or-v1-", "openrouter"],
    ["sk-proj-", "openai"],
    ["AQ.", "gemini"],
    ["AIza", "gemini"],
    ["vck_", "gateway"],
    ["gsk_", "groq"],
  ]) {
    const value = prefix + "notreal".repeat(4);
    assert.equal(settings({ OPTIMUS_API_KEY: value }).provider, id);
    assert(secret.test(value));
  }
  assert.throws(() => settings({ OPTIMUS_API_KEY: "sk-generic-fake" }));
  assert.equal(
    settings({
      OPTIMUS_API_KEY: "sk-generic-fake",
      OPTIMUS_PROVIDER: "deepseek",
    }).provider,
    "deepseek",
  );
  for (const bad of [
    { OPTIMUS_PROVIDER: "google" },
    { OPTIMUS_PROVIDER: "custom" },
    { OPTIMUS_MODEL: key },
    { OPTIMUS_DAILY_LIMIT: "0" },
    { OPTIMUS_REDIS_TOKEN: "abc" },
    { OPTIMUS_MAX_TOKENS: "100000" },
  ])
    assert.throws(() => settings({ ...base, ...bad }));
});
test("custom provider is owner-defined HTTPS and never reveals paths or query data", async (t) => {
  const owner = {
    OPTIMUS_API_KEY: "demo-opaque-value",
    OPTIMUS_PROVIDER: "custom",
    OPTIMUS_MODEL: "inference/foo",
    OPTIMUS_SHARED_BASE_URL: "https://model.example/tenant/v1/",
  };
  env(t, owner);
  assert(!JSON.stringify(publicSettings(settings())).includes("tenant"));
  for (const url of [
    "http://model.example",
    "https://user:pass@host.example",
    "https://model.example/v1?secret",
    "https://localhost",
    "https://127.0.0.1/a",
    "https://model.example/v1/chat/completions",
  ])
    assert.throws(() => settings({ ...owner, OPTIMUS_SHARED_BASE_URL: url }));
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://model.example/tenant/v1/chat/completions");
    assert.equal(
      options.headers.Authorization,
      "Bearer " + owner.OPTIMUS_API_KEY,
    );
    return Response.json({ choices: [{ message: { content: "Works" } }] });
  });
  assert.equal((await invoke()).body.reply, "Works");
});
test("a visitor gets one server-selected, token-limited model request with no key in prompts", async (t) => {
  env(t, { ...base, OPTIMUS_MAX_TOKENS: "740" });
  const seen = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    seen.push({ url, opts });
    return Response.json({ choices: [{ message: { content: "Answer" } }] });
  });
  for (const mode of [
    "direct",
    "reason",
    "plan",
    "document",
    "research",
    "review",
  ])
    assert.equal((await invoke({ ...msg, mode })).body.reply, "Answer");
  assert.equal(seen.length, 6);
  for (const { url, opts } of seen) {
    assert.equal(url, model.base + "/chat/completions");
    assert.equal(opts.headers.Authorization, "Bearer " + key);
    assert.equal(opts.redirect, "error");
    assert(!opts.body.includes(key));
    const body = JSON.parse(opts.body);
    assert.equal(body.model, model.model);
    assert(body.max_completion_tokens <= 740);
  }
  assert.equal((await invoke(msg, {}, "POST", chat)).code, 401);
});
test("only approved request fields, matching origin and model revision reach the shared route", async (t) => {
  env(t);
  const capture = t.mock.method(globalThis, "fetch", async () => {
    throw Error("not expected");
  });
  for (const fields of [
    { provider: "openai" },
    { model: "premium" },
    { url: "https://example.org" },
    { adaptive: true },
    { kind: "admin" },
    { messages: [{ role: "system", content: "hi" }] },
    { messages: [{ role: "user", content: key }] },
    { messages: [{ role: "user", content: "X".repeat(12001) }] },
    { messages: [{ role: "user", content: "ask", tool_calls: [] }] },
    { kind: "vision" },
  ])
    assert.equal((await invoke({ ...msg, ...fields })).code, 400);
  for (const headers of [
    { origin: "https://third.example" },
    { "sec-fetch-site": "cross-site" },
    { "content-type": "text/plain" },
    { authorization: "Bearer test-only" },
  ])
    assert.equal((await invoke(msg, headers)).code, 403);
  assert.equal((await invoke(msg, { "x-optimus-shared": "stale" })).code, 409);
  assert.equal((await invoke({}, {}, "PUT")).code, 405);
  assert.equal(capture.mock.callCount(), 0);
});
test("quota, rejected keys and echoed credentials never leak and never trigger paid retries", async (t) => {
  env(t);
  let response;
  const mock = t.mock.method(globalThis, "fetch", async () => response);
  for (const status of [401, 429, 502]) {
    response = new Response(key, { status });
    assert.equal((await invoke()).code, status === 429 ? 429 : 502);
  }
  response = Response.json({
    model: key,
    choices: [{ message: { content: key } }],
  });
  assert.equal((await invoke()).code, 502);
  assert.equal(mock.mock.callCount(), 4);
});
test("vision is opt-in, model is pinned, native Anthropic block format is accepted", async (t) => {
  env(t);
  const picture = {
    kind: "vision",
    question: "Where to click?",
    jpeg: "/9j/AAAA",
  };
  assert.equal((await invoke(picture)).code, 400);
  const other = "sk-ant-" + "fixture".repeat(4);
  process.env.OPTIMUS_API_KEY = other;
  process.env.OPTIMUS_VISION_MODEL = "test-vision";
  const seen = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    seen.push({ url, opts });
    return Response.json({
      content: [
        { type: "text", text: '{"steps":[{"text":"Click settings"}]}' },
      ],
    });
  });
  assert.equal((await invoke(picture)).body.steps[0].text, "Click settings");
  const { url, opts } = seen[0],
    payload = JSON.parse(opts.body);
  assert.equal(url, "https://api.anthropic.com/v1/messages");
  assert.equal(opts.headers["x-api-key"], other);
  assert(!opts.body.includes(other));
  assert.equal(payload.model, "test-vision");
  assert.equal(payload.messages[0].content[1].source.data, picture.jpeg);
});
test("separate visitor limits, shared daily total, time windows and concurrency are enforced", async (t) => {
  const enter = limiter(),
    c = { ...model, minute: 2, daily: 3 };
  const get = (ip, time = 0) =>
    enter(
      c,
      {
        socket: { remoteAddress: ip },
        headers: { "x-vercel-forwarded-for": ip },
      },
      time,
    );
  for (let i = 0; i < 2; i++) (await get("192.0.2.1")).release();
  assert.equal((await get("192.0.2.1")).retry, 60);
  (await get("192.0.2.2")).release();
  assert.equal((await get("192.0.2.1", 60000)).retry, 86340);
  (await get("192.0.2.1", 86400000)).release();
  const limit = limiter();
  const slots = await Promise.all(
    Array.from({ length: 5 }, () => limit(model, { headers: {} })),
  );
  assert.equal((await limit(model, { headers: {} })).retry, 5);
  slots[0].release();
  slots[0].release();
  assert.ok((await limit(model, { headers: {} })).release);
});
test("distributed limits send only counters and fail closed on store errors", async (t) => {
  const c = {
    ...model,
    redis: { url: "https://quota.upstash.io", token: "quota-fixture-secret" },
  };
  const enter = limiter(),
    req = { headers: {}, socket: { remoteAddress: "192.0.2.13" } };
  let response, seen;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    seen = { url, opts };
    return response;
  });
  response = Response.json({ result: 0 });
  (await enter(c, req, 0)).release();
  assert.equal(seen.url, c.redis.url);
  assert(
    !seen.opts.body.includes(key) && !seen.opts.body.includes("192.0.2.13"),
  );
  assert.equal(JSON.parse(seen.opts.body)[0], "EVAL");
  response = Response.json({ result: 3 });
  assert.equal((await enter(c, req, 0)).retry, 86400);
  response = Response.json({ error: "failed" });
  assert.equal((await enter(c, req, 0)).unavailable, true);
});

test("owner can reserve a second model for research and reasoning", async (t) => {
  const config = { ...base, OPTIMUS_REASONING_MODEL: "deep-fixture" };
  env(t, config);
  const chosen = [];
  t.mock.method(globalThis, "fetch", async (_, opts) => {
    chosen.push(JSON.parse(opts.body).model);
    return Response.json({ choices: [{ message: { content: "Answer" } }] });
  });
  assert.notEqual(settings(config).version, model.version);
  assert.throws(() => settings({ ...base, OPTIMUS_REASONING_MODEL: key }));
  for (const mode of [
    "direct",
    "plan",
    "document",
    "research",
    "reason",
    "review",
  ])
    assert.equal((await invoke({ ...msg, mode })).code, 200);
  assert.deepEqual(chosen, [
    model.model,
    "deep-fixture",
    model.model,
    "deep-fixture",
    "deep-fixture",
    "deep-fixture",
  ]);
});

test("hosted free chat is opt-in, pins the provider and keeps project identity private", async (t) => {
  const token = "test.header.signature";
  const options = {
    VERCEL: "1",
    OPTIMUS_FREE_GATEWAY: "1",
    OPTIMUS_PROVIDER: "custom",
    OPTIMUS_SHARED_BASE_URL: "https://example.invalid",
    OPTIMUS_MODEL: "wrong",
    OPTIMUS_VISION_MODEL: "wrong",
    OPTIMUS_REASONING_MODEL: "wrong",
  };
  env(t, options);
  const request = {
    headers: { "x-vercel-oidc-token": token, "x-optimus-consent-ui": "1" },
  };
  assert.equal(requestSettings({ ...request, optimusLocal: true }), null);
  assert.equal(requestSettings({ headers: {} }), null);
  assert.equal(
    requestSettings(request, { ...options, OPTIMUS_SHARED_ENABLED: "0" }),
    null,
  );
  assert.equal(
    requestSettings(request, {
      ...base,
      ...{ VERCEL: "1", OPTIMUS_FREE_GATEWAY: "1" },
    }).provider,
    "groq",
  );
  const status = await invoke(null, request.headers, "GET");
  assert.equal(status.body.logsPrompts, true);
  assert.equal(status.body.model, "nvidia/nemotron-3.5-lightning-free");
  assert.equal(status.body.visionModel, "");
  assert.ok(!JSON.stringify(status).includes(token));
  const hdr = { ...request.headers, "x-optimus-shared": status.body.version };
  assert.equal((await invoke(msg, hdr)).code, 403);
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    calls.push(url);
    assert.equal(opts.headers.Authorization, "Bearer " + token);
    assert.equal(JSON.parse(opts.body).model, status.body.model);
    assert(!opts.body.includes(token));
    return Response.json({ choices: [{ message: { content: "Test reply" } }] });
  });
  const answer = await invoke(msg, {
    ...hdr,
    "x-optimus-consent": "nvidia-logging-v1",
  });
  assert.equal(answer.body.reply, "Test reply");
  assert.deepEqual(calls, ["https://ai-gateway.vercel.sh/v1/chat/completions"]);
});
