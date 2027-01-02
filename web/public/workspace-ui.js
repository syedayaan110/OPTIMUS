import { icon } from "./icons.js";
const $ = (id) => document.getElementById(id);

function motionPreference() {
  const key = "optimus.reduceMotion";
  const system = matchMedia("(prefers-reduced-motion: reduce)");
  const toggle = $("motion");
  let quiet = false;
  try {
    quiet = localStorage.getItem(key) === "yes";
  } catch {}
  function apply() {
    document.documentElement.classList.toggle("quiet", quiet);
    toggle.disabled = system.matches;
    toggle.querySelector("span").textContent = system.matches
      ? "Reduced motion · system setting"
      : "Reduce motion";
    toggle.setAttribute("aria-pressed", String(system.matches || quiet));
  }
  toggle.onclick = () => {
    quiet = !quiet;
    apply();
    try {
      localStorage.setItem(key, quiet ? "yes" : "no");
    } catch {}
  };
  system.addEventListener("change", apply);
  apply();
}

function sidebar() {
  const mobile = matchMedia("(max-width: 820px)");
  const menu = $("menu"),
    collapse = $("collapse");
  const classes = document.body.classList;
  const main = document.querySelector("main");
  function sync() {
    const overlay = mobile.matches && classes.contains("mobile-open");
    main.inert = overlay;
    menu.setAttribute(
      "aria-expanded",
      String(mobile.matches ? overlay : !classes.contains("collapsed")),
    );
    if (overlay && !$("sidebar").contains(document.activeElement))
      collapse.focus();
  }
  menu.onclick = collapse.onclick = () => {
    const open = classes.toggle(mobile.matches ? "mobile-open" : "collapsed");
    sync();
    if (mobile.matches ? !open : open) menu.focus();
    else if (!mobile.matches) collapse.focus();
  };
  $("shade").onclick = () => {
    classes.remove("mobile-open");
    sync();
    menu.focus();
  };
  mobile.addEventListener("change", () => {
    classes.remove("mobile-open");
    sync();
  });
  // Other tool panels also dismiss the drawer before opening a dialog.
  new MutationObserver(sync).observe(document.body, {
    attributes: true,
    attributeFilter: ["class"],
  });
  sync();
}

function commands(hasFile, extended) {
  const input = $("input"),
    list = $("commands"),
    toggle = $("shortcuts");
  const entries = [
    ["/brief", "Daily briefing", "sun"],
    ["/task ", "Add a task", "tasks"],
    ["/tasks", "Show open tasks", "plan"],
    ["/focus 25", "Start a 25-minute timer", "focus"],
    ["/plan ", "Draft a plan with the model", "brain"],
    ["/memory", "Show saved preferences", "memory"],
  ];
  if (extended) entries.splice(1, 0, ["/day", "Plan focus blocks", "time"]);
  const autoSize = CSS.supports("field-sizing", "content");
  let selected = -1;
  function close() {
    list.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    selected = -1;
  }
  function refresh() {
    if (hasFile() || !/^\/[a-z]{0,10}$/i.test(input.value)) {
      if (!list.hidden) close();
      return;
    }
    close();
    const prefix = input.value.toLowerCase();
    list.replaceChildren();
    for (const [value, desc, glyph] of entries) {
      if (!value.startsWith(prefix)) continue;
      const row = document.createElement("button");
      const command = document.createElement("b");
      command.textContent = value.trim();
      row.type = "button";
      row.id = "command-" + list.childElementCount;
      row.tabIndex = -1;
      row.setAttribute("role", "option");
      row.append(icon(glyph), command, desc);
      row.onmousedown = (e) => e.preventDefault();
      row.onclick = () => {
        input.value = value;
        input.oninput();
        close();
        input.focus();
        input.setSelectionRange(value.length, value.length);
      };
      list.append(row);
    }
    list.hidden = !list.childElementCount;
    toggle.setAttribute("aria-expanded", String(!list.hidden));
    list.scrollTop = 0;
  }
  input.oninput = () => {
    if (!autoSize) {
      input.style.height = "";
      input.style.height = Math.min(input.scrollHeight + 2, 210) + "px";
    }
    refresh();
    const hide = !!input.value && list.hidden;
    if (toggle.hidden !== hide) toggle.hidden = hide;
  };
  toggle.onclick = () => {
    if (hasFile()) return;
    if (!list.hidden) {
      close();
      if (input.value === "/") {
        input.value = "";
        input.oninput();
      }
    } else {
      if (!input.value) input.value = "/";
      input.oninput();
    }
    input.focus();
  };
  input.onkeydown = (e) => {
    if (e.isComposing || e.shiftKey || e.keyCode === 229) return;
    if (!list.hidden) {
      const items = list.children;
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        items[selected]?.setAttribute("aria-selected", "false");
        const first = e.key === "ArrowDown" ? 0 : items.length - 1;
        selected =
          selected < 0
            ? first
            : (selected + (e.key === "ArrowDown" ? 1 : -1) + items.length) %
              items.length;
        const item = items[selected];
        item.setAttribute("aria-selected", "true");
        input.setAttribute("aria-activedescendant", item.id);
        item.scrollIntoView({ block: "nearest" });
        return;
      }
      const exact = entries.some(
        ([v]) => v.trim() === input.value.trim().toLowerCase(),
      );
      if (e.key === "Tab" || (e.key === "Enter" && (selected >= 0 || !exact))) {
        e.preventDefault();
        items[Math.max(selected, 0)].click();
        return;
      }
    }
    if (e.key === "Enter") {
      e.preventDefault();
      $("composer").requestSubmit();
    }
  };
  // Selecting a command only drafts text. Sending always uses the regular form.
  document.addEventListener("pointerdown", (e) => {
    if (
      !list.hidden &&
      !list.contains(e.target) &&
      !toggle.contains(e.target) &&
      e.target !== input
    )
      close();
  });
  input.addEventListener("blur", (e) => {
    if (e.relatedTarget !== toggle && !list.contains(e.relatedTarget)) close();
  });
  $("composer").addEventListener("submit", close);
  return close;
}

function copyButton(text, label = "Copy") {
  const b = document.createElement("button");
  b.className = "copy";
  b.type = "button";
  let reset;
  const show = (glyph, caption) => b.replaceChildren(icon(glyph), caption);
  show("copy", label);
  b.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text());
      show("tick", "Copied");
    } catch {
      show("copy", "Copy unavailable");
    }
    clearTimeout(reset);
    reset = setTimeout(() => show("copy", label), 1800);
  };
  return b;
}
function codeBlock(raw) {
  const block = document.createElement("div"),
    bar = document.createElement("div"),
    pre = document.createElement("pre");
  block.className = "codeBlock";
  const lang = /^([a-zA-Z0-9_+#.-]{1,24})?\r?\n/.exec(raw);
  const code = lang ? raw.slice(lang[0].length) : raw;
  pre.textContent = code;
  pre.tabIndex = 0;
  bar.append(
    lang?.[1] || "Code",
    copyButton(() => code, "Copy code"),
  );
  block.append(bar, pre);
  return block;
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
      el.append(codeBlock(parts[i]));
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

export function chatView({
  getChats,
  current,
  openChat,
  blocked,
  personal,
  hasFile,
  extended,
}) {
  motionPreference();
  sidebar();
  const close = commands(hasFile, extended);
  const scroll = $("scroll"),
    latest = $("latest");
  const atEnd = () =>
    scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 72;
  function updateJump() {
    const hidden = !$("welcome").hidden || atEnd();
    if (latest.hidden !== hidden) latest.hidden = hidden;
  }
  latest.onclick = () => {
    scroll.scrollTop = scroll.scrollHeight;
    updateJump();
    $("input").focus({ preventScroll: true });
  };
  scroll.addEventListener("scroll", updateJump, { passive: true });
  const resize = new ResizeObserver(updateJump);
  resize.observe($("messages"));
  resize.observe(scroll);
  function render() {
    close();
    const c = current(),
      chats = getChats();
    document
      .querySelector("main")
      .classList.toggle("home", !c?.messages.length);
    $("welcome").hidden = !!c?.messages.length;
    const messages = document.createDocumentFragment();
    for (const m of c?.messages || []) addMessage(m, messages);
    $("messages").replaceChildren(messages);
    const history = document.createDocumentFragment();
    for (const item of chats) {
      const b = document.createElement("button");
      const span = document.createElement("span");
      span.textContent = item.title;
      b.append(icon("chat"), span);
      b.title = item.title;
      b.className = item === c ? "active" : "";
      if (item === c) b.setAttribute("aria-current", "true");
      b.onclick = () => openChat(item.id);
      history.append(b);
    }
    if (!chats.length) {
      const empty = document.createElement("p");
      empty.textContent = "No conversations yet";
      history.append(empty);
    }
    $("history").replaceChildren(history);
    scroll.scrollTop = scroll.scrollHeight;
    updateJump();
  }
  function addMessage(m, container = $("messages")) {
    const el = document.createElement("article");
    el.className = "message " + m.role + (m.error ? " error" : "");
    const h = document.createElement("div");
    h.className = "who";
    h.textContent = m.role === "user" ? "YOU" : "OPTIMUS";
    const c = document.createElement("div");
    c.className = "content";
    c.dir = "auto";
    if (m.label) h.textContent += " · " + m.label;
    formatContent(c, m.content, m.sources);
    el.append(h, c);
    if (m.sources?.length) {
      const box = document.createElement("details"),
        summary = document.createElement("summary");
      summary.textContent =
        m.sources.length +
        (m.sources.length === 1
          ? " source · checked "
          : " sources · checked ") +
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
    if (m.role === "assistant" && m.content && !m.pending) {
      el.append(
        copyButton(
          () =>
            m.content +
            (m.sources || [])
              .map((s, i) => "\n[" + (i + 1) + "] " + s.url)
              .join(""),
        ),
      );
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
        if (!blocked()) {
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

  function finish(display, turn, failed) {
    const placeholder = display.parentElement;
    const pinned = atEnd();
    if (failed) placeholder.previousElementSibling?.classList.add("error");
    placeholder.remove();
    const reply = addMessage(turn);
    const article = reply.parentElement;
    if (pinned) {
      const y =
        article.getBoundingClientRect().top -
        scroll.getBoundingClientRect().top;
      scroll.scrollTop += y - 16;
    }
    article.classList.add("fresh");
    updateJump();
  }
  return { render, addMessage, finish };
}
