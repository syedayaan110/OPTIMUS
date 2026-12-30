import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import describe, { contract } from "./api/v1.js";
import { createResearchService } from "./research-service.js";
import { submit } from "./public/client.js";
import {
  shortcut,
  localAnswer,
  visibleTurns,
  extension,
  hostCount,
} from "./public/skills.js";

test("OpenAPI, legacy destinations and the hosted rewrites agree", async () => {
  const config = JSON.parse(
    await readFile(new URL("./vercel.json", import.meta.url)),
  );
  assert.deepEqual(
    config.rewrites
      .filter((r) => r.source.startsWith("/api/"))
      .map((r) => r.source)
      .sort(),
    Object.keys(contract.paths).sort(),
  );
  for (const r of config.rewrites.filter((r) => r.source.startsWith("/api/"))) {
    assert.equal(r.source.replace("/v1/", "/"), r.destination);
    assert(config.functions[r.destination.slice(1) + ".js"]);
  }
  const res = {
    setHeader() {},
    status(n) {
      this.n = n;
      return this;
    },
    json(x) {
      return x;
    },
  };
  assert.equal(describe({ method: "GET" }, res).openapi, "3.1.0");
  describe({ method: "PATCH" }, res);
  assert.equal(res.n, 405);
});
const fixed = "latest python version";
const answer = {
  sources: [
    {
      kind: "Official",
      version: "1.0",
      url: "https://www.python.org/downloads/",
    },
  ],
};
test("two visitors share a fixed release fetch and a short cache, never custom queries or credentials", async () => {
  let now = 0,
    calls = 0;
  const lookup = createResearchService(
    async () => {
      calls++;
      return answer;
    },
    () => now,
  );
  await Promise.all(Array.from({ length: 20 }, () => lookup(fixed)));
  assert.equal(calls, 1);
  now += 59999;
  await lookup(fixed);
  assert.equal(calls, 1);
  now++;
  await lookup(fixed);
  assert.equal(calls, 2);
  for (const args of [
    [fixed, "private"],
    [fixed, undefined, undefined, "private"],
    ["python version for a client"],
  ]) {
    await lookup(...args);
    await lookup(...args);
  }
  assert.equal(calls, 8);
});
test("failed and unconfirmed releases are never cached", async () => {
  let calls = 0;
  const lookup = createResearchService(async () => {
    calls++;
    if (calls === 1) throw Error("offline");
    if (calls === 2) return { sources: [] };
    if (calls === 3)
      return {
        sources: [
          ...answer.sources,
          {
            kind: "Release tracker",
            version: "2.0",
            url: "https://endoflife.date/python",
          },
        ],
      };
    return {
      sources: [{ ...answer.sources[0], url: "https://python.org.example/" }],
    };
  });
  await assert.rejects(lookup(fixed), /offline/);
  for (let i = 0; i < 4; i++) await lookup(fixed);
  assert.equal(calls, 5);
});
test("cancelling a shared read leaves the other visitor connected", async () => {
  const client = new AbortController();
  let resolve;
  const lookup = createResearchService(() => new Promise((r) => (resolve = r)));
  const a = lookup(fixed, undefined, client.signal),
    b = lookup(fixed);
  client.abort();
  resolve(answer);
  await assert.rejects(a, { name: "AbortError" });
  assert.deepEqual(await b, answer);
  await assert.rejects(lookup(fixed, undefined, client.signal), {
    name: "AbortError",
  });
});
test("private planner, preference filter and checklist do not call a model", () => {
  const list = ["A", "B", "C", "D", "E"].map((t) => "• " + t).join("\n");
  for (const phrase of [
    "/day",
    "plan my day",
    "mera din plan karo",
    "आज की योजना बनाओ",
    "میرے دن کا منصوبہ بناؤ",
  ]) {
    const out = localAnswer(shortcut(phrase), () => list).content;
    assert.match(out, /90–115 min +D/);
    assert.match(out, /Later\n• E/);
  }
  assert.match(
    localAnswer(shortcut("/day"), () => "No open tasks.").content,
    /No open tasks/,
  );
  assert.equal(
    localAnswer(shortcut("/recall math FAST"), () => "• Fast maths\n• Physics")
      .content,
    "• Fast maths",
  );
  assert.deepEqual(localAnswer(shortcut("/tasks Read; Practise; Read")).plan, [
    "Read",
    "Practise",
  ]);
  assert.equal(
    localAnswer(shortcut("/tasks Read; https://example.com")).plan,
    undefined,
  );
  assert.equal(shortcut("plan my day on Mars"), null);
});
const pair = (content) => [
  { role: "user", content },
  { role: "assistant", content: "ok" },
];
test("cross-device continuation never overwrites an edited or truncated conversation", () => {
  const a = pair("topic"),
    b = pair("next");
  assert.deepEqual(extension(a, [...a, ...b]), b);
  for (const incoming of [
    a,
    b,
    [...b, ...a],
    [...a, b[0]],
    [...a, ...b].reverse(),
  ])
    assert.deepEqual(extension(a, incoming), []);
  assert.deepEqual(
    extension([{ ...a[0], file: true }, a[1]], [...a, ...b]),
    [],
  );
});
test("cloud and owner contexts stop at a private boundary", () => {
  for (const flag of ["localOnly", "file", "private", "error"]) {
    const later = pair("public");
    const turns = [
      ...pair("old"),
      { role: "assistant", content: "hidden", [flag]: true },
      ...later,
    ];
    for (const engine of ["shared", "cloud"])
      assert.deepEqual(visibleTurns(turns, engine), later);
    assert.deepEqual(visibleTurns(turns, "ollama"), turns);
  }
  assert.equal(
    hostCount(
      [
        "https://a.example",
        "https://www.a.example/p",
        "invalid",
        "http://b.example",
      ].map((url) => ({ url })),
    ),
    1,
  );
});
test("transport honors cancellation, rejects bad data and never retries failed calls", async (t) => {
  const signal = new AbortController().signal;
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (path, opts) => {
    assert.equal(path, "/api/chat");
    assert.equal(opts.cache, "no-store");
    assert.equal(opts.redirect, "error");
    calls++;
    if (calls === 1)
      return Response.json({ error: "Quota reached" }, { status: 429 });
    if (calls === 2) return new Response("not json");
    if (calls === 3) throw Error("offline");
    if (opts.signal.aborted) throw opts.signal.reason;
    return Response.json(
      { reply: "ok" },
      { headers: { "X-Optimus-Model": "demo" } },
    );
  });
  const send = (s = signal) => submit("chat", {}, {}, s);
  await assert.rejects(send(), /Quota reached/);
  await assert.rejects(send(), /unreadable/);
  await assert.rejects(send(), /offline/);
  await assert.rejects(send(AbortSignal.abort()), { name: "AbortError" });
  assert.equal((await send()).model, "demo");
  assert.equal(calls, 5);
});
