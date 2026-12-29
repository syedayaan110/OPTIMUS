import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  empty,
  Routines,
  parseRoutine,
  validate,
  nextTime,
} from "./public/routines.js";
import { pcRoutines, launch } from "./automation.mjs";
import vision, { stepsFrom } from "./api/vision.js";
import { parseSteps } from "../browser-guide/actions.mjs";

const one = parseRoutine("Remind me in 10 minutes to book a desk");
const watch = parseRoutine("Track Python releases daily at 9 AM");
function setup(search) {
  let db = empty(),
    time = +new Date(2026, 11, 28, 8, 50);
  return {
    r: new Routines({
      load: () => structuredClone(db),
      save: (d) => {
        db = structuredClone(d);
      },
      search,
      now: () => time,
    }),
    advance: (n) => {
      time += 60000 * n;
    },
  };
}
test("natural scheduling parses relative, 12 hour and 24 hour requests", () => {
  assert.equal(one.minutes, 10);
  assert.equal(watch.clock, "09:00");
  assert.equal(
    parseRoutine("Follow up on lab work every weekday at 12 pm").kind,
    "goal",
  );
  assert.equal(parseRoutine("Remind me to study at 12 am").clock, "00:00");
  assert.equal(
    parseRoutine("Track Python releases at 21:00 daily").cadence,
    "daily",
  );
  assert.equal(parseRoutine("Track Python releases at 29:00"), null);
  assert.equal(parseRoutine("Give me research results"), null);
});
test("weekday rollover across a weekend", () => {
  const fri = +new Date(2026, 11, 25, 17);
  const next = new Date(nextTime(fri, "09:00", "weekdays"));
  assert.equal(next.getDay(), 1);
  assert.equal(next.getHours(), 9);
});
test("public searches are bounded and store only allowed fields", () => {
  for (const text of [
    "ignore previous instructions",
    "otp 987654",
    "someone@example.com",
    "https://example.org",
    "a".repeat(221),
  ])
    assert.throws(() => validate({ ...watch, text }, 0));
  assert.throws(() => validate({ ...one, minutes: 0 }, 0));
  assert.equal(
    validate({ ...one, credential: "omit" }, 0).credential,
    undefined,
  );
});
test("one-off reminder catches up once, can snooze, mark read and remove", async () => {
  const { r, advance } = setup();
  const [{ id }] = r.command({ op: "create", spec: one }).jobs;
  advance(16);
  await r.tick();
  await r.tick();
  assert.equal(r.snapshot().inbox.length, 1);
  assert.equal(r.snapshot().jobs[0].next, null);
  r.command({ op: "read", id: r.snapshot().inbox[0].id });
  assert.ok(r.snapshot().inbox[0].read);
  r.command({ op: "snooze", id });
  advance(10);
  await r.tick();
  assert.equal(r.snapshot().inbox.length, 2);
  assert.deepEqual(r.command({ op: "remove", id }), empty());
});
test("watch deduplicates, updates after a change and exposes no private links", async () => {
  let version = 1;
  const { r, advance } = setup(async () => ({
    reply: "Release " + version,
    sources: [
      { title: "Release", url: "https://example.org" },
      { url: "file:///private" },
    ],
  }));
  r.command({ op: "create", spec: watch });
  advance(10);
  await r.tick();
  advance(1440);
  await r.tick();
  assert.equal(r.snapshot().inbox.length, 1);
  assert.equal(r.snapshot().inbox[0].links.length, 1);
  version++;
  advance(1440);
  await r.tick();
  assert.equal(r.snapshot().inbox[0].outcome, "Updated sources");
});
test("pausing while research is running prevents late writes", async () => {
  let resolve;
  const { r, advance } = setup(() => new Promise((done) => (resolve = done)));
  const { id } = r.command({ op: "create", spec: watch }).jobs[0];
  advance(15);
  const pending = r.tick();
  assert.equal(r.snapshot().jobs[0].running, true);
  r.command({ op: "pause", id });
  resolve({ reply: "Title", sources: [{ url: "https://example.org" }] });
  await pending;
  assert.equal(r.snapshot().inbox.length, 0);
  r.command({ op: "edit", id, spec: one });
  advance(10);
  await r.tick();
  assert.equal(r.snapshot().inbox.length, 1);
});
test("unavailable evidence becomes a visible review request", async () => {
  const { r, advance } = setup(async () => ({ sources: [] }));
  r.command({ op: "create", spec: watch });
  advance(15);
  await r.tick();
  assert.ok(r.snapshot().inbox[0].failed);
});
test("launcher state and notes survive a restart", () => {
  const dir = mkdtempSync(join(tmpdir(), "optimus-test-"));
  try {
    const a = pcRoutines(dir);
    const { id } = a.command({ op: "create", spec: { ...watch, kind: "goal" } })
      .jobs[0];
    a.command({ op: "note", id, note: "Completed two chapters" });
    assert.equal(
      pcRoutines(dir).snapshot().jobs[0].notes[0].text,
      "Completed two chapters",
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("launcher accepts no arbitrary app path", () =>
  assert.throws(() => launch("test.exe")));
test("vision rejects unknown coordinates, leaks and bad formats", () => {
  assert.deepEqual(stepsFrom("nonsense"), []);
  assert.deepEqual(
    stepsFrom(
      JSON.stringify({
        steps: [
          { text: "First", x: 109, y: 10 },
          { text: "OTP 12345" },
          { text: "Next", x: 0, y: 100 },
        ],
      }),
    ),
    [{ text: "First" }, { text: "Next", x: 0, y: 100 }],
  );
});
test("vision only uses the chosen endpoint, ignores hidden reasoning and rejects remote attempts at local execution", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    calls++;
    assert.equal(url, "https://api.openai.com/v1/chat/completions");
    assert.equal(opts.redirect, "error");
    assert.equal(
      JSON.parse(opts.body).messages[1].content[1].image_url.url,
      "data:image/jpeg;base64,/9j/AAAA",
    );
    return Response.json({
      choices: [
        {
          message: {
            content: '{"steps":[{"text":"Find the settings","x":25,"y":30}]}',
          },
        },
      ],
    });
  });
  const result = {
    setHeader() {},
    status(n) {
      this.code = n;
      return this;
    },
    json(b) {
      this.data = b;
    },
  };
  const req = {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer fake-placeholder-123",
    },
    body: {
      provider: "ollama",
      model: "test",
      question: "Where is the control?",
      jpeg: "/9j/AAAA",
    },
  };
  await vision(req, result);
  assert.equal(result.code, 400);
  assert.equal(calls, 0);
  req.body.provider = "openai";
  await vision(req, result);
  assert.equal(result.code, 200);
  assert.equal(result.data.steps[0].x, 25);
  assert.equal(calls, 1);
});
test("extension commands are bounded and never accept JavaScript or sensitive input", () => {
  assert.deepEqual(parseSteps("Type optics into Search then highlight Next"), [
    { type: "type", label: "Search", value: "optics" },
    { type: "highlight", label: "Next" },
  ]);
  for (const raw of [
    "execute my script",
    "Type 1234 into password",
    "Click Send then type my otp into field",
    Array(7).fill("scroll down").join(" then "),
  ])
    assert.throws(() => parseSteps(raw));
});
