// Keep request lifetime independent of UI state. Never retry a billable request.
export async function submit(path, body, headers, signal) {
  const timeout = AbortSignal.timeout(
    path === "research" ? 18000 : path === "local" ? 180000 : 65000,
  );
  let response, data;
  try {
    response = await fetch("/api/" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.any([signal, timeout]),
      redirect: "error",
      cache: "no-store",
    });
    data = await response.json().catch(() => null);
  } catch (error) {
    if (signal.aborted) throw error;
    if (timeout.aborted)
      throw Error("Request timed out. No automatic retry was made.");
    throw Error(
      "Connection unavailable. Try /day, /tasks or a calculation offline.",
    );
  }
  if (timeout.aborted)
    throw Error("Request timed out. No automatic retry was made.");
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw Error(
      "The server returned an unreadable response. Please try again.",
    );
  if (!response.ok)
    throw Error(
      typeof data.error === "string"
        ? data.error
        : "Request failed. Check your connection.",
    );
  return { data, model: response.headers.get("X-Optimus-Model") };
}
