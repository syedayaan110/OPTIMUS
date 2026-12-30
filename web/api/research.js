import { lookup } from "../research-service.js";
import { secret, injection } from "../public/intelligence.js";

const buckets = new Map();
function allowed(req) {
  const now = Date.now();
  if (buckets.size >= 2048)
    for (const [key, b] of buckets) if (b.end < now) buckets.delete(key);
  const ip =
    req.headers["x-vercel-forwarded-for"] ||
    req.socket?.remoteAddress ||
    "local";
  if (!buckets.has(ip) && buckets.size >= 2048) return false;
  const b = buckets.get(ip);
  if (!b || b.end <= now) {
    buckets.set(ip, { end: now + 60000, count: 1 });
    return true;
  }
  return ++b.count <= 15;
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const fail = (n, error) => res.status(n).json({ error });
  if (req.method !== "POST") return fail(405, "Use POST.");
  if (!/^application\/json\b/i.test(req.headers["content-type"] || ""))
    return fail(415, "JSON required.");
  if (req.headers["sec-fetch-site"] === "cross-site")
    return fail(403, "Use the OPTIMUS app.");
  if (!allowed(req))
    return fail(429, "Research limit reached. Retry in one minute.");
  let body;
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  } catch {
    return fail(400, "Malformed request.");
  }
  const q = body?.question;
  if (
    typeof q !== "string" ||
    q.trim().length < 2 ||
    q.length > 500 ||
    Object.keys(body).length !== 1 ||
    secret.test(q) ||
    /optown_[a-f0-9]{32}/i.test(q) ||
    injection.test(q) ||
    /https?:\/\/|[\u0000-\u0008]/i.test(q)
  )
    return fail(
      400,
      "Use a public topic of 2–500 characters without URLs, personal identifiers or credentials.",
    );
  const key = req.headers["x-search-key"];
  const tavily = req.headers["x-tavily-key"];
  if (
    (key && tavily) ||
    (tavily && !/^tvly-[a-zA-Z0-9_-]{10,155}$/.test(tavily)) ||
    [key, tavily].some((k) => k && q.includes(k))
  )
    return fail(400, "Check your search provider and public query.");
  if (
    key &&
    (key.startsWith("optown_") || !/^[A-Za-z0-9_-]{12,160}$/.test(key))
  )
    return fail(400, "Check your search key.");
  try {
    return res
      .status(200)
      .json(
        await lookup(
          q.trim(),
          key,
          AbortSignal.any([
            AbortSignal.timeout(12500),
            ...(req.optimusAbort ? [req.optimusAbort] : []),
          ]),
          tavily,
        ),
      );
  } catch {
    return fail(502, "Research unavailable. No claim verified.");
  }
}
