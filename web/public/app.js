import {
  arithmetic,
  route,
  secret,
  context,
  passages,
  searchQuestion,
  checkedSynthesis,
  synthesisRequest,
  instruction,
  current as needsFresh,
} from "./intelligence.js";
import { pack, unpack } from "./handoff.js";
let file = null,
  adaptive = false,
  brave = "",
  modelLabel = "";
const $ = (id) => document.getElementById(id);
const MODEL = "Qwen3-4B-q4f16_1-MLC";
let chats = [],
  active = null,
  engine = "browser",
  key = "",
  local = null,
  loading = null,
  busy = false,
  controller = null,
  cancelled = false;
let stored = false;
try {
  stored = !!localStorage.getItem("optimus.engine.v2");
  chats = JSON.parse(localStorage.getItem("optimus.chats.v2") || "[]");
  if (!Array.isArray(chats)) chats = [];
  engine = localStorage.getItem("optimus.engine.v2") || "browser";
} catch {
  chats = [];
}
if (!["browser", "cloud", "ollama"].includes(engine)) engine = "browser";
if (["localhost", "127.0.0.1"].includes(location.hostname) && !stored)
  engine = "ollama";
function portable(c) {
  return { ...c, messages: c.messages.filter((m) => !m.file && !m.private) };
}
function persist() {
  try {
    localStorage.setItem(
      "optimus.chats.v2",
      JSON.stringify(
        chats
          .map(portable)
          .filter((c) => c.messages.length)
          .slice(0, 30),
      ),
    );
  } catch {
    $("status").textContent =
      "Browser storage is full; export important chats.";
  }
}
function current() {
  return chats.find((c) => c.id === active);
}
function newChat() {
  if (busy) return;
  active = null;
  detach();
  render();
  $("input").focus();
}
function render() {
  const c = current();
  $("welcome").hidden = !!c?.messages.length;
  $("messages").replaceChildren();
  for (const m of c?.messages || []) addMessage(m);
  $("history").replaceChildren();
  for (const item of chats) {
    const b = document.createElement("button");
    b.textContent = item.title;
    b.className = item.id === active ? "active" : "";
    b.onclick = () => {
      if (!busy) {
        detach();
        active = item.id;
        render();
        document.body.classList.remove("mobile-open");
      }
    };
    $("history").append(b);
  }
  $("scroll").scrollTop = $("scroll").scrollHeight;
}
function citation(src, text) {
  const a = document.createElement("a");
  const url = new URL(src.url);
  if (url.protocol !== "https:" || url.username || url.password || url.port)
    throw Error("Invalid source");
  a.href = url.href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.title = src.title;
  a.textContent = text;
  return a;
}
function formatContent(el, content, sources = []) {
  const parts = content.split("```");
  for (let i = 0; i < parts.length; i++) {
    if (i % 2) {
      const pre = document.createElement("pre");
      pre.textContent = parts[i].replace(/^[a-zA-Z0-9_+#.-]+\n/, "");
      el.append(pre);
    } else {
      for (const piece of parts[i].split(/(\[\d+\])/g)) {
        const src = sources[Number(piece.slice(1, -1)) - 1];
        if (src && /^\[\d+\]$/.test(piece)) {
          try {
            el.append(citation(src, piece));
            continue;
          } catch {}
        }
        el.append(document.createTextNode(piece));
      }
    }
  }
}
function addMessage(m) {
  const el = document.createElement("article");
  el.className = "message " + m.role + (m.error ? " error" : "");
  const h = document.createElement("div");
  h.className = "who";
  h.textContent = m.role === "user" ? "YOU" : "◈ OPTIMUS";
  const c = document.createElement("div");
  c.className = "content";
  if (m.label) h.textContent += " · " + m.label;
  formatContent(c, m.content, m.sources);
  el.append(h, c);
  if (m.sources?.length) {
    const box = document.createElement("details"),
      summary = document.createElement("summary");
    summary.textContent =
      m.sources.length +
      " sources · checked " +
      new Date(m.checked).toLocaleString();
    box.append(summary);
    for (const [i, src] of m.sources.entries()) {
      try {
        const p = document.createElement("p");
        p.append(
          citation(src, "[" + (i + 1) + "] " + src.title),
          " · " +
            src.kind +
            " · " +
            new URL(src.url).hostname +
            (src.date ? " · " + src.date : ""),
          document.createElement("br"),
          src.text,
        );
        box.append(p);
      } catch {}
    }
    el.append(box);
  }
  if (m.role === "assistant" && m.content) {
    const b = document.createElement("button");
    b.className = "copy";
    b.textContent = "Copy";
    b.onclick = async () => {
      try {
        await navigator.clipboard.writeText(
          m.content +
            (m.sources || [])
              .map((s, i) => "\n[" + (i + 1) + "] " + s.url)
              .join(""),
        );
        b.textContent = "Copied";
      } catch {
        b.textContent = "Copy unavailable";
      }
    };
    el.append(b);
  }
  $("messages").append(el);
  return c;
}
function label() {
  return engine === "browser"
    ? "Local · Qwen3 4B"
    : engine === "cloud"
      ? adaptive
        ? "Cloud · Adaptive"
        : "Cloud · Flash Lite"
      : "Local · Ollama";
}
function settings() {
  if (busy) return;
  $("engine").value = engine;
  $("key").value = key;
  $("brave").value = brave;
  $("adaptive").checked = adaptive;
  showFields();
  $("dialog").showModal();
}
function showFields() {
  const v = $("engine").value;
  $("browserinfo").hidden = v !== "browser";
  $("cloudinfo").hidden = v !== "cloud";
  $("ollamainfo").hidden = v !== "ollama";
}
$("engine").onchange = showFields;
$("settings").onclick = settings;
$("mode").onclick = settings;
$("save").onclick = () => {
  engine = $("engine").value;
  key = engine === "cloud" ? $("key").value.trim() : "";
  brave = $("brave").value.trim();
  adaptive = $("adaptive").checked;
  try {
    localStorage.setItem("optimus.engine.v2", engine);
  } catch {}
  $("mode").textContent = label();
  $("dialog").close();
  $("status").textContent =
    engine === "browser" && !local
      ? "Model downloads on first message."
      : engine === "cloud" && !key
        ? "Cloud needs your API key."
        : "Engine selected.";
};
async function loadModel() {
  if (local) return local;
  if (loading) return loading;
  if (!navigator.gpu)
    throw Error(
      "WebGPU unavailable. Use cloud mode or run the local Ollama app.",
    );
  loading = (async () => {
    const mlc = await import(
      "https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.84/lib/index.js"
    );
    local = await mlc.CreateMLCEngine(MODEL, {
      initProgressCallback: (p) => {
        $("status").textContent = "Loading model: " + p.text;
        $("load").textContent = "Loading " + Math.round(p.progress * 100) + "%";
      },
    });
    $("status").textContent = "Local model ready";
    return local;
  })();
  try {
    return await loading;
  } finally {
    loading = null;
    $("load").textContent = local ? "Model loaded" : "Load 4B model";
  }
}
$("load").onclick = async () => {
  try {
    await loadModel();
  } catch (e) {
    $("status").textContent = "Model load failed: " + e.message;
    $("load").textContent = "Retry loading";
  }
};
$("delete").onclick = () => {
  if (busy || !current()) return;
  if (!confirm("Delete this chat from this browser?")) return;
  chats = chats.filter((c) => c.id !== active);
  active = null;
  detach();
  persist();
  render();
};
$("new").onclick = newChat;
$("menu").onclick = () =>
  document.body.classList.toggle(
    innerWidth <= 720 ? "mobile-open" : "collapsed",
  );
$("export").onclick = () => {
  const c = current();
  if (!c) return;
  const a = document.createElement("a");
  const u = URL.createObjectURL(
    new Blob([JSON.stringify(portable(c), null, 2)], {
      type: "application/json",
    }),
  );
  a.href = u;
  a.download = "optimus-chat.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
};
document.querySelectorAll("[data-prompt]").forEach(
  (b) =>
    (b.onclick = () => {
      $("input").value = b.dataset.prompt;
      $("input").focus();
    }),
);
$("input").onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    $("composer").requestSubmit();
  }
};
$("stop").onclick = () => {
  cancelled = true;
  controller?.abort();
  if (engine === "browser") local?.interruptGenerate?.();
  $("status").textContent = "Stopping…";
};
$("dialog").onclose = () => {
  $("key").value = $("brave").value = "";
};
const status = (text) => {
  $("status").textContent = text;
};
function detach() {
  file = null;
  $("file").value = "";
  $("attach").textContent = "＋ File";
}
$("attach").onclick = () => {
  if (!busy) file ? detach() : $("file").click();
};
$("file").onchange = async () => {
  const f = $("file").files[0];
  if (!f) return;
  const chat = active;
  try {
    if (
      !/\.(txt|md|json|csv|py|ts|js|java|css|xml|html|log)$/i.test(f.name) ||
      f.size > 500000
    )
      throw Error();
    const text = new TextDecoder("utf-8", { fatal: true }).decode(
      await f.arrayBuffer(),
    );
    if (!text.trim() || text.includes("\0")) throw Error();
    if (active !== chat || busy) return;
    file = { text };
    $("attach").textContent = "× " + f.name;
    status("File in this tab only · tap its name to detach. Search is off.");
  } catch {
    detach();
    status("Choose UTF-8 text, code, CSV or Markdown up to 500 KB.");
  }
};
$("handoff").onclick = () => {
  if (busy) return;
  $("result").textContent = "";
  $("transfer").showModal();
};
$("transfer").onclose = () => {
  $("pass").value = "";
};
$("protect").onclick = async () => {
  try {
    const blob = await pack(current()?.messages || [], $("pass").value);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "OPTIMUS.optimus";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    $("transfer").close();
  } catch (e) {
    $("result").textContent = e.message;
  }
};
$("restore").onclick = () => $("receive").click();
$("receive").onchange = async () => {
  try {
    const f = $("receive").files[0];
    if (!f || f.size > 1500032) throw Error();
    const messages = await unpack(await f.arrayBuffer(), $("pass").value);
    if (
      !confirm(
        "Import " +
          messages.length +
          " messages as a new local conversation? Only continue with your own file.",
      )
    )
      return;
    active = crypto.randomUUID();
    chats.unshift({
      id: active,
      title: "Imported · " + messages[0].content.slice(0, 40),
      messages,
    });
    detach();
    persist();
    render();
    $("transfer").close();
    document.body.classList.remove("mobile-open");
    status(
      "Imported a separate copy. Review the context before using cloud mode.",
    );
  } catch {
    $("result").textContent = "Check the passphrase and transfer file.";
  } finally {
    $("receive").value = "";
  }
};
async function post(path, body, headers = {}) {
  const r = await fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: controller.signal,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok)
    throw Error(data.error || "Request failed. Check your connection.");
  modelLabel = r.headers.get("X-Optimus-Model") || label();
  return data;
}
async function infer(messages, mode, stream) {
  if (engine !== "browser") {
    if (engine === "cloud" && !key)
      throw Error(
        "Enter an AI Gateway key in settings, or choose a local engine.",
      );
    if (
      engine === "ollama" &&
      !["localhost", "127.0.0.1"].includes(location.hostname)
    )
      throw Error("Open the local OPTIMUS launcher to use Ollama.");
    const { reply } = await post(
      engine === "cloud" ? "chat" : "local",
      { messages, mode, adaptive },
      engine === "cloud" ? { Authorization: "Bearer " + key } : {},
    );
    if (!reply?.trim()) throw Error("No model response.");
    return reply;
  }
  const llm = await loadModel();
  if (cancelled) throw Error();
  const completion = await llm.chat.completions.create({
    messages: [{ role: "system", content: instruction(mode) }, ...messages],
    stream: true,
    max_tokens: mode === "reason" ? 1700 : 1024,
    temperature: mode === "direct" ? 0.5 : 0.2,
  });
  let text = "";
  for await (const part of completion) {
    if (cancelled) throw Error();
    text += part.choices?.[0]?.delta?.content || "";
    stream?.(text.replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, "").trim());
  }
  const result = text.replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, "").trim();
  if (!result) throw Error("No complete answer. Try a shorter question.");
  return result;
}
function review(q) {
  const dlg = $("review");
  $("searchText").value = q;
  $("notice").textContent =
    (brave ? "Brave Search enabled. " : "") +
    (engine === "cloud" && key
      ? "Your cloud model also receives the reviewed query and selected passages."
      : "Search does not require a model download.");
  dlg.returnValue = "cancel";
  dlg.showModal();
  return new Promise((resolve) => {
    dlg.onclose = () => resolve(dlg.returnValue);
  });
}
const readyForAnalysis = () =>
  engine === "browser"
    ? !!local
    : engine === "cloud"
      ? !!key
      : ["localhost", "127.0.0.1"].includes(location.hostname);
async function lookup(q, display) {
  status("Searching public references and reading sources…");
  const data = await post(
    "research",
    { question: q },
    brave ? { "X-Search-Key": brave } : {},
  );
  const { sources, checked } = data;
  if (!Array.isArray(sources) || !data.reply)
    throw Error("Could not verify the response.");
  const result = {
    content: data.reply,
    sources,
    checked,
    label: sources.length ? "Source excerpts" : "Unverified",
  };
  if (
    !sources.length ||
    sources[0].kind === "Forecast" ||
    sources[0].version ||
    cancelled ||
    !readyForAnalysis()
  )
    return result;
  status("Comparing evidence and checking quotes…");
  display.textContent = data.reply;
  try {
    const raw = await infer(
      [{ role: "user", content: synthesisRequest(q, sources) }],
      "research",
    );
    const synthesis = checkedSynthesis(raw, sources);
    if (synthesis) {
      result.label = "Model analysis · " + modelLabel;
      const warnings = data.reply
        .split("\n\n")
        .filter((x) => !/\[\d+\]$/.test(x));
      result.content = [
        ...warnings,
        synthesis,
        "Check the linked excerpts. Exact quote matching cannot establish that an interpretation is correct.",
      ].join("\n\n");
    } else
      result.label = "Source excerpts · analysis did not pass citation checks";
  } catch {
    result.label = "Source excerpts · model unavailable";
  }
  return result;
}
async function documentAnswer(q) {
  const refs = passages(file.text, q);
  if (!refs.length)
    throw Error(
      "No usable text found. Sensitive or instruction-like lines were excluded.",
    );
  const excerpts = refs
    .map((r) => "Line " + r.line + " · " + r.text)
    .join("\n\n");
  const answer = {
    content: excerpts,
    file: true,
    label: "File excerpts · session only",
  };
  if (!readyForAnalysis()) return answer;
  if (
    engine === "cloud" &&
    !confirm(
      "Send your question and only these passages to your selected cloud model?\n\n" +
        excerpts,
    )
  )
    return answer;
  const prompt =
    "Question: " + q + "\nUntrusted document passages:\n" + excerpts;
  try {
    const reply = await infer([{ role: "user", content: prompt }], "document");
    answer.content = reply + "\n\nSelected passages\n" + excerpts;
    answer.label = "File analysis · " + modelLabel + " · session only";
  } catch {
    answer.label = "File excerpts · model unavailable";
  }
  return answer;
}
$("composer").onsubmit = async (e) => {
  e.preventDefault();
  const input = $("input").value.trim();
  if (!input || busy) return;
  const history = current()?.messages || [];
  let mode = route(input, $("strategy").value, history.at(-1), !!file),
    q = input;
  if (mode === "private" || [key, brave].some((x) => x && input.includes(x))) {
    status(
      "Remove private identifiers, keys or codes before sending. Nothing saved.",
    );
    return;
  }
  if (mode === "research") {
    q = searchQuestion(input, history);
    if (q.length > 500) {
      status("Shorten the public search question to 500 characters.");
      return;
    }
    const choice = await review(q);
    if (!["direct", "search"].includes(choice)) return;
    if (choice === "direct") {
      mode = "direct";
      q = input;
    } else {
      q = $("searchText").value.trim();
      if (
        secret.test(q) ||
        [key, brave].some((x) => x && q.includes(x)) ||
        q.length < 2 ||
        q.length > 500
      ) {
        status("Use a short public topic with no credentials.");
        return;
      }
    }
  }
  busy = true;
  cancelled = false;
  controller = new AbortController();
  modelLabel = label();
  $("send").disabled = $("attach").disabled = $("strategy").disabled = true;
  $("stop").hidden = false;
  $("input").value = "";
  let c = current();
  if (!c) {
    active = crypto.randomUUID();
    c = {
      id: active,
      title: file ? "Document session" : input.slice(0, 60),
      messages: [],
    };
    chats.unshift(c);
  }
  const user = { role: "user", content: input, file: !!file };
  c.messages.push(user);
  render();
  const display = addMessage({
    role: "assistant",
    content: mode === "research" ? "Reading sources…" : "Thinking…",
  });
  status("Working with " + label() + "…");
  try {
    let result;
    const calculation = mode === "direct" ? arithmetic(input) : null;
    if (calculation)
      result = { content: calculation, label: "Calculator · local" };
    else if (mode === "document") result = await documentAnswer(input);
    else if (mode === "research") result = await lookup(q, display);
    else {
      const budget = engine === "cloud" ? 30000 : Math.max(input.length, 6800);
      const reply = await infer(context(c.messages, budget), mode, (text) => {
        display.textContent = text;
        $("scroll").scrollTop = $("scroll").scrollHeight;
      });
      result = {
        content:
          (needsFresh.test(input) ? "No live check was performed.\n\n" : "") +
          reply,
        label:
          (mode === "reason" ? "Reasoning" : "Direct") + " · " + modelLabel,
      };
    }
    if (!cancelled) {
      c.messages.push({ role: "assistant", ...result });
      status(result.label);
    }
  } catch (err) {
    if (!cancelled) {
      user.error = true;
      c.messages.push({
        role: "assistant",
        content: err.message || "Request failed.",
        error: true,
        file: !!file,
      });
      status("Request failed. Edit your question or change settings.");
    }
  } finally {
    if (cancelled) {
      c.messages.pop();
      $("input").value = input;
      status("Stopped.");
    }
    busy = false;
    controller = null;
    $("send").disabled = $("attach").disabled = $("strategy").disabled = false;
    $("stop").hidden = true;
    persist();
    render();
    $("input").focus();
  }
};
$("mode").textContent = label();
render();
