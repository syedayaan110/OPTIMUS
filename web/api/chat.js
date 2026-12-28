import { instruction, secret } from "../public/intelligence.js";
import {
  providers,
  suggestProvider,
  validModel,
  cleanReply,
} from "../public/providers.js";

const FAST = providers.gateway.model,
  STRONG = "google/gemini-2.5-flash";

// A custom destination is only set by the local launcher operator, never by a request.
export function customEndpoint(value) {
  try {
    const u = new URL(value);
    if (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash
    )
      return u.href.replace(/\/+$/, "");
  } catch {}
  return "";
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const fail = (code, error) => res.status(code).json({ error });
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return fail(405, "Use POST.");
  }
  if (req.headers["sec-fetch-site"] === "cross-site")
    return fail(403, "Use the OPTIMUS app.");
  const key = String(req.headers.authorization || "").match(
    /^Bearer ([!-~]{10,512})$/,
  )?.[1];
  if (!key) return fail(401, "Add a provider key in model settings.");
  let body;
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  } catch {
    return fail(400, "Invalid JSON.");
  }
  const {
    messages: m,
    mode = "direct",
    adaptive = false,
    provider = "gateway",
    model: requested = "",
  } = body || {};
  if (
    typeof provider !== "string" ||
    !Object.hasOwn(providers, provider) ||
    (requested !== "" &&
      (!validModel(requested) ||
        requested.includes(key) ||
        secret.test(requested))) ||
    Object.keys(body || {}).some(
      (k) => !["provider", "model", "messages", "mode", "adaptive"].includes(k),
    )
  )
    return fail(400, "Check the provider and model ID.");
  const preset = providers[provider];
  const base = preset.url || customEndpoint(req.optimusEndpoint);
  if (!base || (!requested && !preset.model))
    return fail(
      400,
      "Configure a custom HTTPS base URL in the local launcher and choose a model.",
    );
  const suggested = suggestProvider(key);
  if (suggested && suggested !== provider && provider !== "custom")
    return fail(
      400,
      "Key format does not match the selected provider. Nothing sent upstream.",
    );
  if (
    !["direct", "reason", "research", "document", "review", "plan"].includes(
      mode,
    ) ||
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
  const strong =
    provider === "gateway" && !requested && adaptive && mode !== "direct";
  const deadline = AbortSignal.any([
    AbortSignal.timeout(48000),
    ...(req.optimusAbort ? [req.optimusAbort] : []),
  ]);
  for (const model of strong ? [STRONG, FAST] : [requested || preset.model]) {
    try {
      const deep = ["reason", "review", "research"].includes(mode);
      const reasoning =
        (provider === "openai" && /^(gpt-5-mini|o3|o4-mini)$/.test(model)) ||
        (provider === "groq" && model.startsWith("openai/gpt-oss-"));
      const budget = deep ? 4800 : 2200;
      const payload = {
        model,
        messages: [
          { role: "system", content: instruction(mode) },
          ...m.map(({ role, content }) => ({ role, content })),
        ],
        ...(["openai", "groq"].includes(provider)
          ? { max_completion_tokens: budget }
          : { max_tokens: budget }),
        ...(reasoning ? { reasoning_effort: deep ? "medium" : "low" } : {}),
      };
      const r = await fetch(base + "/chat/completions", {
        method: "POST",
        redirect: "error",
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        signal: deadline,
      });
      if ([401, 403].includes(r.status))
        return fail(
          401,
          "Key rejected or model access denied. Check the provider and account.",
        );
      if ([402, 429].includes(r.status))
        return fail(
          429,
          "Provider limit reached. Check quota or retry later. No other provider was used.",
        );
      if (!r.ok) {
        if (
          strong &&
          model === STRONG &&
          [404, 502, 503, 504].includes(r.status)
        )
          continue;
        if ([400, 404, 422].includes(r.status))
          return fail(
            400,
            "Check the model ID, context length and chat completion support for this account.",
          );
        return fail(
          502,
          "Provider unavailable. Try again or select another model.",
        );
      }
      const data = await r.json(),
        first = data.choices?.[0];
      const reply = cleanReply(first?.message?.content);
      if (!reply || reply.includes(key) || reply.length > 60000)
        return fail(
          502,
          "No usable answer from this model. Try a shorter question.",
        );
      const used =
        validModel(data.model) &&
        !data.model.includes(key) &&
        !secret.test(data.model)
          ? data.model
          : model;
      res.setHeader("X-Optimus-Model", used);
      return res
        .status(200)
        .json({
          reply,
          ...(first.finish_reason === "length" ? { truncated: true } : {}),
        });
    } catch {
      return fail(502, "Provider unavailable or timed out. Try again.");
    }
  }
}
