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

function commands(hasFile) {
  const input = $("input"),
    list = $("commands"),
    toggle = $("shortcuts");
  const entries = [
    ["/brief", "Daily briefing", "sun"],
    ["/day", "Plan focus blocks", "time"],
    ["/task ", "Add a task", "tasks"],
    ["/tasks", "Show open tasks", "plan"],
    ["/focus 25", "Start a 25-minute timer", "focus"],
    ["/plan ", "Draft a plan with the model", "brain"],
    ["/recall ", "Find a preference", "search"],
    ["/memory", "Show saved preferences", "memory"],
  ];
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
// Interpret a small, predictable subset of Markdown. Text never becomes HTML.
function inline(el, content, sources) {
  for (const piece of content.split(/(\[\d+\]|\*\*[^*\n]+\*\*|`[^`\n]+`)/g)) {
    if (!piece) continue;
    if (/^\[\d+\]$/.test(piece)) {
      const src = sources[Number(piece.slice(1, -1)) - 1];
      if (src) {
        try {
          el.append(citation(src, piece));
          continue;
        } catch {}
      }
    }
    const bold =
      piece.startsWith("**") && piece.endsWith("**") && piece.length > 4;
    if (
      bold ||
      (piece.startsWith("`") && piece.endsWith("`") && piece.length > 2)
    ) {
      const span = document.createElement(bold ? "strong" : "code");
      span.textContent = bold ? piece.slice(2, -2) : piece.slice(1, -1);
      el.append(span);
    } else el.append(piece);
  }
}

function cells(line) {
  const text = line?.trim();
  if (
    !text?.includes("|") ||
    text.includes("\\|") ||
    /`[^`]*\|[^`]*`/.test(text)
  )
    return [];
  return text
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((value) => value.trim());
}

function answerTable(lines, start, el, sources) {
  const align = cells(lines[start + 1]);
  if (
    align.length < 2 ||
    align.length > 16 ||
    !align.every((value) => /^:?-{3,}:?$/.test(value))
  )
    return 0;
  const head = cells(lines[start]);
  if (head.length !== align.length || !head.every(Boolean)) return 0;
  const wrap = document.createElement("div"),
    table = document.createElement("table");
  wrap.className = "answerTable";
  wrap.tabIndex = 0;
  wrap.setAttribute("role", "region");
  wrap.setAttribute("aria-label", head.join(", ").slice(0, 120));
  function row(section, values, tag) {
    const tr = section.insertRow();
    values.forEach((value, i) => {
      const cell = document.createElement(tag);
      if (tag === "th") cell.scope = "col";
      if (align[i].endsWith(":"))
        cell.className = align[i].startsWith(":") ? "center" : "end";
      inline(cell, value, sources);
      tr.append(cell);
    });
  }
  row(table.createTHead(), head, "th");
  const body = table.createTBody();
  let end = start + 2;
  while (end < lines.length && end - start < 202) {
    const values = cells(lines[end]);
    if (values.length !== head.length) break;
    row(body, values, "td");
    end++;
  }
  if (end === start + 2) return 0;
  wrap.append(table);
  el.append(wrap);
  return end;
}

function prose(el, text, sources) {
  if (!text.includes("|") && !/^#{1,4} /m.test(text))
    return inline(el, text, sources);
  const lines = text.split(/\r?\n/);
  let from = 0;
  function flush(end) {
    if (end > from) inline(el, lines.slice(from, end).join("\n"), sources);
  }
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes("|") && lines[i + 1]?.includes("---")) {
      const fragment = document.createDocumentFragment();
      const end = answerTable(lines, i, fragment, sources);
      if (end) {
        flush(i);
        el.append(fragment);
        from = end;
        i = end - 1;
        continue;
      }
    }
    const heading = /^(#{1,4})\s+(.+)$/.exec(lines[i]);
    if (!heading) continue;
    flush(i);
    const title = document.createElement(heading[1].length > 2 ? "h4" : "h3");
    inline(title, heading[2], sources);
    el.append(title);
    from = i + 1;
  }
  flush(lines.length);
}

function formatContent(el, content, sources = [], answer = false) {
  const parts = content.split("```");
  for (let i = 0; i < parts.length; i++) {
    if (i % 2) el.append(codeBlock(parts[i]));
    else if (answer) prose(el, parts[i], sources);
    else inline(el, parts[i], sources);
  }
}

export function orderedChats(chats) {
  return [...chats.filter((c) => c.pinned), ...chats.filter((c) => !c.pinned)];
}

// Keep only the 30 conversations we can actually save. Skip private-only
// entries before truncation and avoid filtering every turn of older chats.
export function savedChats(chats, portable) {
  const saved = [];
  for (const chat of orderedChats(chats)) {
    const copy = portable(chat);
    if (copy.messages.length) saved.push(copy);
    if (saved.length === 30) break;
  }
  return saved;
}

function organize(
  current,
  getChats,
  blocked,
  persist,
  sensitive,
  renderHistory,
) {
  const pin = $("pinChat"),
    rename = $("renameChat"),
    field = $("chatName");
  const eligible = () =>
    !blocked() && current()?.messages.some((m) => !m.file && !m.private);
  const atLimit = () =>
    !current()?.pinned && getChats().filter((c) => c.pinned).length >= 5;
  $("options").addEventListener("click", () => {
    const available = eligible();
    rename.disabled = !available;
    pin.disabled = !available || atLimit();
    pin.querySelector("span").textContent = current()?.pinned
      ? "Unpin chat"
      : atLimit()
        ? "5 pinned · unpin one first"
        : "Pin chat";
  });
  function changed() {
    persist();
    renderHistory();
    $("options").focus();
  }
  pin.onclick = () => {
    if (!eligible() || atLimit()) return;
    const chat = current();
    chat.pinned = !chat.pinned;
    $("chatOptions").close();
    changed();
    if (chat.pinned) $("history").scrollTop = 0;
  };
  let editing;
  rename.onclick = () => {
    if (!eligible()) return;
    editing = current();
    field.value = editing.title;
    field.setCustomValidity("");
    $("chatOptions").close();
    $("renameDialog").showModal();
    field.select();
  };
  field.oninput = () => field.setCustomValidity("");
  $("renameForm").onsubmit = (e) => {
    e.preventDefault();
    if (!eligible() || editing !== current()) return;
    const title = field.value.trim().replace(/\s+/g, " ");
    if (!title || sensitive(title)) {
      field.setCustomValidity(
        "Choose a name without credentials or sensitive details.",
      );
      field.reportValidity();
      return;
    }
    editing.title = title;
    $("renameDialog").close();
    changed();
  };
  $("renameDialog").onclose = () => {
    editing = null;
    field.value = "";
  };
}

// A draft belongs to one open conversation and is never written to storage.
function chatDrafts(current, sensitive, hasFile, close) {
  const drafts = new WeakMap(),
    input = $("input");
  return (next) => {
    const previous = current();
    if (previous === next && next) return;
    if (previous && !hasFile() && input.value && !sensitive(input.value))
      drafts.set(previous, input.value);
    input.value = drafts.get(next) || "";
    drafts.delete(next);
    input.oninput();
    close();
  };
}

export function chatView({
  getChats,
  current,
  openChat,
  blocked,
  personal,
  hasFile,
  persist,
  sensitive,
}) {
  motionPreference();
  sidebar();
  const close = commands(hasFile);
  const switchDraft = chatDrafts(current, sensitive, hasFile, close);
  organize(current, getChats, blocked, persist, sensitive, renderHistory);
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
    const c = current();
    document
      .querySelector("main")
      .classList.toggle("home", !c?.messages.length);
    $("welcome").hidden = !!c?.messages.length;
    const messages = document.createDocumentFragment();
    for (const m of c?.messages || []) addMessage(m, messages);
    $("messages").replaceChildren(messages);
    renderHistory();
    scroll.scrollTop = scroll.scrollHeight;
    updateJump();
  }
  function renderHistory() {
    const c = current(),
      chats = orderedChats(getChats());
    const history = document.createDocumentFragment();
    for (const item of chats) {
      const b = document.createElement("button");
      const span = document.createElement("span");
      span.textContent = item.title;
      b.append(icon(item.pinned ? "pin" : "chat"), span);
      b.title = item.title;
      b.className = item === c ? "active" : "";
      if (item.pinned) {
        b.classList.add("pinned");
        b.setAttribute("aria-label", "Pinned · " + item.title);
      }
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
    formatContent(c, m.content, m.sources, m.role === "assistant");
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
  return { render, renderHistory, addMessage, finish, switchDraft };
}
