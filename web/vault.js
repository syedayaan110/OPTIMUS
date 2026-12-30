// Only the server can read the current credential. The private store holds a
// single authenticated ciphertext. The independent key is a production secret.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { requestSettings, settings } from "./shared.js";

export const host = "optimus-chat.vercel.app";
const path = "optimus/owner-v1.bin";
const purpose = Buffer.from(host + "/" + path);

function master(env) {
  const value = env.OPTIMUS_VAULT_KEY;
  if (!/^[a-f0-9]{64}$/.test(value || "")) throw Error("Vault unavailable");
  return Buffer.from(value, "hex");
}
function seal(record, env) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", master(env), iv);
  cipher.setAAD(purpose);
  const data = Buffer.concat([
    cipher.update(JSON.stringify(record), "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]);
}
function open(data, env) {
  const decipher = createDecipheriv(
    "aes-256-gcm",
    master(env),
    data.subarray(0, 12),
  );
  decipher.setAAD(purpose);
  decipher.setAuthTag(data.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([
      decipher.update(data.subarray(28)),
      decipher.final(),
    ]).toString("utf8"),
  );
}

export function configFor(record, env) {
  if (!record) return null;
  const { key, provider, model } = record;
  if (
    typeof key !== "string" ||
    !key.trim() ||
    key.startsWith("optown_") ||
    key === env.OPTIMUS_VAULT_KEY ||
    key === env.BLOB_READ_WRITE_TOKEN ||
    key.startsWith("vercel_blob_")
  )
    throw Error("Invalid provider credential");
  const config = settings({
    OPTIMUS_API_KEY: key,
    OPTIMUS_PROVIDER: provider,
    OPTIMUS_MODEL: model,
    OPTIMUS_SHARED_BASE_URL:
      provider === "custom" ? env.OPTIMUS_OWNER_BASE_URL : undefined,
    OPTIMUS_MAX_TOKENS: env.OPTIMUS_MAX_TOKENS,
    OPTIMUS_PER_MINUTE: env.OPTIMUS_PER_MINUTE,
    OPTIMUS_DAILY_LIMIT: env.OPTIMUS_DAILY_LIMIT,
    OPTIMUS_REDIS_URL: env.OPTIMUS_REDIS_URL,
    OPTIMUS_REDIS_TOKEN: env.OPTIMUS_REDIS_TOKEN,
  });
  // Pin every saved key to the exact destination that passed its activation test.
  if (!config || (record.base !== undefined && record.base !== config.base))
    throw Error("Provider destination changed");
  return config;
}
export function createVault(load = () => import("@vercel/blob")) {
  async function read(env) {
    const { get } = await load();
    const result = await get(path, {
      access: "private",
      token: env.BLOB_READ_WRITE_TOKEN,
      useCache: false,
      abortSignal: AbortSignal.timeout(4500),
    });
    if (!result) return { config: null, revision: "empty" };
    if (
      result.statusCode !== 200 ||
      !result.blob.etag ||
      result.blob.size > 4096
    )
      throw Error("Invalid record");
    const data = Buffer.from(await new Response(result.stream).arrayBuffer());
    const record = open(data, env);
    if (!Object.hasOwn(record, "providerKey")) throw Error("Invalid record");
    return {
      config: configFor(record.providerKey, env),
      revision: record.revision,
      etag: result.blob.etag,
    };
  }
  async function save(env, previous, config) {
    const { put } = await load();
    const revision = randomBytes(16).toString("hex");
    const providerKey = config
      ? {
          key: config.key,
          provider: config.provider,
          model: config.model,
          base: config.base,
        }
      : null;
    // A tombstone prevents a stale settings tab from restoring a removed key.
    const bytes = seal({ revision, providerKey }, env);
    await put(path, bytes, {
      access: "private",
      token: env.BLOB_READ_WRITE_TOKEN,
      addRandomSuffix: false,
      ...(previous.etag
        ? { ifMatch: previous.etag, allowOverwrite: true }
        : { allowOverwrite: false }),
      contentType: "application/octet-stream",
      abortSignal: AbortSignal.timeout(6000),
    });
    const next = await read(env);
    if (next.revision !== revision) throw Error("Readback mismatch");
    return next;
  }
  return { read, save };
}
export const vault = createVault();
export function usesVault(req, env) {
  return (
    env.VERCEL_ENV === "production" &&
    req.headers.host === host &&
    !!env.OPTIMUS_VAULT_KEY &&
    !!env.BLOB_READ_WRITE_TOKEN &&
    env.OPTIMUS_SHARED_ENABLED !== "0" &&
    !env.OPTIMUS_API_KEY?.trim()
  );
}
export async function resolveSettings(req, env = process.env, store = vault) {
  if (!usesVault(req, env)) return requestSettings(req, env);
  // Always read the active revision, including on POST after key removal.
  return (await store.read(env)).config;
}
