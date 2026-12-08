"""Closed tool registry. All writes below are private, transactional app records."""
import re
from dataclasses import dataclass
from datetime import datetime, timedelta
from decimal import Decimal
from .store import IST, timestamp


class Rejected(ValueError):
    pass


@dataclass(frozen=True)
class Spec:
    fields: tuple
    writes: bool = False
    tier: str = "GREEN"
    timeout_s: int = 2


TOOLS = {
    "remember": Spec(("key", "value"), True), "recall": Spec(("key",)),
    "task": Spec(("text",), True), "tasks": Spec(()), "finish": Spec(("id",), True),
    "note": Spec(("text",), True), "search": Spec(("query",)),
    "expense": Spec(("amount", "text"), True), "total": Spec(()),
    "draft": Spec(("text",), True), "drafts": Spec(()),
    "agenda": Spec(()), "week": Spec((), True), "last_week": Spec(())
}
SENSITIVE = re.compile(
    r"\b(?:otp|captcha|biometric|password|passphrase|credential|one[- ]time (?:code|password)|"
    r"private key|api[ _-]?key|bearer|access[ _-]?token|cvv|credit card|bank transfer)\b|"
    r"(?:sk-|gh[pousr]_|github_pat_|AKIA|eyJ)[A-Za-z0-9_.-]{10,}|-----BEGIN .*KEY|\b\d{13,19}\b", re.I)
EXTERNAL = re.compile(r"^(?:send|pay|transfer|delete|install|submit|push|run shell|change password|wire|buy|purchase|call|sudo)\b", re.I)


def check_text(value):
    if not isinstance(value, str) or not value.strip() or len(value) > 2000:
        raise Rejected("Use 1–2000 characters per field.")
    if any(ord(c) < 32 and c not in "\n\t\r" for c in value) or SENSITIVE.search(value):
        raise Rejected("Private authentication belongs in the official app. Nothing was stored.")


def validate(plan):
    if not isinstance(plan, list) or not 1 <= len(plan) <= 8:
        raise Rejected("A plan can contain 1–8 steps.")
    for step in plan:
        if not isinstance(step, dict) or set(step) != {"tool", "args"}:
            raise Rejected("Invalid step structure.")
        name, args = step["tool"], step["args"]
        if not isinstance(name, str) or name not in TOOLS or not isinstance(args, dict) or set(args) != set(TOOLS[name].fields):
            raise Rejected("Tool or arguments outside the registry.")
        for value in args.values():
            check_text(value)
        if name == "expense" and not re.fullmatch(r"(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?", args["amount"]):
            raise Rejected("Use a positive INR amount with up to two decimals.")
        if name == "expense" and Decimal(args["amount"]) <= 0:
            raise Rejected("Amount must be positive.")
        if name == "finish" and not re.fullmatch(r"[1-9]\d{0,7}", args["id"]):
            raise Rejected("Use a positive task ID.")
    return plan


def step(tool, **args):
    return {"tool": tool, "args": args}


def apply(s, op):
    name, a = op["tool"], op["args"]
    if name in {"remember", "recall"}:
        key = a["key"].strip().casefold()
        if name == "remember":
            s["profile"][key] = a["value"]
        if key not in s["profile"]:
            raise Rejected("No saved fact matches that key.")
        return f"{key} = {s['profile'][key]}"
    if name == "task":
        number = len(s["tasks"]) + 1
        s["tasks"].append({"id": number, "text": a["text"], "done": False})
        return f"Task #{number} added: {a['text']}"
    if name == "finish":
        number = int(a["id"])
        if number > len(s["tasks"]):
            raise Rejected("Task ID does not exist.")
        s["tasks"][number - 1]["done"] = True
        return f"Task #{number} complete."
    if name == "last_week":
        return s.get("weekly_plan", "No weekly plan saved yet.")
    if name in {"tasks", "agenda", "week"}:
        pending = [f"#{t['id']} {t['text']}" for t in s["tasks"] if not t["done"]]
        if name != "week":
            return "\n".join(pending) or "No pending tasks."
        clock = s["profile"].get("study start", "22:00")
        if not re.fullmatch(r"(?:[01]\d|2[0-2]):[0-5]\d|23:00", clock):
            raise Rejected("Set study start to HH:MM between 00:00 and 23:00.")
        hour, minute = map(int, clock.split(":"))
        now = datetime.now(IST)
        first = now.replace(hour=hour, minute=minute, second=0, microsecond=0)
        if first <= now:
            first += timedelta(days=1)
        lines = ["Private weekly plan • proposed 25-minute study blocks in IST",
                 "Two blocks per day. Calendar conflicts have not been checked."]
        for index, task in enumerate(pending[:14]):
            start = first + timedelta(days=index // 2, minutes=30 * (index % 2))
            end = start + timedelta(minutes=25)
            lines.append(f"{start:%a %d %b %H:%M}–{end:%H:%M} | Block {index + 1}: {task}")
        if not pending:
            lines.append("No pending tasks.")
        if len(pending) > 14:
            lines.append("Backlog: " + ", ".join(pending[14:]))
        s["weekly_plan"] = "\n".join(lines)
        return s["weekly_plan"]
    if name in {"note", "draft"}:
        bucket = "notes" if name == "note" else "drafts"
        s[bucket].append(a["text"])
        return f"{name.capitalize()} #{len(s[bucket])} saved."
    if name == "search":
        query = a["query"].casefold()
        return "\n".join(n for n in s["notes"] if query in n.casefold()) or "No matching notes."
    if name == "drafts":
        return "\n".join(s["drafts"]) or "No drafts."
    if name == "expense":
        paise = int(Decimal(a["amount"]) * 100)
        s["expenses"].append({"paise": paise, "for": a["text"], "at": timestamp()})
        return f"Recorded ₹{paise / 100:.2f} for {a['text']}."
    if name == "total":
        return f"Total expenses: ₹{sum(x['paise'] for x in s['expenses']) / 100:.2f}"
    raise Rejected("Unregistered action.")
