import { research } from "./retrieval.js";

// Only these two public, fixed inputs can ever become process-wide keys.
const releases = new Map([
  ["latest python version", "python.org"],
  ["latest node.js version", "nodejs.org"],
]);
export function createResearchService(query = research, now = Date.now) {
  const cached = new Map();
  const running = new Map();
  return async function lookup(question, key, signal, tavily) {
    signal?.throwIfAborted();
    const topic = question.toLowerCase();
    const domain = releases.get(topic);
    if (!domain || key || tavily) return query(question, key, signal, tavily);
    const hit = cached.get(topic);
    if (hit && now() < hit.until) return hit.data;
    // A client disconnect must never cancel another visitor's lookup.
    if (!running.has(topic)) {
      const request = query(topic, undefined, AbortSignal.timeout(12000))
        .then((data) => {
          if (
            data.sources?.[0]?.version &&
            data.sources.some((s) => s.kind === "Official") &&
            data.sources.every((s) => {
              if (s.version !== data.sources[0].version) return false;
              const url = new URL(s.url);
              return (
                url.protocol === "https:" &&
                (s.kind === "Official"
                  ? [domain, "www." + domain].includes(url.hostname)
                  : url.hostname === "endoflife.date")
              );
            })
          )
            cached.set(topic, { until: now() + 60000, data });
          return data;
        })
        .finally(() => running.delete(topic));
      running.set(topic, request);
    }
    const pending = running.get(topic);
    if (!signal) return pending;
    let abort;
    const stopped = new Promise((_, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener("abort", abort, { once: true });
    });
    try {
      return await Promise.race([pending, stopped]);
    } finally {
      signal.removeEventListener("abort", abort);
    }
  };
}
export const lookup = createResearchService();
