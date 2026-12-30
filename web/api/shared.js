import { resolveSettings } from "../vault.js";
import { publicSettings, limiter } from "../shared.js";
import { handleChat } from "./chat.js";
import { handleVision } from "./vision.js";

const enter = limiter();
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  const fail = (status, error) => res.status(status).json({ error });
  if (!["GET", "POST"].includes(req.method))
    return fail(405, "Use GET or POST.");
  if (
    req.headers["sec-fetch-site"] &&
    req.headers["sec-fetch-site"] !== "same-origin" &&
    !(req.method === "GET" && req.headers["sec-fetch-site"] === "none")
  )
    return fail(403, "Open the OPTIMUS site.");
  let c;
  try {
    c = await resolveSettings(req);
  } catch {
    return fail(503, "Shared AI setup is incomplete. Try a personal engine.");
  }
  if (req.method === "GET") {
    // Previously packaged clients have no consent UI. Keep their local engine active.
    if (
      c?.logsPrompts &&
      req.headers["sec-fetch-site"] === "same-origin" &&
      req.headers["x-optimus-consent-ui"] !== "1"
    )
      return res.status(200).json({ enabled: false });
    return res.status(200).json(publicSettings(c));
  }
  if (!c) return fail(503, "Shared AI is offline. Try a personal engine.");
  const origin = (req.optimusLocal ? "http://" : "https://") + req.headers.host;
  if (
    req.headers.origin !== origin ||
    !/^application\/json\b/i.test(req.headers["content-type"] || "") ||
    req.headers.authorization !== undefined
  )
    return fail(403, "Use shared mode on the OPTIMUS site.");
  if (req.headers["x-optimus-shared"] !== c.version)
    return fail(
      409,
      "The shared model changed. Refresh and review your model settings.",
    );
  if (c.logsPrompts && req.headers["x-optimus-consent"] !== "nvidia-logging-v1")
    return fail(
      403,
      "Open the updated web app to review NVIDIA’s data policy before sending.",
    );
  let data;
  try {
    data = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  } catch {
    return fail(400, "Invalid JSON.");
  }
  const vision = data?.kind === "vision";
  const allowed = vision
    ? ["kind", "question", "jpeg"]
    : ["kind", "messages", "mode"];
  if (
    !data ||
    (!vision && data.kind !== "chat") ||
    Object.keys(data).some((k) => !allowed.includes(k))
  )
    return fail(400, "Use the shared model without overrides.");
  if (vision && !c.visionModel)
    return fail(400, "The host has not enabled screenshot analysis.");
  if (
    !vision &&
    (!Array.isArray(data.messages) ||
      data.messages.length > 12 ||
      data.messages.some(
        (m) =>
          !m ||
          typeof m.content !== "string" ||
          Object.keys(m).some((k) => !["role", "content"].includes(k)),
      ) ||
      data.messages.reduce((n, m) => n + m.content.length, 0) > 18000)
  )
    return fail(400, "Use a shorter conversation.");
  // Forward only validated fields. Provider and model come exclusively from server settings.
  const body = vision
    ? {
        provider: c.provider,
        model: c.visionModel,
        question: data.question,
        jpeg: data.jpeg,
      }
    : {
        provider: c.provider,
        model:
          c.reasoningModel &&
          ["reason", "research", "review", "plan"].includes(data.mode)
            ? c.reasoningModel
            : c.model,
        mode: data.mode,
        messages: data.messages,
      };
  const request = {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    optimusAbort: req.optimusAbort,
  };
  let slot;
  const gate = async () => {
    slot = await enter(c, req);
    if (slot.unavailable) {
      fail(503, "Unable to verify the shared allowance. Try again later.");
      return false;
    }
    if (slot.retry) {
      res.setHeader("Retry-After", String(slot.retry));
      fail(
        429,
        slot.retry > 60
          ? "Shared daily limit reached. Try again after midnight UTC or choose a personal engine."
          : "Shared AI is busy. Retry in " +
              slot.retry +
              " seconds or choose a personal engine.",
      );
      return false;
    }
    return true;
  };
  try {
    return await (vision ? handleVision : handleChat)(request, res, {
      ...c,
      gate,
    });
  } finally {
    slot?.release?.();
  }
}
