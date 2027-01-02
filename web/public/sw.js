// Cache only the fixed app shell. Never intercept API calls, model downloads or key-bearing requests.
const version = "optimus-shell-3.2.1-r7";
const files = new Set([
  "/",
  "/index.html",
  "/app.js",
  "/workspace-ui.js",
  "/live.js",
  "/skills.js",
  "/client.js",
  "/routines.js",
  "/guide.js",
  "/companion.js",
  "/companion.css",
  "/assistant.js",
  "/style.css",
  "/providers.js",
  "/orb.js",
  "/icons.js",
  "/intelligence.js",
  "/handoff.js",
  "/icon.svg",
  "/manifest.json",
  "/manrope.woff2",
  "/icon-192.png",
  "/icon-512.png",
]);
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(version).then((c) => c.addAll([...files]))),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith("optimus-shell-") && name !== version)
          await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const r = e.request,
    u = new URL(r.url);
  if (
    r.method !== "GET" ||
    u.origin !== location.origin ||
    u.search ||
    !files.has(u.pathname) ||
    r.headers.has("authorization")
  )
    return;
  e.respondWith(
    fetch(r).catch(async () => (await caches.open(version)).match(u.pathname)),
  );
});
