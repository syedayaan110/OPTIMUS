// Server-only adapters used by both personal-key and shared chat.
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
export function upstream(base, provider, key, payload, signal) {
  let path = "/chat/completions";
  const headers = { "Content-Type": "application/json" };
  if (provider === "anthropic") {
    path = "/messages";
    headers["x-api-key"] = key;
    headers["anthropic-version"] = "2023-06-01";
    const [system, ...history] = payload.messages;
    const messages = history.map(({ role, content }) => ({
      role,
      content:
        typeof content === "string"
          ? content
          : content.map((p) =>
              p.type === "image_url"
                ? {
                    type: "image",
                    source: {
                      type: "base64",
                      media_type: "image/jpeg",
                      data: p.image_url.url.split(",")[1],
                    },
                  }
                : p,
            ),
    }));
    payload = {
      model: payload.model,
      system: system.content,
      messages,
      max_tokens: payload.max_tokens || 1200,
    };
  } else headers.Authorization = "Bearer " + key;
  return fetch(base + path, {
    method: "POST",
    headers,
    redirect: "error",
    body: JSON.stringify(payload),
    signal,
  });
}
export function extract(provider, data) {
  if (provider === "anthropic")
    return {
      content: data.content
        ?.filter((x) => x.type === "text")
        .map((x) => x.text)
        .join("\n"),
      truncated: data.stop_reason === "max_tokens",
    };
  const first = data.choices?.[0];
  return {
    content: first?.message?.content,
    truncated: first?.finish_reason === "length",
  };
}
