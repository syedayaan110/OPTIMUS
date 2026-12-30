import { sharedBudget } from "../budget.js";
import { instruction, secret } from "../public/intelligence.js";
import {
  providers,
  suggestProvider,
  validModel,
  cleanReply,
} from "../public/providers.js";

const FAST = providers.gateway.model,
  STRONG = "google/gemini-2.5-flash";

import { customEndpoint, upstream, extract } from "../upstream.js";
export { customEndpoint };
function modelOrder(provider, requested, adaptive, mode, preset) {
  if (requested) return [requested];
  if (provider === "gateway" && adaptive && mode !== "direct")
    return [STRONG, FAST];
  return [preset.model];
}

function chatPayload(provider, model, mode, m, shared) {
  const deep = ["reason", "review", "research"].includes(mode);
  const reasoning =
    (provider === "openai" && /^(gpt-5-mini|o3|o4-mini)$/.test(model)) ||
    (provider === "groq" && model.startsWith("openai/gpt-oss-"));
  const {
    maximum: budget,
    turns,
    system,
  } = shared
    ? sharedBudget(mode, m, shared.tokenLimit, reasoning)
    : { maximum: deep ? 4800 : 2200, turns: m, system: instruction(mode) };
  return {
    model,
    messages: [
      { role: "system", content: system },
      ...turns.map(({ role, content }) => ({ role, content })),
    ],
    ...(["openai", "groq"].includes(provider)
      ? { max_completion_tokens: budget }
      : { max_tokens: budget }),
    ...(reasoning ? { reasoning_effort: deep ? "medium" : "low" } : {}),
  };
}

export default async function handler(req, res) {
  return handleChat(req, res, null);
}
export async function handleChat(req, res, shared) {
  res.setHeader("Cache-Control", "no-store");
  const fail = (code, error) => res.status(code).json({ error });
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return fail(405, "Use POST.");
  }
  if (req.headers["sec-fetch-site"] === "cross-site")
    return fail(403, "Use the OPTIMUS app.");
  const key =
    shared?.key ||
    String(req.headers.authorization || "").match(
      /^Bearer ([!-~]{10,512})$/,
    )?.[1];
  if (!key || key.startsWith("optown_"))
    return fail(401, "Add a provider key in model settings.");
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
  const base =
    shared?.base || preset.url || customEndpoint(req.optimusEndpoint);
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
        /optown_[a-f0-9]{32}/i.test(x.content) ||
        secret.test(x.content),
    ) ||
    m.reduce((n, x) => n + x.content.length, 0) > 40000 ||
    m.at(-1).role !== "user"
  )
    return fail(400, "Invalid, sensitive or oversized conversation.");
  const models = modelOrder(
    provider,
    requested,
    !shared && adaptive,
    mode,
    preset,
  );
  if (shared && !(await shared.gate())) return;
  const deadline = AbortSignal.any([
    AbortSignal.timeout(48000),
    ...(req.optimusAbort ? [req.optimusAbort] : []),
  ]);
  for (const model of models) {
    if (deadline.aborted)
      return fail(504, "Model request cancelled or timed out.");
    try {
      const payload = chatPayload(provider, model, mode, m, shared);
      const r = await upstream(base, provider, key, payload, deadline);
      if (shared && !r.ok) {
        if ([402, 429].includes(r.status))
          return fail(
            429,
            "The shared provider has reached its limit. Try later or choose a personal engine.",
          );
        return fail(
          502,
          "The shared model is unavailable. Try later or choose a personal engine.",
        );
      }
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
          models.length > 1 &&
          model === STRONG &&
          [404, 502, 503, 504].includes(r.status)
        ) {
          await r.body?.cancel().catch(() => {});
          continue;
        }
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
        first = extract(provider, data);
      const reply = cleanReply(first.content);
      if (!reply || reply.includes(key) || reply.length > 60000)
        return fail(
          502,
          "No usable answer from this model. Try a shorter question.",
        );
      const used =
        !shared &&
        validModel(data.model) &&
        !data.model.includes(key) &&
        !secret.test(data.model)
          ? data.model
          : model;
      res.setHeader("X-Optimus-Model", used);
      return res.status(200).json({
        reply,
        ...(first.truncated ? { truncated: true } : {}),
      });
    } catch {
      return fail(502, "Provider unavailable or timed out. Try again.");
    }
  }
}
