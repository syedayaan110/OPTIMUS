// Both sides agree on provider IDs. The client never supplies a destination URL.
export const providers = Object.freeze({
  openrouter: {
    name: "OpenRouter",
    model: "openrouter/free",
    url: "https://openrouter.ai/api/v1",
    signup: "https://openrouter.ai/keys",
  },
  gemini: {
    name: "Google Gemini",
    model: "gemini-3.1-flash-lite",
    url: "https://generativelanguage.googleapis.com/v1beta/openai",
    signup: "https://aistudio.google.com/apikey",
  },
  groq: {
    name: "Groq",
    model: "openai/gpt-oss-20b",
    url: "https://api.groq.com/openai/v1",
    signup: "https://console.groq.com/keys",
  },
  openai: {
    name: "OpenAI",
    model: "gpt-5-mini",
    url: "https://api.openai.com/v1",
    signup: "https://platform.openai.com/api-keys",
  },
  mistral: {
    name: "Mistral",
    model: "mistral-small-latest",
    url: "https://api.mistral.ai/v1",
    signup: "https://console.mistral.ai/api-keys/",
  },
  gateway: {
    name: "Vercel AI Gateway",
    model: "google/gemini-2.5-flash-lite",
    url: "https://ai-gateway.vercel.sh/v1",
    signup: "https://vercel.com/ai-gateway",
  },
  anthropic: {
    name: "Anthropic",
    model: "claude-haiku-4-5",
    url: "https://api.anthropic.com/v1",
    signup: "https://platform.claude.com/",
  },
  deepseek: {
    name: "DeepSeek",
    model: "deepseek-flash",
    url: "https://api.deepseek.com",
    signup: "https://platform.deepseek.com/",
  },
  xai: {
    name: "xAI",
    model: "grok-4.7",
    url: "https://api.x.ai/v1",
    signup: "https://console.x.ai/",
  },
  custom: { name: "Custom · local launcher", model: "", url: "" },
});
export function suggestProvider(raw) {
  const k = raw.trim();
  if (/^sk-or-v1-/.test(k)) return "openrouter";
  if (/^sk-(proj-|svcacct-)/.test(k)) return "openai";
  if (/^sk-ant-/.test(k)) return "anthropic";
  if (/^xai-/.test(k)) return "xai";
  if (/^(?:AIza|AQ\.)/.test(k)) return "gemini";
  if (/^gsk_/.test(k)) return "groq";
  if (/^vck_/.test(k)) return "gateway";
  return "";
}
export const validModel = (id) =>
  typeof id === "string" &&
  /^[\w][\w.+:/-]{0,127}$/.test(id) &&
  !id.includes("..") &&
  !id.includes("://");
export const cleanReply = (text) =>
  typeof text === "string"
    ? text.replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, "").trim()
    : "";

// Test and chat must agree about the endpoint and exactly which credentials it gets.
export function modelRequest(config, messages, mode, adaptive) {
  const { engine, shared, provider, model, ollama, key } = config;
  const body = { messages };
  if (mode !== undefined) body.mode = mode;
  if (engine === "shared") {
    if (!shared?.version)
      throw Error("Shared AI is unavailable. Refresh to retry.");
    return {
      path: "shared",
      headers: {
        "X-Optimus-Shared": shared.version,
        ...(shared.logsPrompts && config.approvedVersion === shared.version
          ? { "X-Optimus-Consent": "nvidia-logging-v1" }
          : {}),
      },
      body: { ...body, kind: "chat" },
    };
  }
  if (adaptive !== undefined) body.adaptive = adaptive;
  if (engine === "ollama")
    return { path: "local", body: { ...body, model: ollama }, headers: {} };
  if (engine !== "cloud") throw Error("Choose a supported model connection.");
  if (!key)
    throw Error("Enter a matching key in Settings, or choose a local engine.");
  return {
    path: "chat",
    body: { ...body, provider, model },
    headers: { Authorization: "Bearer " + key },
  };
}

// Keep both existing storage keys readable by older installations.
export function savePreferences(
  config,
  getStorage = () => globalThis.localStorage,
) {
  const { engine, provider, model, size, ollama, search, strategy } = config;
  const prefKey = "optimus.provider.v3";
  const engineKey = "optimus.engine.v2";
  try {
    const storage = getStorage();
    const previous = storage.getItem(prefKey);
    const changeEngine = storage.getItem(engineKey) !== engine;
    storage.setItem(
      prefKey,
      JSON.stringify({ provider, model, size, ollama, search, strategy }),
    );
    if (changeEngine) {
      try {
        storage.setItem(engineKey, engine);
      } catch {
        if (previous === null) storage.removeItem(prefKey);
        else storage.setItem(prefKey, previous);
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

// WebGPU can emit hundreds of chunks per second. Repaint at most 25 times
// per second and always return the complete, cleaned final answer.
export async function readLocalReply(
  completion,
  display,
  signal,
  now = () => performance.now(),
) {
  let raw = "",
    painted = "",
    next = 0;
  for await (const part of completion) {
    signal.throwIfAborted();
    const delta = part.choices?.[0]?.delta?.content;
    if (typeof delta !== "string" || !delta) continue;
    raw += delta;
    if (!display) continue;
    const time = now();
    if (time < next) continue;
    next = time + 40;
    const text = cleanReply(raw);
    if (text && text !== painted) display(text);
    painted = text;
  }
  signal.throwIfAborted();
  const result = cleanReply(raw);
  if (!result) throw Error("No complete answer. Try a shorter question.");
  if (result !== painted) display?.(result);
  return result;
}
