import { planTasks } from "./assistant.js";

export function shortcut(input) {
  const q = input.trim().replace(/^(?:hey )?optimus[, ]+|^please /i, "");
  if (
    /^(?:\/day|plan my day|mera din plan karo|आज की योजना बनाओ|میرے دن کا منصوبہ بناؤ)[.?!۔؟]?$/iu.test(
      q,
    )
  )
    return { kind: "day" };
  const recall = q.match(
    /^(?:\/recall|yaad dhundo|याद खोजो|یاد تلاش کرو)(?:\s+([\s\S]*))?$/iu,
  );
  if (recall) return { kind: "recall", text: recall[1]?.trim() || "" };
  if (/^\/tasks\s/i.test(q))
    return { kind: "checklist", text: q.slice(6).trim() };
  return null;
}

export function localAnswer(action, run) {
  const label = "On this device";
  if (action.kind === "checklist") {
    const items = action.text
      .split(/[;؛\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const plan = planTasks(JSON.stringify({ tasks: items }));
    if (plan.length < 2)
      return {
        content:
          "Use /tasks with 2–8 short tasks separated by semicolons. Leave out links and sensitive details.",
        label,
      };
    return {
      plan,
      label: "Review before saving",
      content: plan.map((s, i) => i + 1 + ". " + s).join("\n"),
    };
  }
  if (action.kind !== "day" && action.kind !== "recall") return null;
  const recall = action.kind === "recall";
  const lines = run({ kind: recall ? "memory" : "tasks" })
    .split("\n")
    .filter((s) => s.startsWith("• "));
  if (recall) {
    const words = action.text.toLowerCase().split(/\s+/);
    const matches = lines.filter((line) =>
      words.every((w) => line.toLowerCase().includes(w)),
    );
    return {
      content: matches.join("\n") || "No saved preference matches.",
      label,
    };
  }
  if (!lines.length)
    return {
      content: "No open tasks. Try /tasks Revise physics; Solve five problems",
      label,
    };
  const blocks = lines
    .slice(0, 4)
    .map((s, i) => i * 30 + "–" + (i * 30 + 25) + " min   " + s.slice(2));
  return {
    content: [
      "Suggested focus blocks from now",
      ...blocks,
      "Rest for five minutes between blocks. No calendar events or timers were created.",
      ...(lines.length > 4 ? ["Later", ...lines.slice(4)] : []),
    ].join("\n"),
    label,
  };
}

export function visibleTurns(turns, engine) {
  if (!["cloud", "shared"].includes(engine)) return turns;
  const boundary = turns.findLastIndex(
    (t) => t.localOnly || t.file || t.private || t.error,
  );
  return turns.slice(boundary + 1);
}

// Continue only complete, matching conversations. Divergent copies stay separate.
export function extension(current, incoming) {
  if (
    !current.length ||
    current.length % 2 ||
    incoming.length % 2 ||
    incoming.length <= current.length
  )
    return [];
  const clean = (t, i) =>
    !t.file &&
    !t.error &&
    !t.private &&
    t.role === (i % 2 ? "assistant" : "user") &&
    !!t.content?.trim();
  if (
    !incoming.every(clean) ||
    !current.every((t, i) => clean(t, i) && t.content === incoming[i].content)
  )
    return [];
  return incoming.slice(current.length);
}

export function hostCount(sources) {
  const hosts = new Set();
  for (const s of sources) {
    try {
      const url = new URL(s.url);
      if (url.protocol === "https:")
        hosts.add(url.hostname.replace(/^www\./, ""));
    } catch {}
  }
  return hosts.size;
}

// Decimal arithmetic in base ten, including amounts beyond safe JS integer precision.
export function exactPercent(input) {
  const match = input
    .trim()
    .match(
      /^(?:(?:what is|calculate|find)\s+)?(-?\d{1,24}(?:\.\d{1,12})?)\s*(?:%|percent)\s+of\s+(-?\d{1,24}(?:\.\d{1,12})?)[?]?$/i,
    );
  if (!match) return null;
  const [, a, b] = match;
  const product = BigInt(a.replace(".", "")) * BigInt(b.replace(".", ""));
  const places =
    2 + (a.split(".")[1]?.length || 0) + (b.split(".")[1]?.length || 0);
  const digits = (product < 0n ? -product : product)
    .toString()
    .padStart(places + 1, "0");
  const fraction = digits.slice(-places).replace(/0+$/, "");
  return (
    a +
    "% of " +
    b +
    " = " +
    (product < 0n ? "-" : "") +
    digits.slice(0, -places) +
    (fraction ? "." + fraction : "")
  );
}
