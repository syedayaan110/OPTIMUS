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
  custom: { name: "Custom · local launcher", model: "", url: "" },
});
export function suggestProvider(raw) {
  const k = raw.trim();
  if (/^sk-or-v1-/.test(k)) return "openrouter";
  if (/^sk-(proj-|svcacct-)/.test(k)) return "openai";
  if (/^AIza/.test(k)) return "gemini";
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
