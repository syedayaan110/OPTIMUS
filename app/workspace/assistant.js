import { secret, injection } from "./intelligence.js";
import { icon } from "./icons.js";

export function intent(raw) {
  const q = raw.trim().replace(/^(?:hey )?optimus[, ]+|^please /i, "");
  if (
    /^(?:\/?brief(?:ing)?|daily briefing|brief me|(?:give me |show )?(?:my |today.s )?(?:daily |morning )?briefing|what(?:'s| is) on my agenda today)[.?!]?$/i.test(
      q,
    )
  )
    return { kind: "brief" };
  if (
    /^(?:\/?tasks|(?:show|list|read)(?: me)? my (?:open )?tasks|what are my tasks)[.?!]?$/i.test(
      q,
    )
  )
    return { kind: "tasks" };
  if (/^(?:\/memory|what do you remember(?: about me)?)[.?!]?$/i.test(q))
    return { kind: "memory" };
  if (
    /^(?:what(?:'s| is) (?:the )?(?:time|date)(?: today| now)?|what time is it|time|date)[?.!]?$/i.test(
      q,
    )
  )
    return { kind: "time" };
  if (
    /^(?:hi|hello|hey|salaam|namaste|good (?:morning|evening|afternoon))(?: optimus)?[.!]?$/i.test(
      q,
    )
  )
    return { kind: "hello" };
  if (/^(?:help|\/help|what can you do)[?.!]?$/i.test(q))
    return { kind: "help" };
  const timer = q.match(
    /^(?:\/focus|(?:start|set)(?: a)?(?: timer for)?)\s+(\d{1,3})(?:\s*[- ]?min(?:ute)?s?)?(?: focus)?(?: timer)?[.!]?$/i,
  );
  if (timer && /focus|timer/i.test(q))
    return { kind: "focus", minutes: Number(timer[1]) };
  if (
    /^(?:mere (?:tasks|kaam)(?: dikhao)?|मेरे काम(?: दिखाओ)?|میرے کام(?: دکھاؤ)?)[.?!۔؟]?$/iu.test(
      q,
    )
  )
    return { kind: "tasks" };
  if (/^(?:aaj ka plan|आज का प्लान|آج کا منصوبہ)[.?!۔؟]?$/iu.test(q))
    return { kind: "brief" };
  if (/^(?:kya yaad hai|क्या याद है|کیا یاد ہے)[.?!۔؟]?$/iu.test(q))
    return { kind: "memory" };
  const task = q.match(
    /^(?:\/task|kaam jodo|काम जोड़ो|کام شامل کرو|add (?:a )?task|create (?:a )?task|add to my (?:tasks|to-do list))[:\s]+(.+)$/i,
  );
  if (task) return { kind: "task", text: task[1].trim() };
  const memory = q.match(
    /^(?:\/remember|yaad rakho|याद रखो|یاد رکھو|remember(?: that)?)[:\s]+(.+)$/i,
  );
  if (memory) return { kind: "remember", text: memory[1].trim() };
  return null;
}
export function planTasks(text) {
  try {
    const data = JSON.parse(
      text
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, ""),
    );
    if (
      !Array.isArray(data.tasks) ||
      data.tasks.length < 2 ||
      data.tasks.length > 8 ||
      data.tasks.some(
        (t) =>
          typeof t !== "string" ||
          !t.trim() ||
          t.length > 160 ||
          secret.test(t) ||
          injection.test(t) ||
          /https?:\/\//i.test(t),
      )
    )
      return [];
    return [...new Set(data.tasks.map((t) => t.trim()))];
  } catch {
    return [];
  }
}
const $ = (id) => document.getElementById(id);
function element(tag, text, cls) {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}
function button(text, fn, cls) {
  const b = element("button", text, cls);
  b.type = "button";
  b.onclick = fn;
  return b;
}
const timeString = (dt) =>
  dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
function countdown(n) {
  return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
}
export function workspace({ status, getChats, openChat, blocked, sensitive }) {
  const path = "optimus.workspace.v3";
  let state = {
    name: "",
    tasks: [],
    memory: [],
    end: 0,
    share: false,
    lang: "en-IN",
  };
  try {
    const data = JSON.parse(localStorage.getItem(path));
    if (data && Array.isArray(data.tasks) && Array.isArray(data.memory))
      state = {
        ...state,
        name: typeof data.name === "string" ? data.name.slice(0, 60) : "",
        lang: typeof data.lang === "string" ? data.lang : state.lang,
        end: Number.isFinite(data.end) ? data.end : 0,
        share: data.share === true,
        tasks: data.tasks
          .filter((t) => typeof t?.text === "string")
          .slice(-200),
        memory: data.memory
          .filter((t) => typeof t?.text === "string" && t.text.length <= 180)
          .slice(-200),
      };
  } catch {}
  const dialog = $("toolbox"),
    body = $("toolsBody");
  let panel = "",
    speechOn = false,
    recognition,
    dictationAllowed = false;
  let lastGreeting;
  function draw() {
    const d = new Date(),
      h = d.getHours(),
      salute =
        h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    $("clock").textContent =
      d.toLocaleDateString([], {
        weekday: "short",
        month: "short",
        day: "numeric",
      }) +
      "  ·  " +
      timeString(d);
    const greeting = salute + ", " + state.name;
    if (greeting !== lastGreeting) {
      const first = state.name ? salute + ", " : "Good ";
      const highlight = state.name || salute.slice(5);
      $("greeting").replaceChildren(first, element("span", highlight + "."));
      lastGreeting = greeting;
    }
    $("profileName").textContent = state.name || "Guest";
    $("avatar").textContent = Array.from(state.name || "G")[0].toUpperCase();
    const n = state.tasks.filter((t) => !t.done).length;
    $("count").hidden = !n;
    $("count").textContent = n;
  }
  function save() {
    draw();
    try {
      localStorage.setItem(path, JSON.stringify(state));
      return true;
    } catch {
      status("Storage is unavailable. These changes last only in this tab.");
      return false;
    }
  }
  let focusTick;
  function timer() {
    clearTimeout(focusTick);
    const left = Math.max(0, Math.ceil((state.end - Date.now()) / 1000));
    $("timeLeft").hidden = !left;
    $("timeLeft").textContent = countdown(left);
    if ($("timerDisplay")) $("timerDisplay").textContent = countdown(left);
    // Only wake once a second while a focus timer is active.
    if (left)
      focusTick = setTimeout(
        timer,
        Math.min(1000, Math.max(1, state.end - Date.now())),
      );
    if (state.end && !left) {
      state.end = 0;
      save();
      status("Focus session complete. Time for a break.");
      speak("Focus session complete. Time for a break.");
      if (panel === "focus" && dialog.open) show("focus");
    }
  }
  function start(minutes) {
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180)
      return "Choose 1 to 180 minutes.";
    if (state.end > Date.now() && !confirm("Replace your current focus timer?"))
      return "Kept the existing timer.";
    state.end = Date.now() + minutes * 60000;
    save();
    timer();
    return (
      "Focus timer set for " +
      minutes +
      " minutes. Ends at " +
      timeString(new Date(state.end)) +
      ". Keep this tab open for the alert."
    );
  }
  function add(area, text) {
    if (!text || sensitive(text) || text.length > 180 || injection.test(text))
      return "Use a short, non-sensitive item (up to 180 characters).";
    if (state[area].length >= 200) return "Remove some older entries first.";
    if (state[area].some((t) => t.text === text && !t.done))
      return "Already on your list.";
    state[area].push({ text, done: false });
    if (!save()) return "Added for this tab only. Storage unavailable.";
    return area === "tasks"
      ? "Added to Tasks."
      : "Saved in Memory on this device.";
  }
  function show(which, plan = []) {
    panel = which;
    body.replaceChildren();
    document.body.classList.remove("mobile-open");
    $("panelTitle").textContent = {
      tasks: "Tasks",
      memory: "Memory",
      focus: "Focus timer",
      find: "Search chats",
      profile: "Your profile",
      plan: "Review your plan",
    }[which];
    const note = (text) => body.append(element("p", text));
    const row = element("form", null, "row"),
      field = element("input");
    field.type = "text";
    field.maxLength = 180;
    field.autocomplete = "off";
    field.setAttribute("aria-label", $("panelTitle").textContent);
    row.append(field);
    const submit = element("button", "Add", "primary");
    if (which === "find") {
      field.placeholder = "Find a conversation…";
      body.append(row);
      const items = element("div", null, "stack");
      body.append(items);
      // Build the index once when the panel opens. Exclude files and private commands.
      const index = getChats().map((chat) => ({
        chat,
        terms: [
          chat.title,
          ...chat.messages
            .filter((m) => !m.private && !m.file)
            .map((m) => m.content),
        ]
          .join(" ")
          .toLowerCase(),
      }));
      field.oninput = () => {
        items.replaceChildren();
        const query = field.value.toLowerCase();
        for (const { chat, terms } of index) {
          if (!terms.includes(query)) continue;
          items.append(
            button(
              chat.title,
              () => {
                dialog.close();
                openChat(chat.id);
              },
              "clip",
            ),
          );
        }
        if (!items.childElementCount)
          items.append(element("p", "No matching chats."));
      };
      row.onsubmit = (e) => {
        e.preventDefault();
        items.querySelector("button")?.click();
      };
      field.oninput();
    } else if (which === "profile") {
      note(
        "Your display name stays on this device. Leave it blank for a neutral greeting.",
      );
      field.maxLength = 26;
      field.placeholder = "First name";
      field.value = state.name;
      submit.textContent = "Save";
      row.append(submit);
      body.append(row);
      row.onsubmit = (e) => {
        e.preventDefault();
        if (sensitive(field.value)) {
          alert("Enter a first name only.");
          return;
        }
        state.name = field.value.trim();
        save();
        dialog.close();
      };
    } else if (which === "focus") {
      if (state.end > Date.now()) {
        const clock = element("div", "", "timer");
        clock.id = "timerDisplay";
        body.append(clock);
        body.append(
          button("End session", () => {
            state.end = 0;
            save();
            timer();
            show("focus");
          }),
        );
        timer();
      } else {
        field.type = "number";
        field.min = 1;
        field.max = 180;
        field.required = true;
        field.value = 25;
        field.setAttribute("aria-label", "Minutes");
        submit.textContent = "Start timer";
        row.append("min", submit);
        body.append(row);
        row.onsubmit = (e) => {
          e.preventDefault();
          status(start(Number(field.value)));
          show("focus");
        };
      }
      note("Keep this tab open. Suspended tabs may show the alert late.");
    } else if (which === "plan") {
      note(
        "Edit or deselect steps before adding them to your local task list.",
      );
      const rows = plan.map((text) => {
        const r = element("div", null, "item"),
          check = element("input"),
          entry = element("input");
        check.type = "checkbox";
        check.checked = true;
        check.setAttribute("aria-label", "Include step");
        entry.value = text;
        entry.maxLength = 180;
        entry.setAttribute("aria-label", "Edit step");
        r.append(check, entry);
        body.append(r);
        return { check, entry };
      });
      body.append(
        button(
          "Add selected tasks",
          () => {
            let n = 0;
            for (const { check, entry } of rows)
              if (
                check.checked &&
                add("tasks", entry.value.trim()) === "Added to Tasks."
              )
                n++;
            status(
              n + " tasks added. Duplicates and invalid entries are skipped.",
            );
            show("tasks");
          },
          "primary",
        ),
      );
    } else {
      const mem = which === "memory";
      note(
        mem
          ? "Save preferences like “Use short examples”. Stored unencrypted in this browser. Keep secrets out."
          : "Stored in this browser. You can also say “Add task: revise maths”.",
      );
      if (mem) {
        const label = element("label", null, "item"),
          check = element("input");
        check.type = "checkbox";
        check.checked = state.share;
        check.onchange = () => {
          state.share = check.checked;
          save();
        };
        label.append(
          check,
          "Include up to 6 recent preferences in ordinary chats, including cloud requests.",
        );
        body.append(label);
      }
      field.required = true;
      field.placeholder = mem ? "Save a preference…" : "New task…";
      row.append(submit);
      body.append(row);
      const feedback = element("small");
      body.append(feedback);
      row.onsubmit = (e) => {
        e.preventDefault();
        const msg = add(which, field.value.trim());
        if (/^(Added to|Saved in)/.test(msg)) show(which);
        else feedback.textContent = msg;
      };
      for (const [i, item] of state[which].entries()) {
        const r = element("div", null, "item");
        if (!mem) {
          const check = element("input");
          check.type = "checkbox";
          check.checked = item.done;
          check.setAttribute("aria-label", item.text);
          check.onchange = () => {
            item.done = check.checked;
            save();
          };
          r.append(check);
        }
        const del = button("", () => {
          if (confirm("Remove this item?")) {
            state[which].splice(i, 1);
            save();
            show(which);
          }
        });
        del.append(icon("bin"));
        del.setAttribute("aria-label", "Remove " + item.text);
        r.append(element("span", item.text), del);
        body.append(r);
      }
    }
    if (!dialog.open) dialog.showModal();
    if (field.isConnected) field.focus();
  }
  for (const id of ["tasks", "memory", "find", "profile", "focus"])
    $(id).onclick = () => show(id);
  function run(action) {
    const today = new Date(),
      date =
        today.toLocaleDateString([], { dateStyle: "full" }) +
        " · " +
        timeString(today);
    const list = state.tasks.filter((t) => !t.done).map((t) => "• " + t.text);
    switch (action.kind) {
      case "brief":
        return (
          date +
          "\n\n" +
          (list.length
            ? list.length +
              " open " +
              (list.length === 1 ? "task" : "tasks") +
              "\n" +
              list.join("\n")
            : "You have no open tasks. Use “Add task: …” to set your next priority.") +
          "\n\n" +
          (state.end > Date.now()
            ? "Focus session ends at " + timeString(new Date(state.end)) + "."
            : "No active focus timer.") +
          "\nThis briefing uses only this browser’s tasks and clock."
        );
      case "tasks":
        return list.join("\n") || "No open tasks.";
      case "memory":
        return (
          state.memory.map((t) => "• " + t.text).join("\n") ||
          "No saved preferences."
        );
      case "time":
        return date;
      case "task":
        return add("tasks", action.text);
      case "focus":
        return start(action.minutes);
      case "remember":
        return confirm(
          "Save this preference in browser memory?\n" + action.text,
        )
          ? add("memory", action.text)
          : "Nothing saved.";
      case "hello":
        return (
          "At your service" +
          (state.name ? ", " + state.name : "") +
          ". Ask for a briefing, start a focus timer or tell me what you’re working on."
        );
      default:
        return "Try “Brief me”, “Add task: call the team”, “Start a 25 minute timer” or “Remember that I prefer concise answers”. Use /plan followed by a goal to draft a checklist with a model. Web search can find public sources without a chat key. Try “Remind me in 20 minutes to study” or “Track AI news daily at 9 AM”. The Windows launcher can also open Calculator or Notepad after confirmation.";
    }
  }
  const speech = window.speechSynthesis;
  function speak(content) {
    if (!speechOn || !speech) return;
    speech.cancel();
    const u = new SpeechSynthesisUtterance(content.slice(0, 2500));
    u.lang = state.lang;
    speech.speak(u);
  }
  $("audio").onclick = () => {
    if (!speech)
      return status("Speech playback is unavailable in this browser.");
    if (
      !speechOn &&
      !confirm(
        "Read new answers aloud? Browser speech services may send answer text online.",
      )
    )
      return;
    speechOn = !speechOn;
    speech.cancel();
    $("audio").replaceChildren(icon(speechOn ? "sound" : "mute"));
    $("audio").setAttribute("aria-pressed", String(speechOn));
    status(speechOn ? "Read aloud is on." : "Read aloud is off.");
  };
  $("mic").onclick = () => {
    if (recognition) {
      recognition.stop();
      return;
    }
    if (blocked()) return;
    const Recognizer =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognizer)
      return status("Dictation is unavailable. Try your keyboard microphone.");
    if (
      !dictationAllowed &&
      !confirm(
        "Start dictation? Your browser may send microphone audio to an online speech service. Review the text before sending.",
      )
    )
      return;
    dictationAllowed = true;
    const r = new Recognizer();
    recognition = r;
    r.lang = state.lang;
    r.continuous = false;
    r.interimResults = false;
    r.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      if (sensitive(transcript))
        return status("Private information omitted. Try again.");
      $("input").value = ($("input").value + " " + transcript)
        .trim()
        .slice(0, 12000);
      $("input").dispatchEvent(new Event("input"));
      status("Review your message before sending.");
      $("input").focus();
    };
    r.onerror = () =>
      status(
        "Dictation failed. Check microphone permission and browser support.",
      );
    r.onend = () => {
      recognition = null;
      $("mic").classList.remove("live");
      if ($("status").textContent === "Listening…") status("Dictation ended.");
    };
    try {
      speech?.cancel();
      r.start();
      $("mic").classList.add("live");
      status("Listening…");
    } catch {
      r.onend();
      status("Could not start dictation.");
    }
  };
  let clockTick;
  timer();
  function refreshClock() {
    clearTimeout(clockTick);
    if (document.hidden) return;
    draw();
    clockTick = setTimeout(refreshClock, 60000 - (Date.now() % 60000));
  }
  refreshClock();
  document.addEventListener("visibilitychange", refreshClock);
  return {
    run,
    show,
    speak,
    stop: () => {
      speech?.cancel();
      recognition?.abort();
    },
    get language() {
      return state.lang;
    },
    setLanguage(v) {
      state.lang = v;
      return save();
    },
    preferences: () =>
      state.share
        ? state.memory
            .slice(-6)
            .map((t) => t.text)
            .filter((t) => !sensitive(t) && !injection.test(t))
        : [],
  };
}
