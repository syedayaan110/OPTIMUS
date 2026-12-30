import { test } from "node:test";
import assert from "node:assert/strict";
import { ownerEndpoint } from "./api/owner.js";
import { createVault, host, resolveSettings, configFor } from "./vault.js";
import { handleChat } from "./api/chat.js";
import { publicSettings } from "./shared.js";
import { sharedBudget } from "./budget.js";
import { exactPercent } from "./public/skills.js";
import { instruction } from "./public/intelligence.js";

const code = "optown_" + "a".repeat(64);
const key = "gsk_" + "test".repeat(8);
const env = {
  OPTIMUS_OWNER_CODE: code,
  OPTIMUS_VAULT_KEY: "b".repeat(64),
  BLOB_READ_WRITE_TOKEN: "fixture-storage",
  VERCEL_ENV: "production",
};
const headers = {
  host,
  origin: "https://" + host,
  "content-type": "application/json",
  authorization: "Bearer " + code,
};
const save = {
  action: "save",
  revision: "empty",
  key,
  model: "",
  provider: "groq",
};
function fixture() {
  let bytes,
    tag = 0;
  const io = {
    async get(_path, options) {
      assert.equal(options.access, "private");
      assert.equal(options.useCache, false);
      if (!bytes) return null;
      return {
        statusCode: 200,
        blob: { etag: String(tag), size: bytes.length },
        stream: new Response(bytes).body,
      };
    },
    async put(_path, data, options) {
      assert.equal(options.access, "private");
      assert.equal(options.addRandomSuffix, false);
      if (bytes) assert.equal(options.ifMatch, String(tag));
      else assert.equal(options.allowOverwrite, false);
      assert(!data.includes(key));
      tag++;
      bytes = data;
    },
  };
  return {
    store: createVault(async () => io),
    restart: () => createVault(async () => io),
    writes: () => tag,
  };
}
async function invoke(handler, body, override = {}) {
  const res = {
    setHeader() {},
    status(n) {
      this.code = n;
      return this;
    },
    json(data) {
      this.data = data;
    },
  };
  await handler(
    { method: "POST", headers: { ...headers, ...override }, body },
    res,
  );
  for (const value of [
    code,
    key,
    env.OPTIMUS_VAULT_KEY,
    env.BLOB_READ_WRITE_TOKEN,
  ])
    assert(!JSON.stringify(res).includes(value));
  return res;
}
test("an owner can activate once, restart the service, share one credential, rotate and remove it", async (t) => {
  const f = fixture(),
    handler = ownerEndpoint(env, f.store);
  const prompts = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
    assert.equal(opts.headers.Authorization, "Bearer " + key);
    assert(!opts.body.includes(key));
    const body = JSON.parse(opts.body);
    prompts.push(body);
    return Response.json({ choices: [{ message: { content: "OK" } }] });
  });
  const before = await invoke(handler, { action: "status" });
  assert.deepEqual(before.data.active, { enabled: false });
  const saved = await invoke(handler, save);
  assert.equal(saved.code, 200);
  assert.equal(prompts.length, 1);
  assert(prompts[0].max_completion_tokens <= 256);
  const store = f.restart();
  for (const content of ["visitor one", "visitor two"]) {
    const c = await resolveSettings({ headers: { host } }, env, store);
    assert.deepEqual(publicSettings(c), saved.data.active);
    const res = await invoke(
      (req, res) => handleChat(req, res, { ...c, gate: async () => true }),
      {
        provider: c.provider,
        model: c.model,
        messages: [{ role: "user", content }],
      },
      { authorization: undefined },
    );
    assert.equal(res.code, 200);
    assert.equal(res.data.reply, "OK");
    assert.equal(prompts.at(-1).messages.length, 2);
    assert.equal(prompts.at(-1).messages[1].content, content);
  }
  assert.equal(prompts.length, 3);
  const denied = await invoke(handler, save);
  assert.equal(denied.code, 409);
  assert.equal(prompts.length, 3);
  const replacement = key + "fresh";
  const rotated = await invoke(
    ownerEndpoint(env, store, async () => true),
    { ...save, revision: saved.data.revision, key: replacement },
  );
  assert.equal(rotated.code, 200);
  assert.equal((await f.restart().read(env)).config.key, replacement);
  const removed = await invoke(handler, {
    action: "remove",
    revision: rotated.data.revision,
  });
  assert.equal(removed.data.active.enabled, false);
  assert.equal(await resolveSettings({ headers: { host } }, env, store), null);
  assert.equal(f.writes(), 3);
});
test("wrong site, missing authentication, expired settings and arbitrary destinations fail before the provider", async (t) => {
  const f = fixture(),
    probe = t.mock.fn(async () => true),
    handler = ownerEndpoint(env, f.store, probe);
  for (const override of [
    { authorization: "" },
    { authorization: "Bearer " + code + "X" },
    { origin: "https://other.example" },
    { host: "preview.example" },
    { "sec-fetch-site": "cross-site" },
    { "content-type": "text/plain" },
  ]) {
    assert.equal((await invoke(handler, save, override)).code, 403);
  }
  for (const bad of [
    { provider: "openai" },
    { provider: "custom" },
    { key: code },
    { base: "https://other.example" },
    { model: "https://other.example" },
    { provider: "", key: "sk-ambiguous-fixture" },
  ]) {
    assert.equal((await invoke(handler, { ...save, ...bad })).code, 400);
  }
  for (const blocked of [
    { VERCEL_ENV: "preview" },
    { OPTIMUS_API_KEY: key },
    { OPTIMUS_SHARED_ENABLED: "0" },
  ]) {
    assert.equal(
      (
        await invoke(
          ownerEndpoint({ ...env, ...blocked }, f.store, probe),
          save,
        )
      ).code,
      409,
    );
  }
  assert.equal(probe.mock.callCount(), 0);
  assert.equal(f.writes(), 0);
});
test("a provider rejection cannot overwrite a working credential", async (t) => {
  const f = fixture();
  const prior = await f.store.save(
    env,
    await f.store.read(env),
    configFor(save, env),
  );
  const probe = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ error: "rejected" }, { status: 401 }),
  );
  const result = await invoke(ownerEndpoint(env, f.store), {
    ...save,
    revision: prior.revision,
    key: key + "replacement",
  });
  assert.equal(result.code, 422);
  assert.equal(probe.mock.callCount(), 1);
  assert.equal(f.writes(), 1);
  assert.equal((await f.store.read(env)).config.key, key);
});
test("a generic key requires an explicit provider and custom destinations are pinned", () => {
  const raw = {
    key: "sk-fixture-vendor",
    provider: "deepseek",
    model: "example",
  };
  assert.equal(configFor(raw, env).provider, "deepseek");
  const custom = { ...raw, provider: "custom" };
  const base = "https://vendor.example/v1";
  assert.equal(
    configFor(custom, { ...env, OPTIMUS_OWNER_BASE_URL: base }).base,
    base,
  );
  assert.throws(() =>
    configFor(
      { ...custom, base },
      { ...env, OPTIMUS_OWNER_BASE_URL: "https://elsewhere.example/v1" },
    ),
  );
});
test("compact context preserves full user requests, detailed replies, follow-ups and owner ceilings", () => {
  const history = Array.from({ length: 8 }, (_, i) => ({
    role: i % 2 ? "assistant" : "user",
    content: "earlier ".repeat(120),
  }));
  const turn = (content) => [...history, { role: "user", content }];
  const q = turn("What is the capital of Nepal?");
  const short = sharedBudget("direct", q, 2400, false);
  assert.equal(short.turns.length, 3);
  assert.equal(short.system.length < instruction("direct").length, true);
  assert.equal(short.maximum, 480);
  assert.equal(short.turns.at(-1), q.at(-1));
  for (const text of [
    "How do these prior steps work?",
    "What was my first message?",
    "Write a detailed essay",
    "और बताओ",
  ]) {
    const all = turn(text);
    assert.deepEqual(sharedBudget("direct", all, 2400, false).turns, all);
  }
  for (const mode of [
    "direct",
    "review",
    "reason",
    "research",
    "document",
    "plan",
  ])
    assert.equal(sharedBudget(mode, q, 125, true).maximum, 125);
  assert.equal(
    sharedBudget("direct", turn("Write an essay"), 2400, false).maximum,
    1600,
  );
  assert.equal(sharedBudget("reason", q, 2400, true).maximum, 2400);
});
test("percentage calculations use decimal arithmetic and decline ambiguous requests", () => {
  for (const [input, expected] of [
    ["12.5% of 19.99", "2.49875"],
    ["5 percent of 10000000000000000001", "500000000000000000.05"],
    ["What is -2% of 150?", "-3"],
    ["0% of 100", "0"],
  ])
    assert.equal(exactPercent(input).split(" = ")[1], expected);
  assert.equal(exactPercent("Explain how to find 7% of 300"), null);
});
