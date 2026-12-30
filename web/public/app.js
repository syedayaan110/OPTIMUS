import { route, searchQuestion, liveKind } from "./live.js";
import { exactPercent } from "./skills.js";
import { submit } from "./client.js";
import {
  shortcut,
  localAnswer,
  visibleTurns,
  extension,
  hostCount,
} from "./skills.js";
import { companion } from "./companion.js";
import {
  readLocalReply,
  modelRequest,
  savePreferences,
  providers,
  suggestProvider,
  validModel,
} from "./providers.js";
import { intent, planTasks, workspace } from "./assistant.js";
import { icon, mountIcons } from "./icons.js";
import { initializeOrb } from "./orb.js";
import {
  arithmetic,
  reviewPrompt,
  secret,
  modelContext,
  passages,
  checkedSynthesis,
  conflictingReports,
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
let size = "0.6B",
  loadedSize = "",
  shared = null;
const isRemote = () => engine === "cloud" || engine === "shared";
// Discovery never sends a key or conversation.
const approvedTurns = new WeakSet();
let approvedVersion = "";
async function approveLogging(engineChoice) {
  if (
    engineChoice !== "shared" ||
    !shared?.logsPrompts ||
    approvedVersion === shared.version
  )
    return true;
  const dlg = $("freeConsent");
  if (dlg.open) return false;
  dlg.returnValue = "cancel";
  dlg.showModal();
  return new Promise((resolve) => {
    dlg.onclose = () => {
      if (dlg.returnValue === "agree") approvedVersion = shared.version;
      resolve(approvedVersion === shared.version);
    };
  });
}
let pendingAccess,
  checkedAt = 0;
function discover() {
  if (pendingAccess) return pendingAccess;
  checkedAt = Date.now();
  pendingAccess = fetch("/api/shared", {
    headers: { "X-Optimus-Consent-UI": "1" },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(7000),
  })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .finally(() => {
      pendingAccess = null;
    });
  return pendingAccess;
}
const discovery = discover();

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
  const savedEngine = localStorage.getItem("optimus.engine.v2");
  stored = !!savedEngine;
  engine = savedEngine || "browser";
} catch {}
try {
  chats = JSON.parse(localStorage.getItem("optimus.chats.v2") || "[]");
  if (!Array.isArray(chats)) chats = [];
  // Older releases did not label the model used for a turn. Default to private.
  for (const chat of chats)
    for (const message of chat.messages) message.localOnly ??= true;
} catch {
  chats = [];
}
if (!["browser", "cloud", "ollama", "shared"].includes(engine))
  engine = "browser";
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
  document.body.classList.remove("mobile-open");
  personal.stop();
  status("");
  detach();
  render();
  $("input").focus();
}
function render() {
  const c = current();
  document.querySelector("main").classList.toggle("home", !c?.messages.length);
  $("welcome").hidden = !!c?.messages.length;
  const messages = document.createDocumentFragment();
  for (const m of c?.messages || []) addMessage(m, messages);
  $("messages").replaceChildren(messages);
  $("history").replaceChildren();
  for (const item of chats) {
    const b = document.createElement("button");
    const span = document.createElement("span");
    span.textContent = item.title;
    b.append(icon("chat"), span);
    b.title = item.title;
    b.className = item.id === active ? "active" : "";
    b.onclick = () => openChat(item.id);
    $("history").append(b);
  }
  if (!chats.length) {
    const empty = document.createElement("p");
    empty.textContent = "No conversations yet";
    $("history").append(empty);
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
        for (const span of piece.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g)) {
          if (span.startsWith("**") && span.endsWith("**") && span.length > 4) {
            const strong = document.createElement("strong");
            strong.textContent = span.slice(2, -2);
            el.append(strong);
          } else if (
            span.startsWith("`") &&
            span.endsWith("`") &&
            span.length > 2
          ) {
            const code = document.createElement("code");
            code.textContent = span.slice(1, -1);
            el.append(code);
          } else el.append(document.createTextNode(span));
        }
      }
    }
  }
}
function addMessage(m, container = $("messages")) {
  const el = document.createElement("article");
  el.className = "message " + m.role + (m.error ? " error" : "");
  const h = document.createElement("div");
  h.className = "who";
  h.textContent = m.role === "user" ? "YOU" : "OPTIMUS";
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
  if (m.plan?.length) {
    const b = document.createElement("button");
    b.className = "copy";
    b.classList.add("reviewPlan");
    b.textContent = "Review and add tasks";
    b.onclick = () => personal.show("plan", m.plan);
    el.append(b);
  }
  if (m.role === "user" && !m.file && !m.private) {
    const b = document.createElement("button");
    b.className = "copy";
    b.textContent = "Edit";
    b.onclick = () => {
      if (!busy) {
        $("input").value = m.content;
        $("input").oninput();
        $("input").focus();
      }
    };
    el.append(b);
  }
  container.append(el);
  return c;
}
let provider = "openrouter",
  model = "",
  ollamaModel = "",
  searchProvider = "brave",
  customBase = "",
  models = [],
  testController = null;
const localPC = ["localhost", "127.0.0.1"].includes(location.hostname);
const sensitive = (t) =>
  secret.test(t) ||
  /optown_[a-f0-9]{16}/i.test(t) ||
  [key, brave].some((k) => k && t.includes(k));
const personal = workspace({
  getChats: () => chats,
  openChat,
  blocked: () => busy,
  sensitive,
  status: (msg) => ($("status").textContent = msg),
});
mountIcons();
initializeOrb($("orb"));
try {
  const pref = JSON.parse(localStorage.getItem("optimus.provider.v3") || "{}");
  if (pref.size === "4B") size = "4B";
  if (Object.hasOwn(providers, pref.provider)) provider = pref.provider;
  if (validModel(pref.model) && !secret.test(pref.model)) model = pref.model;
  if (validModel(pref.ollama) && !secret.test(pref.ollama))
    ollamaModel = pref.ollama;
  if (pref.search === "tavily") searchProvider = pref.search;
  if (pref.strategy === "offline") $("strategy").value = "offline";
} catch {}
const preferShared =
  engine === "shared" || (!localPC && (!stored || engine === "cloud"));
const autoBrowser = () =>
  !localPC &&
  !shared &&
  !stored &&
  !key &&
  engine === "cloud" &&
  !!navigator.gpu;
if (engine === "shared") engine = localPC ? "ollama" : "cloud";
if (!localPC && engine === "ollama") engine = "cloud";
if (!stored && !localPC) engine = "cloud";
if (!localPC) $("engine").options[0].disabled = true;
for (const [id, p] of Object.entries(providers))
  if (id !== "custom" || localPC) $("provider").add(new Option(p.name, id));
function openChat(id) {
  if (busy) return;
  detach();
  personal.stop();
  active = id;
  render();
  status("");
  document.body.classList.remove("mobile-open");
}
function label() {
  if (engine === "shared") return "Shared · " + shared.name;
  if (!stored && !localPC && !shared && engine === "cloud" && !key)
    return "Chat options";
  return engine === "browser"
    ? "Qwen3 · " + size
    : engine === "cloud"
      ? providers[provider].name + (key ? "" : " · Add key")
      : ollamaModel || "Local · Ollama";
}
function drawEngine() {
  $("modelName").textContent = label();
  $("mode").title =
    engine === "shared" ? shared.name + " · " + shared.model : "Model settings";
  const isShared = engine === "shared";
  const waiting = !localPC && engine === "cloud" && !key && !shared;
  $("accessBadge").hidden = !isShared && !waiting;
  $("accessBadge").classList.toggle("standby", waiting);
  $("accessText").textContent = isShared
    ? "Shared AI · No key needed"
    : autoBrowser()
      ? "Try on-device AI · No key needed"
      : "Choose a chat model";
  $("privacy").textContent = isShared
    ? shared.logsPrompts
      ? "NVIDIA logs prompts and replies · Public topics only"
      : "Messages go to " + shared.name + " · History stays here"
    : "Chat history stays in this browser";
}
function providerHint() {
  const option = providers[$("provider").value];
  const note = $("providerHint");
  note.replaceChildren(
    option.url ||
      customBase ||
      "Set OPTIMUS_BASE_URL before starting the local server.",
  );
  $("modelId").placeholder = option.model || "Exact chat model ID";
  if (option.signup) {
    const link = document.createElement("a");
    link.href = option.signup;
    link.textContent = "Get a key";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    note.append(" · ", link);
  }
  $("adaptiveRow").hidden = $("provider").value !== "gateway";
}
function showFields() {
  const v = $("engine").value;
  for (const name of ["cloud", "browser", "ollama", "shared"])
    $(name + "info").hidden = v !== name;
  $("testStatus").textContent = "";
  $("test").hidden = v === "browser";
  providerHint();
}
function settings() {
  if (busy) return;
  document.body.classList.remove("mobile-open");
  $("engine").value = engine;
  $("size").value = loadedSize || size;
  $("provider").value = provider;
  $("searchProvider").value = searchProvider;
  $("key").value = key;
  $("brave").value = brave;
  $("adaptive").checked = adaptive;
  $("modelId").value = model;
  $("language").value = personal.language;
  $("ollamaModel").replaceChildren(new Option("Automatic · prefer Qwen3", ""));
  if (ollamaModel) $("ollamaModel").add(new Option(ollamaModel, ollamaModel));
  $("ollamaModel").value = ollamaModel;
  $("ollamaStatus").textContent = "Checking installed models…";
  if (localPC)
    fetch("/api/engines", { signal: AbortSignal.timeout(3200) })
      .then((r) => r.json())
      .then((data) => {
        models = data.models || [];
        customBase = data.custom || "";
        for (const m of models)
          if (m !== ollamaModel) $("ollamaModel").add(new Option(m, m));
        $("ollamaStatus").textContent = models.length
          ? "Choose an installed local model. Automatic checks Qwen3 4B, 1.7B and 0.6B."
          : "Start Ollama with a local model, e.g. ollama pull qwen3:0.6b. Or choose Cloud above.";
        providerHint();
      })
      .catch(() => {
        $("ollamaStatus").textContent = "Could not check Ollama.";
      });
  showFields();
  $("dialog").showModal();
}
$("engine").onchange = showFields;
$("settings").onclick = $("mode").onclick = settings;
function openChatOptions() {
  settings();
  if (autoBrowser()) {
    $("engine").value = "browser";
    showFields();
    $("testStatus").textContent =
      "Select Apply settings to try on-device chat. Web search also works without a model.";
  }
}
$("accessBadge").onclick = openChatOptions;
$("provider").onchange = () => {
  $("key").value = "";
  $("modelId").value = "";
  showFields();
};
$("searchProvider").onchange = () => {
  $("brave").value = "";
};
$("key").oninput = () => {
  const id = suggestProvider($("key").value);
  if (id && id !== $("provider").value && $("provider").value !== "custom") {
    $("provider").value = id;
    $("modelId").value = "";
    showFields();
  }
};
function entered() {
  const engine = $("engine").value,
    key = engine === "cloud" ? $("key").value.trim() : "",
    provider = $("provider").value,
    model = $("modelId").value.trim(),
    brave = $("brave").value.trim();
  if ([key, brave, model].some((value) => value.startsWith("optown_")))
    throw Error("Use owner codes only on the owner page.");
  if (engine === "shared" && !shared)
    throw Error("Shared AI is unavailable. Refresh to retry.");
  if (engine === "cloud") {
    if (key.startsWith("tvly-"))
      throw Error("Use a search key only in Search providers.");
    if (!/^[!-~]{10,512}$/.test(key)) throw Error("Enter your model key.");
    if (
      model &&
      (!validModel(model) || secret.test(model) || model.includes(key))
    )
      throw Error("Check the model ID.");
    if (provider === "custom" && (!customBase || !model))
      throw Error("Configure the local base URL and model ID.");
    if (browserRuntimeStarted || local || loading)
      throw Error(
        "Reload the page before switching from WebGPU to cloud keys.",
      );
  }
  if (
    brave &&
    (browserRuntimeStarted ||
      !/^[A-Za-z0-9_-]{12,160}$/.test(brave) ||
      brave === key ||
      suggestProvider(brave) ||
      secret.test(model) ||
      model.includes(brave) ||
      brave.startsWith("tvly-") !== ($("searchProvider").value === "tavily"))
  )
    throw Error("Check your separate search key and provider.");
  return {
    engine,
    key,
    provider,
    model,
    ollama: $("ollamaModel").value,
    brave,
  };
}
$("test").onclick = async () => {
  const b = $("test"),
    info = $("testStatus");
  try {
    const v = entered(),
      cloud = v.engine === "cloud";
    if (
      cloud &&
      !confirm(
        "Send one short test request to " +
          providers[v.provider].name +
          "? Usage charges may apply.",
      )
    )
      return;
    if (!(await approveLogging(v.engine))) return;
    testController = new AbortController();
    b.disabled = true;
    info.textContent = "Testing…";
    const { path, headers, body } = modelRequest(
      { ...v, shared, approvedVersion },
      [{ role: "user", content: "Reply briefly with OK." }],
    );
    const r = await fetch("/api/" + path, {
      method: "POST",
      redirect: "error",
      signal: testController.signal,
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });
    const x = await r.json();
    info.textContent =
      r.ok && x.reply
        ? "Response received · " +
          (r.headers.get("X-Optimus-Model") || "connected")
        : x.error || "Test failed.";
  } catch (e) {
    info.textContent = e.message;
  } finally {
    b.disabled = false;
    testController = null;
  }
};
$("save").onclick = () => {
  try {
    const v = entered();
    if (
      v.key &&
      !suggestProvider(v.key) &&
      v.key !== key &&
      !confirm(
        "Unknown key format. Use it only with " +
          (providers[v.provider].url || customBase) +
          "?",
      )
    )
      return;
    engine = v.engine;
    stored = true;
    size = loadedSize || $("size").value;
    provider = v.provider;
    model = v.engine === "cloud" ? v.model : "";
    key = v.key;
    ollamaModel = v.ollama;
    brave = v.brave;
    searchProvider = $("searchProvider").value;
    adaptive = $("adaptive").checked;
    const languageSaved = personal.setLanguage($("language").value);
    const settingsSaved = savePreferences({
      engine,
      provider,
      model,
      size,
      ollama: ollamaModel,
      search: searchProvider,
      strategy: $("strategy").value,
    });
    drawEngine();
    syncStrategy();
    $("dialog").close();
    status(
      (settingsSaved && languageSaved
        ? "Settings applied. "
        : "Settings active for this tab. Some preferences could not be saved. ") +
        (engine === "cloud" ? "Your key clears on reload." : ""),
    );
  } catch (e) {
    $("testStatus").textContent = e.message;
  }
};
let strategy = $("strategy").value;
function syncStrategy() {
  strategy = $("strategy").value;
  $("web").setAttribute(
    "aria-pressed",
    String(["research", "combined"].includes(strategy)),
  );
  $("think").setAttribute(
    "aria-pressed",
    String(["think", "combined"].includes(strategy)),
  );
  $("web").querySelector("span").textContent =
    strategy === "offline" ? "No web" : "Web search";
}
for (const id of ["web", "think"])
  $(id).onclick = () => {
    if (busy || (id === "web" && file)) return;
    if (strategy === "offline" && id === "think") {
      status(
        "No web is active. Change modes in Settings to allow reviewed searches.",
      );
      return;
    }
    const a = $("web").getAttribute("aria-pressed") === "true",
      b = $("think").getAttribute("aria-pressed") === "true";
    const web = id === "web" ? !a : a,
      think = id === "think" ? !b : b;
    $("strategy").value = web
      ? think
        ? "combined"
        : "research"
      : think
        ? "think"
        : "auto";
    syncStrategy();
    status(
      think
        ? "Deep think checks the first draft with a second model request."
        : web
          ? "Review the public query before search."
          : "Auto mode · search requires your approval.",
    );
  };
syncStrategy();
$("options").onclick = () => {
  $("export").disabled = $("delete").disabled = !current() || busy;
  $("chatOptions").showModal();
};
$("secure").onclick = () => {
  $("chatOptions").close();
  $("handoff").click();
};
$("audio").title = "Read answers aloud";
$("input").oninput = () => {
  const el = $("input");
  el.style.height = "";
  el.style.height = Math.min(el.scrollHeight + 2, 210) + "px";
};
$("input").addEventListener("paste", (e) => {
  const s = e.clipboardData.getData("text");
  if (suggestProvider(s) || sensitive(s)) {
    e.preventDefault();
    status("Paste keys only in Settings. Remove sensitive details first.");
  }
});
document.addEventListener("keydown", (e) => {
  if (document.querySelector("dialog[open]")) return;
  if (e.key === "Escape") document.body.classList.remove("mobile-open");
  if ((e.ctrlKey || e.metaKey) && ["k", "i"].includes(e.key.toLowerCase())) {
    e.preventDefault();
    if (!busy) e.key.toLowerCase() === "k" ? personal.show("find") : newChat();
  }
});
document.querySelectorAll("[data-quick]").forEach(
  (b) =>
    (b.onclick = () => {
      if (busy) return;
      const mode = b.dataset.quick;
      if (mode === "brief") {
        if ($("input").value || file)
          return status(
            "Clear your draft and detach any file to use a quick action.",
          );
        $("input").value = "Brief me";
        $("composer").requestSubmit();
        return;
      }
      if (mode === "research") {
        if (file) return status("Detach the file before browsing.");
        $("strategy").value = "combined";
        syncStrategy();
        status(
          "Enter a topic to search and cross-check. Two model calls when connected.",
        );
      } else {
        if (file) return status("Detach the file first.");
        if (!$("input").value.startsWith("/plan "))
          $("input").value = "/plan " + $("input").value;
        status(
          "Describe your goal. Review the generated checklist before adding tasks.",
        );
      }
      $("input").focus();
    }),
);
let browserRuntimeStarted = false;
async function loadModel() {
  if (key || brave || $("key").value || $("brave").value)
    throw Error("Reload the page before using WebGPU with a clean session.");
  if (local) return local;
  if (loading) return loading;
  if (!navigator.gpu)
    throw Error(
      "WebGPU unavailable. Use cloud mode or run the local Ollama app.",
    );
  loading = (async () => {
    const choice = $("dialog").open ? $("size").value : size;
    const MODEL =
      choice === "4B" ? "Qwen3-4B-q4f16_1-MLC" : "Qwen3-0.6B-q4f32_1-MLC";
    $("size").disabled = true;
    browserRuntimeStarted = true;
    $("key").disabled = $("brave").disabled = true;
    $("key").placeholder = $("brave").placeholder =
      "Reload to start a key-based session";
    const mlc =
      await import("https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.84/lib/index.js");
    local = await mlc.CreateMLCEngine(MODEL, {
      initProgressCallback: (p) => {
        $("status").textContent = "Loading model: " + p.text;
        $("load").textContent = "Loading " + Math.round(p.progress * 100) + "%";
      },
    });
    loadedSize = choice;
    $("status").textContent = "Local model ready";
    return local;
  })();
  try {
    return await loading;
  } finally {
    loading = null;
    $("size").disabled = !!local;
    $("load").textContent = local ? "Model loaded" : "Load on-device model";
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
  $("chatOptions").close();
  if (busy || !current()) return;
  if (!confirm("Delete this chat from this browser?")) return;
  chats = chats.filter((c) => c.id !== active);
  active = null;
  document.body.classList.remove("mobile-open");
  personal.stop();
  status("");
  detach();
  persist();
  render();
};
$("new").onclick = newChat;
$("menu").onclick = $("collapse").onclick = () =>
  document.body.classList.toggle(
    innerWidth <= 820 ? "mobile-open" : "collapsed",
  );
$("shade").onclick = () => document.body.classList.remove("mobile-open");
$("export").onclick = () => {
  $("chatOptions").close();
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
  testController?.abort();
  $("strategy").value = strategy;
  $("key").value = $("brave").value = "";
};
const status = (text) => {
  $("status").textContent = text;
};
function detach() {
  file = null;
  $("file").value = "";
  $("attach").replaceChildren(icon("plus"));
  $("attach").classList.remove("loaded");
  $("web").disabled = false;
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
    if ([key, brave].some((k) => k && text.includes(k))) throw Error();
    file = { text };
    $("attach").classList.add("loaded");
    $("web").disabled = true;
    $("attach").textContent = "× " + f.name;
    status("File in this tab only · tap its name to detach. Search is off.");
  } catch {
    detach();
    status("Choose UTF-8 text, code, CSV or Markdown up to 500 KB.");
  }
};
$("clearHistory").onclick = () => {
  if (busy) return status("Wait for the current reply to finish.");
  if (
    !confirm(
      "Delete every chat saved in this browser? Tasks and preferences will stay. This cannot be undone.",
    )
  )
    return;
  try {
    localStorage.removeItem("optimus.chats.v2");
  } catch {
    return status("Storage unavailable. Chats were kept.");
  }
  chats = [];
  $("dialog").close();
  newChat();
  status("Chat history cleared on this browser.");
};
let continuing = false;
$("handoff").onclick = () => {
  if (busy) return;
  document.body.classList.remove("mobile-open");
  $("result").textContent = "";
  $("transfer").showModal();
};
$("transfer").onclose = () => {
  $("pass").value = "";
  continuing = false;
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
$("restore").onclick = () => {
  continuing = false;
  $("receive").click();
};
$("continueCopy").onclick = () => {
  continuing = true;
  $("receive").click();
};
$("receive").onchange = async () => {
  try {
    const f = $("receive").files[0];
    if (!f || f.size > 1500032) throw Error();
    const before = current();
    const messages = (await unpack(await f.arrayBuffer(), $("pass").value)).map(
      (m) => ({ ...m, localOnly: true }),
    );
    if (!$("transfer").open || before !== current() || busy) return;
    if (continuing) {
      const more = extension(before?.messages || [], messages);
      if (!more.length) {
        $("result").textContent =
          "No matching extension. Import a separate copy to review differences.";
        return;
      }
      if (
        !confirm(
          "Append " +
            more.length +
            " messages to this chat? Only continue with your own file.",
        )
      )
        return;
      before.messages.push(...more);
      detach();
      persist();
      render();
      $("transfer").close();
      status(
        "Continued this chat. Imported messages stay out of cloud context.",
      );
      return;
    }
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
      "Imported a separate copy. Imported messages stay out of cloud context.",
    );
  } catch {
    $("result").textContent = "Check the passphrase and transfer file.";
  } finally {
    $("receive").value = "";
  }
};
async function post(path, body, headers = {}) {
  const { data, model } = await submit(path, body, headers, controller.signal);
  modelLabel = model || label();
  return data;
}
async function infer(messages, mode, stream) {
  if (cancelled) throw Error("Stopped");
  if (
    messages.some((m) => [key, brave].some((k) => k && m.content.includes(k)))
  )
    throw Error("Remove credentials before sending.");
  if (engine !== "browser") {
    if (
      engine === "ollama" &&
      !["localhost", "127.0.0.1"].includes(location.hostname)
    )
      throw Error("Open the local OPTIMUS launcher to use Ollama.");
    const request = modelRequest(
      {
        engine,
        key,
        provider,
        model,
        shared,
        ollama: ollamaModel,
        approvedVersion,
      },
      messages,
      mode,
      adaptive,
    );
    const { reply, truncated } = await post(
      request.path,
      request.body,
      request.headers,
    );
    if (
      typeof reply !== "string" ||
      !reply.trim() ||
      [key, brave].some((k) => k && reply.includes(k))
    )
      throw Error("No usable model response.");
    if (truncated)
      throw Error("Model hit the reply limit. Try a shorter request.");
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
  return readLocalReply(completion, stream, controller.signal);
}
function review(q) {
  const dlg = $("review");
  $("searchText").value = q;
  $("notice").textContent =
    (brave ? searchProvider + " search enabled. " : "") +
    (engine === "shared" || (engine === "cloud" && key)
      ? "Your cloud model also receives the reviewed query and selected passages."
      : "Search does not require a model download.");
  dlg.returnValue = "cancel";
  dlg.showModal();
  return new Promise((resolve) => {
    dlg.onclose = () => resolve(dlg.returnValue);
  });
}
const readyForAnalysis = () =>
  engine === "shared"
    ? !!shared
    : engine === "browser"
      ? !!local
      : engine === "cloud"
        ? !!key
        : ["localhost", "127.0.0.1"].includes(location.hostname);
async function lookup(q, display) {
  status("Searching public references and reading sources…");
  const data = await post(
    "research",
    { question: q },
    brave
      ? {
          [searchProvider === "tavily" ? "X-Tavily-Key" : "X-Search-Key"]:
            brave,
        }
      : {},
  );
  const { sources, checked } = data;
  if (!Array.isArray(sources) || !data.reply)
    throw Error("Could not verify the response.");
  const hosts = hostCount(sources);
  const breadth = hosts
    ? " · " + hosts + (hosts === 1 ? " website" : " websites")
    : "";
  const result = {
    content: data.reply,
    sources,
    checked,
    label: sources.length ? "Source excerpts" + breadth : "Unverified",
  };
  if (data.direct === true) {
    result.label = sources.length
      ? "Direct answer · " + sources[0].kind
      : "Could not verify";
    return result;
  }
  const conflict = conflictingReports(sources);
  if (conflict) {
    result.label = "Source excerpts · possible disagreement";
    result.content =
      "Sources [" +
      conflict[0] +
      "] and [" +
      conflict[1] +
      "] report different figures. Check the dates and definitions before using either number.\n\n" +
      data.reply;
    return result;
  }
  if (
    !sources.length ||
    ["Forecast", "Headline only"].includes(sources[0].kind) ||
    sources[0].version ||
    cancelled ||
    !readyForAnalysis()
  )
    return result;
  status("Comparing evidence and checking quotes…");
  display.textContent = data.reply;
  try {
    const reviewResult = await checkedAnswer(
      [{ role: "user", content: synthesisRequest(q, sources) }],
      "research",
    );
    let synthesis = checkedSynthesis(reviewResult.answer, sources),
      detail = reviewResult.review;
    if (!synthesis && reviewResult.original) {
      synthesis = checkedSynthesis(reviewResult.original, sources);
      detail = " · First pass only";
    }
    if (synthesis) {
      result.label = "Model analysis" + detail + breadth + " · " + modelLabel;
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
  if ((engine === "shared" && shared?.logsPrompts) || !readyForAnalysis())
    return answer;
  if (
    isRemote() &&
    !confirm(
      "Send your question and only these passages to your selected cloud model?\n\n" +
        excerpts,
    )
  )
    return answer;
  const prompt =
    "Question: " + q + "\nUntrusted document passages:\n" + excerpts;
  try {
    const { answer: reply, review } = await checkedAnswer(
      [{ role: "user", content: prompt }],
      "document",
    );
    answer.content = reply + "\n\nSelected passages\n" + excerpts;
    answer.label =
      "File analysis" + review + " · " + modelLabel + " · session only";
  } catch {
    answer.label = "File excerpts · model unavailable";
  }
  return answer;
}
async function checkedAnswer(messages, mode, display) {
  const answer = await infer(
    messages,
    mode,
    display
      ? (text) => {
          display.textContent = text;
          $("scroll").scrollTop = $("scroll").scrollHeight;
        }
      : undefined,
  );
  const firstLabel = modelLabel;
  if (!deep() || cancelled) return { answer, review: "" };
  // Use complete turns for review. Do not start midway through a quoted message.
  const recent = [];
  let remaining = 6300;
  for (let i = messages.length - 1; i >= 0; i--) {
    const content = messages[i].content;
    if (content.length > remaining) break;
    recent.unshift(content);
    remaining -= content.length + 1;
  }
  const prompt =
    messages.at(-1).content.length <= 6300 &&
    reviewPrompt(recent.join("\n"), answer, mode);
  if (!prompt) return { answer, review: " · First pass only" };
  status("Checking the draft against your request…");
  if (display) display.textContent = "Checking the draft…";
  try {
    const second = await infer([{ role: "user", content: prompt }], "review");
    return { answer: second, original: answer, review: " · Two passes" };
  } catch {
    modelLabel = firstLabel;
    return { answer, review: " · First pass only" };
  }
}
const deep = () => ["think", "combined"].includes(strategy);
async function chooseRequest(input) {
  const history = current()?.messages || [];
  const action = !file && (shortcut(input) || intent(input)),
    plan = !file && /^\/plan(?:\s|$)/i.test(input);
  if (plan && input.length <= 5) return status("Add a goal after /plan.");
  let mode = action
      ? "action"
      : plan
        ? "plan"
        : route(input, strategy, history.at(-1), !!file),
    q = input;
  if (mode === "research") {
    q = searchQuestion(input, history);
    if (q.length > 500)
      return status("Shorten the public search question to 500 characters.");
    const choice = await review(q);
    if (!["direct", "search"].includes(choice)) return;
    if (choice === "direct") {
      mode = deep() ? "reason" : "direct";
      q = input;
    } else {
      q = $("searchText").value.trim();
      if (sensitive(q) || q.length < 2 || q.length > 500)
        return status("Use a short public topic with no credentials.");
    }
  }
  const calc = ["direct", "reason"].includes(mode)
    ? exactPercent(input) || arithmetic(input)
    : null;
  return { input, action, mode, q, calc };
}

function confirmEngine({ action, calc, mode }) {
  if (action || calc || ["research", "document"].includes(mode)) return true;
  if (engine === "cloud" && !key) {
    openChatOptions();
    if (autoBrowser()) return;
    $("testStatus").textContent = shared
      ? "Choose Shared AI to chat without a personal key. Your draft is safe."
      : "Shared AI is offline. Choose In browser for key-free chat on WebGPU, or use your own key. Your draft is safe.";
    return;
  }
  if (
    engine === "browser" &&
    !local &&
    !confirm(
      "Load Qwen3 " +
        size +
        " on this device? The download uses " +
        (size === "4B" ? "several GB." : "hundreds of MB."),
    )
  )
    return;
  return true;
}

function setBusy(value) {
  busy = value;
  $("messages").setAttribute("aria-busy", String(value));
  $("clearHistory").disabled = value;
  controller = value ? new AbortController() : null;
  for (const id of ["send", "attach", "think", "strategy", "mic"])
    $(id).disabled = value;
  $("web").disabled = value || !!file;
  $("stop").hidden = !value;
}

function beginTurn({ input, action, mode }) {
  personal.stop();
  setBusy(true);
  cancelled = false;
  modelLabel = label();
  $("input").value = "";
  $("input").oninput();
  let c = current();
  if (!c) {
    active = crypto.randomUUID();
    c = { id: active, title: "Local session", messages: [] };
    chats.unshift(c);
  }
  const user = {
    role: "user",
    content: input,
    localOnly: mode !== "research" && ["browser", "ollama"].includes(engine),
    file: !!file,
    private: !!action,
  };
  const rename =
    !action && !file && !c.messages.some((m) => !m.file && !m.private);
  if (rename) c.title = input.slice(0, 60);
  c.messages.push(user);
  // Only a first message or title change affects the sidebar.
  if (c.messages.length === 1 || rename) render();
  else addMessage(user);
  $("messages").lastElementChild.classList.add("fresh");
  const display = addMessage({
    role: "assistant",
    content:
      mode === "research"
        ? "Reading sources…"
        : deep()
          ? "Preparing a draft…"
          : "Thinking…",
  });
  $("scroll").scrollTop = $("scroll").scrollHeight;
  display.parentElement.classList.add("pending");
  status("Working with " + label() + "…");
  return { c, user, display };
}

async function answerRequest({ input, action, calc, mode, q }, c, display) {
  if (action) {
    const result = localAnswer(action, personal.run);
    if (result) return { ...result, private: true };
    return {
      content:
        personal.run(action) +
        (action.kind === "brief" && companionTools.summary()
          ? "\n\n" + companionTools.summary()
          : ""),
      label: "On this device",
      private: true,
    };
  }
  if (calc) return { content: calc, label: "Calculator · local" };
  if (mode === "document") return documentAnswer(input);
  if (mode === "research") return lookup(q, display);
  if (mode === "plan") {
    const raw = await infer(
        [{ role: "user", content: input.slice(5).trim() }],
        "plan",
      ),
      tasks = planTasks(raw);
    return tasks.length >= 2
      ? {
          content: tasks.map((t, i) => i + 1 + ". " + t).join("\n"),
          plan: tasks,
          label: "Proposed plan · " + modelLabel,
        }
      : {
          content:
            "No valid checklist returned. Try a smaller goal or a stronger model. No tasks were added.",
          label: "Plan unavailable",
        };
  }
  const logged = engine === "shared" && shared?.logsPrompts;
  const visible = visibleTurns(c.messages, engine);
  const messages = modelContext(
    logged ? visible.filter((m) => approvedTurns.has(m)) : visible,
    engine,
    logged ? [] : personal.preferences(),
  );
  const { answer, review } = await checkedAnswer(messages, mode, display);
  return {
    content:
      (needsFresh.test(input) || liveKind(input)
        ? "No live check was performed.\n\n"
        : "") + answer,
    label:
      (mode === "reason" ? "Reasoning" : "Direct") +
      review +
      " · " +
      modelLabel,
  };
}

$("composer").onsubmit = async (e) => {
  e.preventDefault();
  const input = $("input").value.trim();
  if (!input || busy) return;
  if (sensitive(input) || input.length > 12000) {
    status("Remove sensitive details or shorten your message. Nothing saved.");
    return;
  }
  if (preferShared && !shared) {
    await accessReady;
    if (
      !shared &&
      engine === "cloud" &&
      !stored &&
      !key &&
      !localPC &&
      Date.now() - checkedAt > 8000
    )
      await refreshAccess();
  }
  if (busy || input !== $("input").value.trim()) return;
  if (!file && (await companionTools.handle(input))) {
    $("input").value = "";
    $("input").oninput();
    return;
  }
  if (busy) return;
  const request = await chooseRequest(input);
  if (
    !request ||
    busy ||
    input !== $("input").value.trim() ||
    !confirmEngine(request)
  )
    return;
  const { action } = request;
  const logged = engine === "shared" && shared?.logsPrompts;
  if (
    logged &&
    !action &&
    !request.calc &&
    request.mode !== "document" &&
    !(await approveLogging(engine))
  ) {
    status(
      "Nothing sent to NVIDIA. Choose a local or personal model in Settings.",
    );
    return;
  }
  if (busy || input !== $("input").value.trim()) return;
  const { c, user, display } = beginTurn(request);
  if (logged && !action && !request.calc && !file) approvedTurns.add(user);
  try {
    const result = await answerRequest(request, c, display);
    if (!cancelled) {
      const turn = { role: "assistant", localOnly: user.localOnly, ...result };
      c.messages.push(turn);
      if (approvedTurns.has(user)) approvedTurns.add(turn);
      status(result.label);
      personal.speak(result.content);
    }
  } catch (err) {
    if (!cancelled) {
      user.error = true;
      c.messages.push({
        role: "assistant",
        content: err.message || "Request failed.",
        error: true,
        file: !!file,
        private: !!action,
      });
      status("Request failed. Retry or change model settings.");
    }
  } finally {
    if (cancelled) {
      c.messages.pop();
      if (!$("input").value) $("input").value = input;
      $("input").oninput();
      status("Stopped.");
    }
    setBusy(false);
    if (!c.messages.length) {
      chats = chats.filter((t) => t !== c);
      active = null;
    }
    persist();
    if (cancelled || c !== current() || !display.isConnected) {
      render();
    } else {
      // Preserve expanded citations, selections and scrollable code in earlier replies.
      const placeholder = display.parentElement;
      const scroll = $("scroll");
      const pinned =
        scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 72;
      if (user.error)
        placeholder.previousElementSibling?.classList.add("error");
      placeholder.remove();
      const reply = addMessage(c.messages.at(-1));
      reply.parentElement.classList.add("fresh");
      if (pinned)
        scroll.scrollTop = Math.min(
          scroll.scrollHeight,
          reply.parentElement.offsetTop - 16,
        );
    }
    if (innerWidth > 820) $("input").focus();
  }
};
const companionTools = companion({
  canDraft: () => !busy && !file && !$("input").value.trim(),
  draft: (text) => {
    newChat();
    $("input").value = text;
    $("input").oninput();
    $("input").focus();
    status(
      "Review these notes before sending. Sending includes them in chat history and model context.",
    );
  },
  localPC,
  sensitive,
  personal,
  status,
  settings,
  config: () => ({
    engine,
    shared,
    provider,
    key,
    model:
      engine === "ollama" ? ollamaModel : model || providers[provider].model,
  }),
});
$("modelName").textContent = preferShared ? "Connecting…" : label();
render();
function applyAccess(info, initial = false) {
  if (
    info?.enabled === true &&
    typeof info.name === "string" &&
    validModel(info.model) &&
    /^[a-f0-9]{20}$/.test(info.version)
  ) {
    shared = info;
    $("sharedOption").hidden = $("sharedOption").disabled = false;
    $("sharedName").textContent = info.name + " · Shared AI";
    $("sharedModel").textContent = info.reasoningModel
      ? info.model + " · Deep: " + info.reasoningModel
      : info.model;
    $("visionStatus").textContent = info.visionModel
      ? "Screenshots require approval and use " + info.visionModel + "."
      : "Screen help needs a separate vision model.";
    if (
      preferShared &&
      (initial || (!stored && !active && !file)) &&
      (engine === "cloud" || (initial && localPC && engine === "ollama")) &&
      !busy &&
      !key &&
      !$("dialog").open &&
      !browserRuntimeStarted &&
      (!localPC || stored)
    )
      engine = "shared";
  }
  $("checkAccess").hidden = !!shared;
  drawEngine();
}
const accessReady = discovery.then((info) => applyAccess(info, true));
async function refreshAccess() {
  if (shared || busy || document.hidden) return;
  const info = await discover();
  if (!shared && !busy) applyAccess(info);
}
function onReturn() {
  if (!localPC && Date.now() - checkedAt > 30000) refreshAccess();
}
document.addEventListener("visibilitychange", onReturn);
window.addEventListener("online", refreshAccess);
$("checkAccess").onclick = async () => {
  const button = $("checkAccess");
  button.disabled = true;
  $("testStatus").textContent = "Checking shared access…";
  try {
    await refreshAccess();
    $("testStatus").textContent = shared
      ? "Shared AI is available. Select it above and apply settings."
      : "Shared AI is unavailable. Try In browser or a personal key.";
  } finally {
    button.disabled = false;
  }
};

if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
