import { timingSafeEqual } from "node:crypto";
import { configFor, host, usesVault, vault } from "../vault.js";
import { publicSettings } from "../shared.js";
import { handleChat } from "./chat.js";

function authentic(req, env) {
  const expected = env.OPTIMUS_OWNER_CODE;
  const supplied = req.headers.authorization;
  if (
    !/^optown_[a-f0-9]{64}$/.test(expected || "") ||
    typeof supplied !== "string"
  )
    return false;
  const a = Buffer.from("Bearer " + expected),
    b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}
async function testProvider(config) {
  let status, answer;
  const res = {
    setHeader() {},
    status(code) {
      status = code;
      return this;
    },
    json(data) {
      answer = data;
    },
  };
  const body = {
    provider: config.provider,
    model: config.model,
    mode: "direct",
    messages: [{ role: "user", content: "Reply with exactly OK." }],
  };
  await handleChat({ method: "POST", headers: {}, body }, res, {
    ...config,
    tokenLimit: Math.min(config.tokenLimit, 256),
    gate: async () => true,
  });
  return (
    status === 200 &&
    !answer?.truncated &&
    /^ok[.!]?$/i.test(answer?.reply?.trim() || "")
  );
}

export function ownerEndpoint(env, store = vault, probe = testProvider) {
  return async function owner(req, res) {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    const fail = (code, error) => res.status(code).json({ error });
    if (req.method !== "POST") return fail(405, "Use the owner page.");
    if (
      req.headers.host !== host ||
      req.headers.origin !== "https://" + host ||
      (req.headers["sec-fetch-site"] &&
        req.headers["sec-fetch-site"] !== "same-origin") ||
      !/^application\/json\b/i.test(req.headers["content-type"] || "") ||
      !authentic(req, env)
    )
      return fail(
        403,
        "Open the production owner page and check your owner code.",
      );
    if (!usesVault(req, env))
      return fail(
        409,
        "The owner vault is unavailable. Check for a manual key or disabled shared access in production.",
      );
    let body;
    try {
      body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    } catch {}
    if (
      !body ||
      typeof body !== "object" ||
      JSON.stringify(body).length > 1600 ||
      !["status", "save", "remove"].includes(body.action)
    )
      return fail(400, "Invalid request.");
    const report = (state) =>
      res.status(200).json({
        revision: state.revision,
        active: publicSettings(state.config),
        custom: !!env.OPTIMUS_OWNER_BASE_URL,
      });
    try {
      const current = await store.read(env);
      if (body.action === "status") return report(current);
      if (body.revision !== current.revision)
        return fail(
          409,
          "Settings changed in another tab. Unlock again to review them.",
        );
      let config = null;
      if (body.action === "save") {
        if (
          ["key", "model", "provider"].some(
            (k) => typeof body[k] !== "string",
          ) ||
          Object.keys(body).some(
            (k) =>
              !["action", "key", "provider", "model", "revision"].includes(k),
          )
        )
          return fail(400, "Check the provider and model.");
        try {
          config = configFor(
            {
              key: body.key.trim(),
              provider: body.provider,
              model: body.model,
            },
            env,
          );
          if (
            config.model.includes(env.OPTIMUS_OWNER_CODE) ||
            /optown_|vercel_blob_/i.test(config.model)
          )
            throw Error();
        } catch {
          return fail(
            400,
            "Check the key, provider and model ID. Nothing was sent.",
          );
        }
        if (!(await probe(config)))
          return fail(
            422,
            "Test failed. Check access, model ID and available quota. The previous setting is unchanged.",
          );
      }
      return report(await store.save(env, current, config));
    } catch {
      return fail(
        503,
        "Could not confirm the stored setting. Unlock again to check its status.",
      );
    }
  };
}
export default ownerEndpoint(process.env);
