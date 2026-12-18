import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import chat from "./api/chat.js";
import research from "./api/research.js";
import { instruction, secret } from "./public/intelligence.js";

const host = "127.0.0.1",
  port = 8787;
const allowed = new Set([
  "/",
  "/index.html",
  "/app.js",
  "/intelligence.js",
  "/handoff.js",
  "/style.css",
  "/manifest.json",
  "/icon.svg",
]);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
};
async function ollama(body, res, signal) {
  const { messages, mode = "direct" } = body;
  if (
    !Array.isArray(messages) ||
    !messages.length ||
    messages.length > 12 ||
    messages.at(-1)?.role !== "user" ||
    messages.some(
      (m) =>
        !["user", "assistant"].includes(m?.role) ||
        typeof m.content !== "string" ||
        !m.content.trim() ||
        secret.test(m.content) ||
        m.content.length > 12000,
    )
  )
    return res.status(400).json({ error: "Invalid messages." });
  const preferred = process.env.OPTIMUS_FAST_MODEL || "qwen3:4b";
  const models = new Set([
    mode === "direct"
      ? preferred
      : process.env.OPTIMUS_REASON_MODEL || preferred,
    preferred,
    "qwen3:1.7b",
    "qwen3:0.6b",
  ]);
  for (const model of models) {
    if (/cloud/i.test(model)) continue;
    const upstream = await fetch("http://127.0.0.1:11434/api/chat", {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.any([signal, AbortSignal.timeout(240000)]),
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: instruction(mode) },
          ...messages.map(({ role, content }) => ({ role, content })),
        ],
        stream: false,
        think: mode === "reason" && model.startsWith("qwen3:"),
        keep_alive: "5m",
        options: {
          num_ctx: 4096,
          num_predict: mode === "reason" ? 1700 : 1024,
          temperature: 0.25,
        },
      }),
    });
    if (upstream.status === 404) continue;
    if (!upstream.ok) throw Error();
    const reply = (await upstream.json()).message?.content;
    if (typeof reply !== "string" || !reply.trim()) throw Error();
    res.setHeader("X-Optimus-Model", model);
    return res.json({ reply });
  }
  return res
    .status(502)
    .json({
      error:
        "No compatible model found. Run ollama pull qwen3:0.6b or install Qwen3 4B.",
    });
}
http
  .createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.status = (n) => {
      res.statusCode = n;
      return res;
    };
    res.json = (data) => {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(data));
    };
    const fail = (status, error) => res.status(status).json({ error });
    if (![host + ":" + port, "localhost:" + port].includes(req.headers.host))
      return fail(403, "Invalid host.");
    if (req.method === "GET" && allowed.has(req.url)) {
      const file = req.url === "/" ? "/index.html" : req.url;
      try {
        const data = await readFile(
          new URL("./public" + file, import.meta.url),
        );
        res.setHeader("Content-Type", types[extname(file)]);
        return res.end(data);
      } catch {
        return fail(404, "Not found.");
      }
    }
    if (
      !["/api/local", "/api/chat", "/api/research"].includes(req.url) ||
      req.method !== "POST"
    )
      return fail(404, "Not found.");
    if (
      req.headers.origin !== "http://" + req.headers.host ||
      !/^application\/json\b/i.test(req.headers["content-type"] || "")
    )
      return fail(403, "Local app only.");
    const chunks = [];
    let size = 0;
    try {
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 150000) return fail(413, "Request too large.");
        chunks.push(chunk);
      }
      req.body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return fail(400, "Invalid JSON.");
    }
    const cancel = new AbortController();
    res.on("close", () => cancel.abort());
    try {
      if (req.url === "/api/research") return await research(req, res);
      if (req.url === "/api/chat") return await chat(req, res);
      await ollama(req.body, res, cancel.signal);
    } catch {
      if (!res.destroyed)
        fail(502, "Check Ollama is running and the model has enough memory.");
    }
  })
  .listen(port, host, () => console.log("OPTIMUS at http://127.0.0.1:8787"));
