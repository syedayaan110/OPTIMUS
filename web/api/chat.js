import { instruction, secret } from "../public/intelligence.js";

const FAST = "google/gemini-2.5-flash-lite",
  STRONG = "google/gemini-2.5-flash";
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const fail = (code, error) => res.status(code).json({ error });
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return fail(405, "Use POST.");
  }
  const key = String(req.headers.authorization || "").match(
    /^Bearer ([^\s]{10,512})$/,
  )?.[1];
  if (!key) return fail(401, "Your own AI Gateway API key is required.");
  let body;
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  } catch {
    return fail(400, "Invalid JSON.");
  }
  const { messages: m, mode = "direct", adaptive = false } = body || {};
  if (
    !["direct", "reason", "research", "document"].includes(mode) ||
    typeof adaptive !== "boolean" ||
    !Array.isArray(m) ||
    m.length < 1 ||
    m.length > 12 ||
    m.some(
      (x) =>
        !x ||
        !["user", "assistant"].includes(x.role) ||
        typeof x.content !== "string" ||
        !x.content.trim() ||
        x.content.length > 12000 ||
        x.content.includes(key) ||
        secret.test(x.content),
    ) ||
    m.reduce((n, x) => n + x.content.length, 0) > 40000 ||
    m.at(-1).role !== "user"
  )
    return fail(400, "Invalid, sensitive or oversized conversation.");
  const strong = adaptive && mode !== "direct";
  const deadline = AbortSignal.timeout(48000);
  for (const model of strong ? [STRONG, FAST] : [FAST]) {
    try {
      const r = await fetch(
        "https://ai-gateway.vercel.sh/v1/chat/completions",
        {
          method: "POST",
          redirect: "error",
          headers: {
            Authorization: "Bearer " + key,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: instruction(mode) },
              ...m.map(({ role, content }) => ({ role, content })),
            ],
            max_tokens: strong ? 3500 : 1500,
            temperature: mode === "direct" ? 0.5 : 0.15,
          }),
          signal: deadline,
        },
      );
      if ([401, 403].includes(r.status)) return fail(401, "API key rejected.");
      if (r.status === 402 || r.status === 429)
        return fail(429, "Provider rate or credit limit reached.");
      if (!r.ok) {
        if (model === STRONG && [404, 502, 503, 504].includes(r.status))
          continue;
        return fail(502, "The model provider could not complete this request.");
      }
      const reply = (await r.json()).choices?.[0]?.message?.content;
      if (typeof reply !== "string" || !reply.trim() || reply.includes(key))
        return fail(502, "No usable model response.");
      res.setHeader("X-Optimus-Model", model);
      return res.status(200).json({ reply });
    } catch {
      return fail(502, "AI provider unavailable or timed out. Try again.");
    }
  }
}
