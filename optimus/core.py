import copy
import time
from .actions import EXTERNAL, TOOLS, Rejected, apply, check_text, validate
from .router import Router, rules


def simulate(original, plan, running):
    """Use the same validated private operations for CLI and browser."""
    validate(plan)
    state = copy.deepcopy(original)
    reports = []
    for op in plan:
        running()
        before = time.monotonic()
        reports.append(apply(state, op))
        if time.monotonic() - before > TOOLS[op["tool"]].timeout_s:
            raise Rejected("Local tool exceeded its time budget.")
    return state, reports


class Assistant:
    def __init__(self, store, router=None):
        self.store = store
        self.router = router or Router()

    def run(self, command, *, dry=False, approve=None):
        started = time.monotonic()
        route, plan = "rules", []
        def audit(status):
            return self.store.log(status=status, route=route, tools=[p["tool"] for p in plan],
                elapsed_ms=round((time.monotonic() - started) * 1000, 2))
        def running():
            if (self.store.folder / "STOPPED").exists():
                raise Rejected("Stop is latched. Resume from the local desktop.")
        try:
            running()
            check_text(command)
            command = command.strip()
            if any(EXTERNAL.search(p.strip()) for p in command.split(" && ")):
                raise Rejected("Owner action required in the official app.")
            if command.casefold() == "audit":
                with self.store.transaction():
                    rows = self.store.logs()
                    audit("ok")
                return True, "\n".join(f"{r['time']} {r['status']} {r['route']} {','.join(r['tools'])} ₹{r['api_inr']}" for r in rows) or "No earlier traces."
            if command.casefold() == "undo":
                route = "undo"
                with self.store.transaction():
                    row = self.store.db.execute("SELECT v FROM vault WHERE k='undo'").fetchone()
                    if not row:
                        raise Rejected("No private write to undo.")
                    prior = self.store.unpack("undo-v1", row[0])
                    if not dry:
                        running()
                        self.store.write(prior)
                        if self.store.read() != prior:
                            raise Rejected("Restore verification failed.")
                        self.store.db.execute("DELETE FROM vault WHERE k='undo'")
                    audit("preview" if dry else "ok")
                return True, "Would restore previous private state." if dry else "Restored previous private state."
            if command.casefold().startswith("ask "):
                route = "local-chat"
                if dry:
                    reply = "Would ask the configured local model."
                else:
                    reply = self.router.model(command[4:], chat=True)
                audit("preview" if dry else "answered")
                return True, reply
            planned = rules(command)
            if planned is None:
                route = "local-planner"
                plan = validate(self.router.model(command))
                if not dry and (approve is None or not approve(copy.deepcopy(plan))):
                    raise Rejected("Model plan needs owner confirmation. Nothing executed.")
            else:
                plan = planned
            validate(plan)
            writes = any(TOOLS[p["tool"]].writes for p in plan)
            with self.store.transaction():
                original = self.store.read()
                state, reports = simulate(original, plan, running)
                running()
                if writes and not dry:
                    self.store.db.execute("INSERT OR REPLACE INTO vault VALUES ('undo',?)",
                        (self.store.pack("undo-v1", original),))
                    self.store.write(state)
                    if self.store.read() != state:
                        raise Rejected("Write verification failed.")
                audit("preview" if dry else "ok")
            return True, ("Preview only\n" if dry else "") + "\n".join(reports)
        except Rejected as error:
            audit("declined")
            return False, str(error)
