// Server only. No client request can configure an endpoint, key, or model.
import { createHmac, createHash } from "node:crypto";
import { isIP } from "node:net";
import { providers, suggestProvider, validModel } from "./public/providers.js";
import { secret } from "./public/intelligence.js";
import { customEndpoint } from "./upstream.js";

function integer(value, fallback, max) {
  if (value === undefined || value === "") return fallback;
  if (!/^[1-9]\d*$/.test(value) || Number(value) > max)
    throw Error("Invalid budget");
  return Number(value);
}
function endpoint(url) {
  const base = customEndpoint(url);
  if (!base) throw Error("Invalid endpoint");
  const { hostname, port } = new URL(base);
  if (
    port ||
    !hostname.includes(".") ||
    isIP(hostname) ||
    /\.(?:local|internal|localhost)$/.test(hostname) ||
    /\/chat\/completions$/i.test(base)
  )
    throw Error("Invalid base");
  return base;
}
export function settings(env = process.env) {
  const key = env.OPTIMUS_API_KEY?.trim();
  if (!key || env.OPTIMUS_SHARED_ENABLED === "0") return null;
  if (
    !/^[!-~]{10,512}$/.test(key) ||
    /^(?:tvly-|gh[pousr]_|github_pat_)/.test(key)
  )
    throw Error("Invalid key");
  return configure(env, key);
}
function configure(env, key) {
  const detected = suggestProvider(key);
  const provider = env.OPTIMUS_PROVIDER?.trim().toLowerCase() || detected;
  if (
    !Object.hasOwn(providers, provider) ||
    (detected && provider !== detected)
  )
    throw Error("Check provider");
  const preset = providers[provider];
  const base =
    provider === "custom" ? endpoint(env.OPTIMUS_SHARED_BASE_URL) : preset.url;
  if (
    base.includes(key) ||
    (env.OPTIMUS_SHARED_BASE_URL && provider !== "custom")
  )
    throw Error("Check endpoint");
  const name = provider === "custom" ? new URL(base).hostname : preset.name;
  const model = env.OPTIMUS_MODEL?.trim() || preset.model;
  const reasoningModel = env.OPTIMUS_REASONING_MODEL?.trim() || "";
  const visionModel = env.OPTIMUS_VISION_MODEL?.trim() || "";
  for (const id of [model, ...[visionModel, reasoningModel].filter(Boolean)])
    if (
      !validModel(id) ||
      secret.test(id) ||
      id.includes(key) ||
      suggestProvider(id)
    )
      throw Error("Invalid model");
  const tokenLimit = integer(env.OPTIMUS_MAX_TOKENS, 2400, 8192);
  const minute = integer(env.OPTIMUS_PER_MINUTE, 6, 120);
  const daily = integer(env.OPTIMUS_DAILY_LIMIT, 150, 1000000);
  const url = env.OPTIMUS_REDIS_URL?.trim(),
    token = env.OPTIMUS_REDIS_TOKEN?.trim();
  if (
    (url || token) &&
    (!/^https:\/\/[a-z0-9-]+\.upstash\.io\/?$/i.test(url || "") ||
      !/^[!-~]{10,1024}$/.test(token || "") ||
      token === key)
  )
    throw Error("Check quota store");
  // A public version tag prevents an old tab from silently switching providers.
  const version = createHash("sha256")
    .update(
      JSON.stringify([provider, base, model, visionModel, reasoningModel]),
    )
    .digest("hex")
    .slice(0, 20);
  return {
    key,
    base,
    provider,
    name,
    model,
    visionModel,
    reasoningModel,
    tokenLimit,
    minute,
    daily,
    version,
    redis: url ? { url, token } : null,
  };
}
// Only Vercel supplies this credential. It can only reach the pinned Gateway
// endpoint. Never adapt it to an owner-specified host, model, or vision route.
export function requestSettings(req, env = process.env) {
  const owner = settings(env);
  if (
    owner ||
    env.OPTIMUS_SHARED_ENABLED === "0" ||
    env.OPTIMUS_FREE_GATEWAY !== "1" ||
    env.VERCEL !== "1" ||
    req.optimusLocal
  )
    return owner;
  const token = req.headers["x-vercel-oidc-token"] || env.VERCEL_OIDC_TOKEN;
  if (
    typeof token !== "string" ||
    token.length > 8192 ||
    !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)
  )
    return null;
  const model = "nvidia/nemotron-3.5-lightning-free";
  const config = configure(
    {
      OPTIMUS_PROVIDER: "gateway",
      OPTIMUS_MODEL: model,
      OPTIMUS_MAX_TOKENS: "3600",
      OPTIMUS_PER_MINUTE: env.OPTIMUS_PER_MINUTE,
      OPTIMUS_DAILY_LIMIT: env.OPTIMUS_DAILY_LIMIT,
      OPTIMUS_REDIS_URL: env.OPTIMUS_REDIS_URL,
      OPTIMUS_REDIS_TOKEN: env.OPTIMUS_REDIS_TOKEN,
    },
    token,
  );
  return { ...config, name: "NVIDIA Free", logsPrompts: true };
}
export function publicSettings(config) {
  if (!config) return { enabled: false };
  const { name, model, visionModel, version } = config;
  return {
    enabled: true,
    ...(config.logsPrompts ? { logsPrompts: true } : {}),
    name,
    model,
    visionModel,
    version,
    ...(config.reasoningModel ? { reasoningModel: config.reasoningModel } : {}),
  };
}
function visitor(req) {
  const address =
    process.env.VERCEL === "1"
      ? req.headers["x-vercel-forwarded-for"]?.split(",")[0]?.trim()
      : req.socket?.remoteAddress;
  return isIP(address || "") ? address : "unknown";
}
// One atomic check across all instances when a Redis quota store is configured.
// Only short-lived pseudonymous counters leave the app. No prompts or raw IPs.
const reserve = `
for i=1,3 do
  if tonumber(redis.call("GET",KEYS[i]) or "0")>=tonumber(ARGV[i]) then return i end
end
for i=1,3 do
  if redis.call("INCR",KEYS[i])==1 then redis.call("EXPIRE",KEYS[i],tonumber(ARGV[i+3])) end
end
return 0`;
async function distributed(c, ip, min, day) {
  const { url, token } = c.redis;
  const tag = createHmac("sha256", token)
    .update(day + ":" + ip)
    .digest("hex")
    .slice(0, 24);
  const response = await fetch(url, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(2400),
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      "EVAL",
      reserve,
      3,
      "{optimus}:ip:" + min + ":" + tag,
      "{optimus}:min:" + min,
      "{optimus}:day:" + day,
      c.minute,
      Math.max(30, c.minute),
      c.daily,
      120,
      120,
      172800,
    ]),
  });
  if (!response.ok) throw Error("Quota store offline");
  const { result, error } = await response.json();
  if (error || ![0, 1, 2, 3].includes(result))
    throw Error("Quota store offline");
  return result;
}
export function limiter() {
  let minute,
    day,
    counts = new Map(),
    requests = 0,
    today = 0,
    pending = 0;
  return async function enter(c, req, now = Date.now()) {
    const m = Math.floor(now / 60000),
      d = Math.floor(now / 86400000),
      ip = visitor(req);
    if (minute !== m) {
      minute = m;
      counts.clear();
      requests = 0;
    }
    if (day !== d) {
      day = d;
      today = 0;
    }
    const count = counts.get(ip) || 0;
    const wait = (duration) => ({
      retry: Math.ceil((duration - (now % duration)) / 1000),
    });
    if (today >= c.daily) return wait(86400000);
    if (count >= c.minute || requests >= Math.max(30, c.minute))
      return wait(60000);
    if (pending >= 5) return { retry: 5 };
    pending++;
    requests++;
    counts.set(ip, count + 1);
    today++;
    let locked = true;
    const release = () => {
      if (locked) {
        locked = false;
        pending--;
      }
    };
    if (c.redis) {
      try {
        const code = await distributed(c, ip, m, d);
        if (code) {
          release();
          return wait(code === 3 ? 86400000 : 60000);
        }
      } catch {
        release();
        return { unavailable: true };
      }
    }
    return { release };
  };
}
