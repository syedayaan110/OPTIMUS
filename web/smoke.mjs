// Optional live checks. Sends only these fixed, public topics. No credentials.
import assert from "node:assert/strict";
const origin = process.argv[2] || "http://127.0.0.1:8787";
const checks = [
  [
    "latest Python version",
    (x) =>
      x.sources.some(
        (s) =>
          s.kind === "Official" &&
          s.version &&
          new URL(s.url).hostname === "www.python.org",
      ),
  ],
  [
    "latest Node.js version",
    (x) =>
      x.sources.some(
        (s) =>
          /^v\d+\.\d+\.\d+$/.test(s.version) &&
          new URL(s.url).hostname === "nodejs.org",
      ),
  ],
  [
    "official MDN Fetch API documentation",
    (x) =>
      x.sources.some((s) => s.url.startsWith("https://developer.mozilla.org/")),
  ],
  [
    "research effects of sleep deprivation on memory",
    (x) =>
      x.sources.some((s) => s.kind === "Abstract") &&
      new Set(x.sources.map((s) => new URL(s.url).hostname)).size >= 2,
  ],
  [
    "fact check is Python 3.1.0 the latest version?",
    (x) => x.reply.includes("differs from"),
  ],
  [
    "weather in Lucknow",
    (x) =>
      x.sources.some((s) => s.kind === "Forecast" && s.text.includes("°C")),
  ],
  [
    "research hfjkzqflxxxv",
    (x) => x.sources.length === 0 && x.reply.includes("could not verify"),
  ],
];
let failures = 0;
for (const [question, ok] of checks) {
  const start = performance.now();
  try {
    const r = await fetch(origin + "/api/research", {
      method: "POST",
      redirect: "error",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
      signal: AbortSignal.timeout(35000),
    });
    assert.equal(r.status, 200);
    const data = await r.json();
    assert(Array.isArray(data.sources) && data.sources.length <= 6);
    const markers = [...data.reply.matchAll(/\[(\d+)\]/g)];
    if (data.sources.length) assert(markers.length > 0);
    for (const [, index] of markers) {
      const src = data.sources[Number(index) - 1];
      assert(src?.text.trim() && new URL(src.url).protocol === "https:");
    }
    assert(ok(data), "Missing expected evidence");
    console.log(
      "PASS",
      question,
      Math.round(performance.now() - start) + "ms",
      data.sources.map((s) => new URL(s.url).hostname).join(", "),
    );
  } catch (e) {
    console.error("FAIL", question, e.message);
    failures++;
  }
}
console.log(
  checks.length - failures + "/" + checks.length,
  "live checks passed",
);
process.exitCode = failures ? 1 : 0;
