import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const read = (name) => readFile(new URL(name, import.meta.url), "utf8");

// Exercise the actual worker with a disposable cache and no network.
async function worker() {
  const listeners = {};
  const files = new Set();
  const context = {
    URL,
    location: new URL("https://optimus.example/"),
    self: {
      addEventListener: (type, listener) => (listeners[type] = listener),
    },
    caches: {
      async open() {
        return {
          addAll: (paths) => paths.forEach((path) => files.add(path)),
          match: (path) => (files.has(path) ? path : undefined),
        };
      },
    },
    fetch: () => Promise.reject(new Error("Offline")),
  };
  vm.runInNewContext(await read("./public/sw.js"), context);
  let installed;
  listeners.install({ waitUntil: (promise) => (installed = promise) });
  await installed;
  return {
    files,
    request(path, options = {}) {
      let result;
      listeners.fetch({
        request: new Request(new URL(path, context.location), options),
        respondWith: (response) => (result = response),
      });
      return result;
    },
  };
}

test("offline install includes the interface and every manifest icon", async () => {
  const { files, request } = await worker();
  const manifest = JSON.parse(await read("./public/manifest.json"));
  const html = await read("./public/index.html");
  const links = Array.from(
    html.matchAll(/(?:src|href)="(\/[^"]+)"/g),
    (m) => m[1],
  );
  for (const path of [
    manifest.start_url,
    ...manifest.icons.map((i) => i.src),
    ...links,
  ]) {
    assert(files.has(path), path);
  }
  for (const path of files) {
    assert.match(path, /^\/[\w.-]*$/);
    const file = new URL(
      "./public" + (path === "/" ? "/index.html" : path),
      import.meta.url,
    );
    const info = await stat(file);
    assert(info.isFile() && info.size > 0, path);
    assert.equal(await request(path), path);
  }
});

test("the worker ignores API requests, credentials, queries and external origins", async () => {
  const { request } = await worker();
  for (const path of [
    "/api/shared",
    "/api/chat",
    "/api/research",
    "/api/vision",
    "/app.js?v=1",
    "https://elsewhere.example/app.js",
  ])
    assert.equal(request(path), undefined, path);
  assert.equal(request("/", { method: "POST" }), undefined);
  assert.equal(
    request("/app.js", { headers: { Authorization: "fixture" } }),
    undefined,
  );
});

test("the assistant points to the browser guide on the default branch", async () => {
  const html = await read("./public/index.html");
  assert(
    html.includes(
      'href="https://github.com/syedayaan110/OPTIMUS/tree/main/browser-guide"',
    ),
  );
});

test("the offline shell covers all relative JavaScript imports", async () => {
  const { files } = await worker();
  for (const script of files) {
    if (!script.endsWith(".js")) continue;
    const source = await read("./public" + script);
    for (const match of source.matchAll(/from ["']\.\/([a-z-]+\.js)["']/g)) {
      assert(files.has("/" + match[1]), script + " requires " + match[1]);
    }
  }
});

test("web and packaged workspace share the renderer, artwork and styling", async () => {
  for (const name of [
    "workspace-ui.js",
    "skills.js",
    "orb.js",
    "icons.js",
    "style.css",
    "companion.css",
  ]) {
    assert.equal(
      await read("./public/" + name),
      await read("../app/workspace/" + name),
      name,
    );
  }
});

test("saved history keeps pins and skips private chats before the 30-chat limit", async () => {
  const { savedChats } = await import("./public/workspace-ui.js");
  const chats = Array.from({ length: 50 }, (_, id) => ({
    id,
    pinned: id === 49 || id === 45,
    messages: id < 3 ? [] : [{ content: "test" }],
  }));
  let scanned = 0;
  const saved = savedChats(chats, (c) => {
    scanned++;
    return c;
  });
  assert.equal(saved.length, 30);
  assert.deepEqual(
    saved.slice(0, 3).map((c) => c.id),
    [45, 49, 3],
  );
  assert.equal(scanned, 33);
  assert.equal(chats[0].id, 0);
});
