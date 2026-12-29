"""Map ordinary interactive input to chat; preserve explicit and offline actions."""
from .router import rules
from .actions import EXTERNAL, Rejected

def route_input(command):
    text = command.strip()
    lower = text.casefold()
    if lower.startswith("plan:"):
        return text[5:].strip()
    if lower in {"audit", "undo"} or lower.startswith("ask ") or " && " in text or EXTERNAL.search(text):
        return text
    try:
        if rules(text) is not None:
            return text
    except Rejected:
        return text
    return "ask " + text
