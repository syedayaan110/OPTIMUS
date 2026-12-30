import test from "node:test";
import assert from "node:assert/strict";
import { activate } from "./enable-shared.mjs";
import { settings, publicSettings } from "../web/shared.js";

const key = "gsk_" + "test-only".repeat(3);
const access = publicSettings(settings({ OPTIMUS_API_KEY: key }));
const owner = { ask: async () => "YES", wait: async () => {} };
function setup(t, status = 200) {
  return t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
    assert.equal(options.headers.Authorization, "Bearer " + key);
    assert(!options.body.includes(key));
    return Response.json(
      { choices: [{ message: { content: "OK" } }] },
      { status },
    );
  });
}
test("owner preflight, production secret, redeployment and independent visitor test", async (t) => {
  const probe = setup(t);
  const calls = [];
  const published = [];
  const ok = await activate(key, {
    ...owner,
    run(args, input) {
      calls.push({ args, input });
      return true;
    },
    async request(url, options) {
      assert.equal(url, "https://optimus-chat.vercel.app/api/shared");
      assert(!JSON.stringify(options).includes(key));
      published.push(options);
      if (published.length === 1) return Response.json({ enabled: false });
      if (!options.method) return Response.json(access);
      assert.equal(options.headers["X-Optimus-Shared"], access.version);
      assert.equal(JSON.parse(options.body).kind, "chat");
      return Response.json({ reply: "OK" });
    },
  });
  assert.equal(ok, true);
  assert.equal(probe.mock.callCount(), 1);
  assert.equal(published.length, 3);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].input, key);
  assert.equal(calls[1].input, undefined);
  assert.equal(calls[1].args[0], "redeploy");
  for (const command of calls) assert(!command.args.join(" ").includes(key));
  for (const arg of [
    "OPTIMUS_API_KEY",
    "production",
    "--sensitive",
    "optimus-chat",
    "ayaan-hasan",
  ])
    assert(calls[0].args.includes(arg));
});
test("unknown key, owner cancellation and provider rejection cannot change production", async (t) => {
  const probe = setup(t, 403);
  const run = t.mock.fn(() => false);
  await assert.rejects(
    activate("sk-unknown-provider", { ...owner, run }),
    /No recognized key/,
  );
  assert.equal(await activate(key, { ask: async () => "NO", run }), false);
  assert.equal(probe.mock.callCount(), 0);
  await assert.rejects(
    activate(key, { ...owner, run }),
    /Provider test failed/,
  );
  assert.equal(probe.mock.callCount(), 1);
  assert.equal(run.mock.callCount(), 0);
});
test("never reports success from deployment status alone or retries a failed visitor prompt", async (t) => {
  setup(t);
  const run = t.mock.fn(() => false);
  await assert.rejects(activate(key, { ...owner, run }), /Production secret/);
  assert.equal(run.mock.callCount(), 1);
  const response = t.mock.fn(async (_url, opt) =>
    opt.method ? new Response("", { status: 429 }) : Response.json(access),
  );
  await assert.rejects(
    activate(key, { ...owner, run: () => true, request: response }),
    /did not answer/,
  );
  assert.equal(response.mock.callCount(), 2);
  const wrong = t.mock.fn(async () =>
    Response.json({ ...access, name: "Different provider" }),
  );
  await assert.rejects(
    activate(key, { ...owner, run: () => true, request: wrong }),
    /expected model/,
  );
  assert(wrong.mock.calls.every((c) => !c.arguments[1].method));
});
