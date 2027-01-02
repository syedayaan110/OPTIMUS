import { Routines, empty, parseRoutine } from "./routines.js";
import { icon } from "./icons.js";
import { guide } from "./guide.js";
const $ = (id) => document.getElementById(id);
const node = (tag, content = "", cls = "") => {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = content;
  return e;
};
const stamp = (value) =>
  new Date(value).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
const label = {
  goal: "Goal check-in",
  research: "Research watch",
  reminder: "Reminder",
};
const cadence = {
  once: "Once",
  daily: "Every day",
  weekdays: "Weekdays",
  delay: "In a few minutes",
};
const k = "optimus.routines.v1";

export function companion(opts) {
  const { localPC, sensitive, personal, status } = opts;
  const screen = guide(opts);
  const modal = $("automation"),
    body = $("routineBody"),
    alertBox = $("routineStatus");
  let data = empty(),
    panel = "",
    fetching = false,
    previous = null,
    seq = 0;
  const publicSearch = async (q, signal) => {
    const r = await fetch("/api/research", {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: q }),
      signal,
    });
    if (!r.ok) throw Error();
    return r.json();
  };
  const worker = localPC
    ? null
    : new Routines({
        load: () => JSON.parse(localStorage.getItem(k) || "null") || empty(),
        save: (d) => localStorage.setItem(k, JSON.stringify(d)),
        search: publicSearch,
      });
  async function pc(path, params) {
    const r = await fetch("/api/" + path, {
      method: "POST",
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        "X-Optimus-Local": "interactive",
      },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(5000),
    });
    const value = await r.json();
    if (!r.ok) throw Error(value.error || "Local launcher unavailable.");
    return value;
  }
  function notify(msg) {
    if (modal.open) alertBox.textContent = msg;
    else status(msg);
  }
  const button = (text, fn, cls = "") => {
    const b = node("button", text, cls);
    b.type = "button";
    b.onclick = async () => {
      b.disabled = true;
      try {
        await fn();
      } catch (e) {
        notify(e.message);
      } finally {
        b.disabled = false;
      }
    };
    return b;
  };
  function update(next) {
    // Only compare full reports if a visible list needs refreshing.
    const watching = modal.open && ["inbox", "list"].includes(panel);
    const before = watching && JSON.stringify(data);
    data = next;
    const unread = data.inbox.filter((x) => !x.read).length,
      latest = data.inbox[0];
    $("unread").hidden = !unread;
    $("unread").textContent = String(unread);
    const agenda = summary();
    if ($("agenda").textContent !== agenda) $("agenda").textContent = agenda;
    $("agenda").hidden = !agenda;
    if (latest && !latest.read && previous !== null && previous !== latest.id) {
      const message = latest.outcome + " · " + latest.title;
      if (!modal.open) status(message);
      if (!document.hidden) personal.speak(message);
      if (
        document.hidden &&
        "Notification" in window &&
        Notification.permission === "granted" &&
        localStorage.getItem("optimus.notice") === "yes"
      ) {
        try {
          const n = new Notification("OPTIMUS", {
            body: "A new result is in your inbox.",
            tag: "optimus",
          });
          n.onclick = () => {
            window.focus();
            view("inbox");
          };
        } catch {}
      }
    }
    previous = latest?.id || "";
    if (watching && before !== JSON.stringify(data)) view(panel);
  }
  function summary() {
    const unread = data.inbox.filter((i) => !i.read).length;
    const next = data.jobs
      .filter((j) => j.next && !j.paused)
      .sort((a, b) => a.next - b.next)[0];
    if (unread)
      return (
        unread +
        " unread " +
        (unread === 1 ? "update" : "updates") +
        " · Open inbox"
      );
    if (next)
      return "Up next · " + next.text.slice(0, 45) + " · " + stamp(next.next);
    return "";
  }
  async function command(op = "list", props = {}) {
    const ticket = ++seq;
    const next = localPC
      ? await pc("routines", { op, ...props })
      : worker.command({ op, ...props });
    if (ticket === seq) update(next);
    if (op === "run") setTimeout(refresh, 350);
  }
  async function refresh() {
    if (fetching) return;
    fetching = true;
    try {
      if (worker) {
        const tick = async () => {
          await worker.tick();
          update(worker.snapshot());
        };
        if (navigator.locks)
          await navigator.locks.request(
            "optimus-schedule",
            { ifAvailable: true },
            (l) => (l ? tick() : update(worker.snapshot())),
          );
        else await tick();
      } else await command();
    } catch {
      if (modal.open)
        notify(
          localPC
            ? "Start the local launcher to manage routines."
            : "Unable to access browser storage.",
        );
    } finally {
      fetching = false;
    }
  }
  const manage = async (op, id) => {
    if (
      op === "remove" &&
      !confirm("Delete this routine, notes and its inbox results?")
    )
      return;
    await command(op, { id });
  };
  function view(name, job) {
    panel = name;
    document.body.classList.remove("mobile-open");
    body.replaceChildren();
    alertBox.textContent = "";
    $("routineTabs").hidden = !["list", "inbox"].includes(name);
    $("routineTitle").textContent = {
      inbox: "Inbox",
      list: "Routines",
      form: job?.id ? "Edit routine" : "New routine",
      notes: "Track progress",
      result: "Activity report",
    }[name];
    $("routineScope").textContent = localPC
      ? "PC launcher · works while the local server is running."
      : "Browser · keep this tab open. Missed runs catch up when you return.";
    $("routineList").classList.toggle("chosen", name === "list");
    $("routineInbox").classList.toggle("chosen", name === "inbox");
    if (!modal.open) modal.showModal();
    if (name === "form") return form(job);
    if (name === "notes") return notes(job);
    if (name === "result") return report(job);
    if (name === "inbox") {
      if (!data.inbox.length)
        body.append(
          node(
            "p",
            "Your reminders, research results and check-ins will appear here.",
            "emptyBox",
          ),
        );
      for (const entry of data.inbox) {
        const row = button(
          "",
          async () => {
            await command("read", { id: entry.id });
            view("result", entry);
          },
          "activity",
        );
        row.append(
          icon(
            entry.failed ? "search" : entry.links.length ? "globe" : "tasks",
          ),
        );
        const desc = node("span");
        desc.append(
          node("b", entry.title),
          node("small", entry.outcome + " · " + stamp(entry.at)),
        );
        row.append(desc, icon("more"));
        if (!entry.read) row.classList.add("fresh");
        body.append(row);
      }
    } else {
      if (!data.jobs.length) {
        const start = node("div", "", "routineStart");
        start.append(node("p", "What should I keep up with?"));
        for (const [kind, title, description, glyph] of [
          [
            "research",
            "Track a public topic",
            "Check sources and flag changes.",
            "globe",
          ],
          [
            "goal",
            "Follow up on a goal",
            "Keep progress notes between sessions.",
            "tasks",
          ],
          ["reminder", "Remind me", "Choose a time or a countdown.", "time"],
        ]) {
          const b = button("", () => view("form", { kind }), "activity"),
            desc = node("span");
          desc.append(node("b", title), node("small", description));
          b.append(icon(glyph), desc, icon("arrow"));
          start.append(b);
        }
        body.append(start);
      }
      for (const j of data.jobs) {
        const box = node("div", "", "job"),
          controls = node("div", "", "jobControls");
        const when =
          j.cadence === "delay"
            ? j.minutes + " min"
            : cadence[j.cadence] + " · " + j.clock;
        box.append(
          node("small", label[j.kind] + "   /   " + when),
          node("h3", j.text),
          node(
            "p",
            j.running
              ? "Checking now…"
              : j.paused
                ? "Paused"
                : j.next
                  ? "Next · " + stamp(j.next)
                  : "Finished",
          ),
          node("small", j.last ? j.outcome + " · " + stamp(j.last) : j.outcome),
        );
        if (j.kind === "goal")
          controls.append(button("Progress", () => view("notes", j)));
        if (!j.running && !j.paused)
          controls.append(button("Run now", () => manage("run", j.id)));
        if (j.next || j.running || j.paused)
          controls.append(
            button(
              j.paused ? "Resume" : j.running ? "Stop & pause" : "Pause",
              () => manage(j.paused ? "resume" : "pause", j.id),
            ),
          );
        controls.append(
          button("Edit", () => view("form", j)),
          button("Delete", () => manage("remove", j.id), "danger"),
        );
        box.append(controls);
        body.append(box);
      }
    }
    if ("Notification" in window && Notification.permission !== "denied") {
      const enabled =
        localStorage.getItem("optimus.notice") === "yes" &&
        Notification.permission === "granted";
      body.append(
        button(
          enabled ? "Turn off notifications" : "Enable browser notifications",
          async () => {
            if (
              !enabled &&
              (await Notification.requestPermission()) !== "granted"
            )
              return notify(
                "Notifications are off. Use the inbox to check results.",
              );
            localStorage.setItem("optimus.notice", enabled ? "no" : "yes");
            view(name);
          },
          "subtle",
        ),
      );
    }
  }
  function form(job = {}) {
    const el = node("form"),
      select = (options, value, title) => {
        const s = node("select");
        s.setAttribute("aria-label", title);
        for (const [id, t] of Object.entries(options)) s.add(new Option(t, id));
        s.value = value;
        return s;
      };
    const kind = select(label, job.kind || "reminder", "Type"),
      frequency = select(cadence, job.cadence || "daily", "Repeat");
    const text = node("input");
    text.id = "jobText";
    text.maxLength = 220;
    text.required = true;
    text.value = job.text || "";
    text.setAttribute("aria-label", "Description");
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const clock = node("input");
    clock.type = "time";
    clock.value = job.clock || "09:00";
    clock.setAttribute("aria-label", "Local time");
    const minutes = node("input");
    minutes.type = "number";
    minutes.value = job.minutes || 15;
    minutes.min = 1;
    minutes.max = 10080;
    minutes.setAttribute("aria-label", "Minutes");
    const info = node("p"),
      title = node("label"),
      timeLabel = node("label");
    const approve = node("label", "", "routineConsent"),
      check = node("input");
    check.type = "checkbox";
    check.id = "approveSearch";
    approve.append(
      check,
      "Allow this exact public query to run on schedule using built-in web sources. No model or API keys will be used.",
    );
    const updateForm = () => {
      const research = kind.value === "research",
        delay = frequency.value === "delay";
      title.textContent = research
        ? "Public search query"
        : kind.value === "goal"
          ? "What goal should I check in on?"
          : "Remind me to…";
      text.placeholder = research
        ? "Latest Python version"
        : kind.value === "goal"
          ? "Finish the internship portfolio"
          : "Revise integration";
      check.checked = false;
      check.required = research;
      approve.hidden = !research;
      clock.hidden = delay;
      minutes.hidden = !delay;
      clock.disabled = delay;
      minutes.disabled = !delay;
      clock.required = !delay;
      minutes.required = delay;
      timeLabel.textContent = delay
        ? "Minutes from now"
        : "Local time · " + zone;
      info.textContent =
        (frequency.value === "once" ? "Runs at the next occurrence. " : "") +
        "Stored unencrypted " +
        (localPC ? "in your PC account." : "in this browser.") +
        " Leave out private information.";
    };
    kind.onchange = frequency.onchange = updateForm;
    text.oninput = () => {
      check.checked = false;
    };
    updateForm();
    const submit = node(
      "button",
      job.id ? "Save changes" : "Schedule",
      "primary",
    );
    el.append(
      node("label", "Type"),
      kind,
      title,
      text,
      node("label", "Repeat"),
      frequency,
      timeLabel,
      clock,
      minutes,
      info,
      approve,
    );
    const controls = node("div", "", "jobControls");
    controls.append(
      button("Back", () => view("list")),
      submit,
    );
    el.append(controls);
    body.append(el);
    el.onsubmit = async (e) => {
      e.preventDefault();
      if (sensitive(text.value)) return notify("Remove sensitive details.");
      const spec = {
        text: text.value,
        kind: kind.value,
        cadence: frequency.value,
        clock: clock.value,
        minutes: Number(minutes.value),
      };
      submit.disabled = true;
      try {
        await command(job.id ? "edit" : "create", { id: job.id, spec });
        view("list");
      } catch (err) {
        notify(err.message);
      } finally {
        submit.disabled = false;
      }
    };
    text.focus();
  }
  function notes(j) {
    const note = node("textarea");
    note.maxLength = 250;
    note.placeholder = "What did you finish? What comes next?";
    const save = button(
      "Save update",
      async () => {
        if (sensitive(note.value)) return notify("Remove sensitive details.");
        await command("note", { id: j.id, note: note.value });
        view(
          "notes",
          data.jobs.find((t) => t.id === j.id),
        );
      },
      "primary",
    );
    const row = node("div", "", "jobControls");
    row.append(
      button("Back", () => view("list")),
      button("Continue in chat", () => {
        if (!opts.canDraft())
          return notify(
            "Finish the current request or clear your draft and attachment first.",
          );
        if (note.value.trim()) return notify("Save this progress note first.");
        const context = j.notes
          .slice(0, 4)
          .map((n) => stamp(n.at) + " — " + n.text)
          .join("\n");
        modal.close();
        opts.draft(
          "Help me decide the next concrete step for this goal. Check the progress I recorded and give me a realistic short plan.\nGoal: " +
            j.text +
            (context
              ? "\nMost recent progress, newest first:\n" + context
              : ""),
        );
      }),
      save,
    );
    body.append(node("h3", j.text), note, row);
    for (const n of j.notes) {
      const item = node("div", "", "job");
      item.append(node("small", stamp(n.at)), node("p", n.text));
      body.append(item);
    }
  }
  function report(entry) {
    const j = data.jobs.find((t) => t.id === entry.job);
    body.append(
      node("small", entry.outcome + " · " + stamp(entry.at)),
      node("h3", entry.title),
      node("p", entry.body, "report"),
    );
    entry.links.forEach((l, i) => {
      if (!/^https:\/\//i.test(l.url)) return;
      const a = node("a", "[" + (i + 1) + "] " + l.title);
      a.href = l.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      body.append(a, node("br"));
    });
    const row = node("div", "", "jobControls");
    row.append(button("Inbox", () => view("inbox")));
    if (j?.kind === "goal")
      row.append(button("Add progress", () => view("notes", j)));
    if (j?.kind === "reminder")
      row.append(
        button("Snooze 10 min", async () => {
          await manage("snooze", j.id);
          view("list");
        }),
      );
    row.append(
      button("Save report", () => {
        const link = node("a");
        link.href = URL.createObjectURL(
          new Blob(
            [
              [
                entry.title,
                stamp(entry.at),
                entry.body,
                ...entry.links.map((x) => x.title + " · " + x.url),
              ].join("\n\n"),
            ],
            { type: "text/plain" },
          ),
        );
        link.download = "OPTIMUS-report.txt";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      }),
      button("Dismiss", async () => {
        await command("dismiss", { id: entry.id });
        view("inbox");
      }),
    );
    body.append(row);
  }
  $("routineBtn").onclick = $("routineList").onclick = () => {
    view("list");
    refresh();
  };
  $("inboxBtn").onclick = $("routineInbox").onclick = () => {
    view("inbox");
    refresh();
  };
  $("agenda").onclick = () =>
    view(data.inbox.some((x) => !x.read) ? "inbox" : "list");
  $("routineAdd").onclick = () => view("form");
  $("screenBtn").onclick = $("screenQuick").onclick = () => screen.open();
  const handle = async (input) => {
    const request = parseRoutine(input);
    if (request) {
      view("form", request);
      return true;
    }
    if (/^(open |show (my )?)?(inbox|routines)$/i.test(input)) {
      view(/inbox/i.test(input) ? "inbox" : "list");
      return true;
    }
    if (
      /^(guide my screen|screen guide|help with my screen|show me where to click)(\s|$)/i.test(
        input,
      )
    ) {
      screen.open(input);
      return true;
    }
    const app = input
      .match(/^(?:open|launch) (?:windows )?(calculator|notepad)[.!]?$/i)?.[1]
      ?.toLowerCase();
    if (app) {
      if (!localPC) notify("Open the Windows launcher for desktop actions.");
      else if (confirm("Launch Windows " + app + " now?")) {
        try {
          notify((await pc("launch", { app })).message);
        } catch (err) {
          notify(err.message);
        }
      }
      return true;
    }
    return false;
  };
  refresh();
  setInterval(refresh, 12000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh();
  });
  return { handle, summary };
}
