// The exact same bounded state machine runs in the browser or the local launcher.
// Stored data never contains provider credentials, executable code or a user supplied URL.
import { secret, injection } from "./intelligence.js";

const MIN = 60000;
export const empty = () => ({ jobs: [], inbox: [] });
export function nextTime(after, clock, frequency, first = false) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock))
    throw Error("Choose a valid time.");
  const [h, m] = clock.split(":").map(Number);
  const d = new Date(after);
  d.setHours(h, m, 0, 0);
  if (d.getTime() <= after) d.setDate(d.getDate() + 1);
  if (frequency === "weekdays")
    while ([6, 0].includes(d.getDay())) d.setDate(d.getDate() + 1);
  if (frequency === "once" && !first) return null;
  return +d;
}
export function parseRoutine(q) {
  const input = q
    .trim()
    .replace(/^(?:hey )?optimus[, ]+/i, "")
    .replace(/[.!]$/, "");
  const relative = input.match(
    /^remind me in (\d{1,4}) (minutes?|mins?|hours?) to (.+)$/i,
  );
  if (relative)
    return {
      kind: "reminder",
      text: relative[3],
      cadence: "delay",
      minutes: Number(relative[1]) * (/^h/i.test(relative[2]) ? 60 : 1),
    };
  const match = input.match(
    /^(remind me to|remind me|track|monitor|research|check|watch|follow up on) (.+?) (?:(daily|every day|on weekdays|every weekday|weekdays) )?at (\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?: (daily|every day|on weekdays|every weekday|weekdays))?$/i,
  );
  if (!match) return null;
  const [, verb, text, before, hh, mm = "00", suffix, after] = match;
  let hour = Number(hh);
  if (+mm > 59 || (suffix ? hour < 1 || hour > 12 : hour > 23)) return null;
  if (suffix) hour = (hour % 12) + (/pm/i.test(suffix) ? 12 : 0);
  const repeat = before || after;
  return {
    kind: /^remind/i.test(verb)
      ? "reminder"
      : /^follow/i.test(verb)
        ? "goal"
        : "research",
    text,
    cadence: !repeat ? "once" : /weekday/i.test(repeat) ? "weekdays" : "daily",
    clock: String(hour).padStart(2, "0") + ":" + mm,
  };
}
export function validate(spec, now) {
  const { kind, text, cadence, clock, minutes } = spec || {};
  if (
    !["reminder", "research", "goal"].includes(kind) ||
    typeof text !== "string" ||
    text.trim().length < 2 ||
    text.length > 220 ||
    secret.test(text) ||
    injection.test(text) ||
    /https?:\/\/|[\x00-\x1f]/i.test(text)
  )
    throw Error(
      "Use a short description without private details, credentials or links.",
    );
  if (!["daily", "weekdays", "once", "delay"].includes(cadence))
    throw Error("Choose a schedule.");
  if (
    cadence === "delay" &&
    (!Number.isInteger(minutes) || minutes < 1 || minutes > 10080)
  )
    throw Error("Choose 1 to 10,080 minutes.");
  if (cadence !== "delay" && typeof clock !== "string")
    throw Error("Choose a time.");
  return {
    kind,
    text: text.trim(),
    cadence,
    clock: cadence === "delay" ? "" : clock,
    minutes: cadence === "delay" ? minutes : 0,
    next:
      cadence === "delay"
        ? now + minutes * MIN
        : nextTime(now, clock, cadence, true),
  };
}
function safeLinks(items) {
  return (Array.isArray(items) ? items : []).slice(0, 6).flatMap((i) => {
    try {
      const u = new URL(i.url);
      return u.protocol === "https:" &&
        !u.username &&
        !u.password &&
        u.href.length < 2400
        ? [{ title: String(i.title).slice(0, 180), url: u.href }]
        : [];
    } catch {
      return [];
    }
  });
}
export class Routines {
  constructor({ load, save, search, now = Date.now, changed = () => {} }) {
    this.load = load;
    this.save = save;
    this.search = search;
    this.now = now;
    this.changed = changed;
    this.running = new Map();
  }
  snapshot() {
    const db = this.load();
    return {
      jobs: db.jobs.map(({ fingerprint, ...j }) => ({
        ...j,
        running: this.running.has(j.id),
      })),
      inbox: db.inbox,
    };
  }
  write(db) {
    this.save(db);
    this.changed();
  }
  command({ op, id, spec, note }) {
    const db = this.load(),
      now = this.now();
    if (op === "list") return this.snapshot();
    if (op === "read" || op === "dismiss") {
      if (op === "read")
        for (const entry of db.inbox) if (entry.id === id) entry.read = true;
      if (op === "dismiss") db.inbox = db.inbox.filter((e) => e.id !== id);
    } else if (op === "create") {
      if (db.jobs.length >= 20)
        throw Error("Remove an older routine first. Limit is 20.");
      const v = validate(spec, now);
      db.jobs.unshift({
        ...v,
        id: crypto.randomUUID(),
        revision: crypto.randomUUID(),
        paused: false,
        last: 0,
        outcome: "Scheduled",
        notes: [],
      });
    } else {
      const j = db.jobs.find((j) => j.id === id);
      if (!j) throw Error("Routine not found.");
      if (op === "run") {
        if (j.paused || this.running.has(id))
          throw Error("Resume the routine or wait for its current run.");
        if (j.last && now - j.last < 30000)
          throw Error("Wait 30 seconds before checking again.");
        this.execute(j, true).catch(() => {});
        return this.snapshot();
      }
      if (op === "note") {
        if (
          j.kind !== "goal" ||
          typeof note !== "string" ||
          !note.trim() ||
          note.length > 250 ||
          secret.test(note) ||
          injection.test(note)
        )
          throw Error("Enter a short, non-sensitive progress note.");
        j.notes.unshift({ at: now, text: note.trim() });
        j.notes = j.notes.slice(0, 20);
      } else {
        if (!["pause", "resume", "edit", "remove", "snooze"].includes(op))
          throw Error("Unknown routine command.");
        const validated = op === "edit" ? validate(spec, now) : null;
        this.running.get(id)?.abort();
        j.revision = crypto.randomUUID();
        if (op === "remove") {
          db.jobs = db.jobs.filter((x) => x.id !== id);
          db.inbox = db.inbox.filter((e) => e.job !== id);
        } else if (op === "pause") {
          j.paused = true;
          j.outcome = "Paused";
        } else if (op === "snooze") {
          j.next = now + 10 * MIN;
          j.paused = false;
          j.outcome = "Snoozed";
        } else if (op === "edit") {
          Object.assign(j, validated, {
            paused: false,
            last: 0,
            outcome: "Scheduled",
            fingerprint: "",
          });
          if (j.kind !== "goal") j.notes = [];
        } else {
          j.paused = false;
          j.outcome = "Scheduled";
          if (!j.next || j.next <= now) j.next = validate(j, now).next;
        }
      }
    }
    this.write(db);
    return this.snapshot();
  }
  async tick() {
    const db = this.load();
    const due = db.jobs
      .filter(
        (j) =>
          !j.paused &&
          j.next &&
          j.next <= this.now() &&
          !this.running.has(j.id),
      )
      .sort((a, b) => a.next - b.next);
    await Promise.all(
      due
        .slice(0, Math.max(0, 3 - this.running.size))
        .map((j) => this.execute(j, false)),
    );
  }
  async execute(original, manual) {
    const { id, kind, text, revision } = original;
    if (this.running.has(id)) return;
    const ctl = new AbortController();
    this.running.set(id, ctl);
    let body = text,
      links = [],
      fingerprint = "",
      outcome = "Reminder",
      failed = false;
    try {
      if (kind === "research") {
        try {
          const r = await this.search(
            text,
            AbortSignal.any([ctl.signal, AbortSignal.timeout(18000)]),
          );
          links = safeLinks(r.sources);
          if (!links.length || typeof r.reply !== "string") throw Error();
          body = r.reply.slice(0, 3600);
          fingerprint = JSON.stringify([body, links.map((s) => s.url)]);
          outcome =
            original.fingerprint === fingerprint
              ? "No changes"
              : original.fingerprint
                ? "Updated sources"
                : "Research ready";
        } catch {
          failed = true;
          outcome = "Needs review";
          body =
            "No usable evidence came back. Refine the topic or try again later.";
        }
      } else if (kind === "goal") {
        outcome = "Goal check-in";
        body =
          "What changed since your last check-in?\n\n" +
          (original.notes[0]
            ? "Previous update · " + original.notes[0].text
            : "Add your first progress note to keep this goal moving.");
      }
      const db = this.load(),
        j = db.jobs.find((x) => x.id === id),
        at = this.now();
      if (ctl.signal.aborted || !j || j.paused || j.revision !== revision)
        return;
      j.last = at;
      j.outcome = outcome;
      if (fingerprint) j.fingerprint = fingerprint;
      if (!manual) {
        j.next = ["once", "delay"].includes(j.cadence)
          ? null
          : nextTime(at, j.clock, j.cadence);
      }
      if (outcome !== "No changes" || manual) {
        db.inbox.unshift({
          id: crypto.randomUUID(),
          job: id,
          title: text,
          at,
          body,
          links,
          outcome,
          failed,
          read: false,
        });
        db.inbox = db.inbox.slice(0, 40);
      }
      this.write(db);
    } finally {
      this.running.delete(id);
    }
  }
}
