"""Single-owner, encrypted, short-lived GREEN proposals, serialized by Owner.vault."""

from __future__ import annotations

import hashlib
import secrets
import time
from dataclasses import dataclass
from typing import Callable

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field

from optimus.actions import TOOLS, Rejected, check_text
from optimus.core import simulate
from optimus.router import rules
from optimus.store import Store

TTL = 120
MAX_BYTES = 8 * 1024 * 1024


class Handle(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    plan_id: str = Field(pattern=r"^[0-9a-f]{32}$")


@dataclass(frozen=True)
class Review:
    until: float
    revision: bytes
    proposal: bytes


def revision(db: Store) -> bytes:
    h = hashlib.sha256()
    for name, blob in db.db.execute(
        "SELECT k,v FROM vault WHERE k IN ('state','undo') ORDER BY k"
    ):
        h.update(name.encode() + hashlib.sha256(blob).digest())
    return h.digest()


def receipt(db: Store, plan_id: str) -> dict | None:
    row = db.db.execute("SELECT v FROM audit WHERE id=?", (plan_id,)).fetchone()
    if row:
        record = db.unpack(plan_id, row[0])
        if record.get("route") == "approved-plan":
            db.verify_audit()
            return record
    return None


class Plans:
    def __init__(self) -> None:
        self.pending: dict[str, Review] = {}

    def purge(self) -> None:
        now = time.monotonic()
        self.pending = {k: v for k, v in self.pending.items() if v.until > now}

    def preview(self, db: Store, text: str, check: Callable[[], None]) -> dict:
        self.purge()
        check_text(text)
        text = text.strip()
        if text.casefold() == "audit":
            rows = db.logs()
            result = "\n".join(
                f"{r['time']} {r['status']} {r['route']} {','.join(r['tools'])} ₹{r['api_inr']}"
                for r in rows
            )
            db.log(status="viewed", route="history", tools=[])
            return dict(
                ok=True, preview=True, result=result or "No earlier traces.", steps=[]
            )
        if text.casefold() == "undo":
            row = db.db.execute("SELECT v FROM vault WHERE k='undo'").fetchone()
            if not row:
                raise Rejected("No change to undo.")
            state = db.unpack("undo-v1", row[0])
            reports = ["Restored previous private state."]
            steps = [dict(tool="undo", tier="GREEN", writes=True, args={})]
        else:
            ops = rules(text)
            if not ops or any(TOOLS[op["tool"]].tier != "GREEN" for op in ops):
                raise Rejected("Outside the registry.")
            steps = [
                dict(op, tier="GREEN", writes=TOOLS[op["tool"]].writes) for op in ops
            ]
            state, reports = simulate(db.read(), ops, check)
        check()
        tools = [step["tool"] for step in steps]
        result = "\n".join(reports)
        db.log(status="preview", route="rules", tools=tools)
        response = dict(ok=True, preview=True, steps=steps, result=result)
        if not any(step["writes"] for step in steps):
            return response
        plan_id = secrets.token_hex(16)
        blob = db.pack(
            "review-" + plan_id, dict(state=state, tools=tools, result=result)
        )
        if len(blob) > MAX_BYTES:
            raise HTTPException(413, "This plan exceeds the local review budget.")
        while self.pending and (
            len(self.pending) >= 12
            or sum(len(p.proposal) for p in self.pending.values()) + len(blob)
            > MAX_BYTES
        ):
            self.pending.pop(next(iter(self.pending)))
        self.pending[plan_id] = Review(time.monotonic() + TTL, revision(db), blob)
        return dict(response, plan_id=plan_id, expires_in=TTL)

    def decide(
        self, db: Store, plan_id: str, check: Callable[[], None], cancel: bool
    ) -> dict:
        self.purge()
        previous = receipt(db, plan_id)
        if previous:
            if cancel:
                raise HTTPException(409, "Already resolved. Check the receipt.")
            return dict(
                ok=previous["status"] == "verified",
                receipt=previous,
                replayed=True,
                result="Already resolved. No action repeated. Status "
                + previous["status"]
                + ".",
            )
        item = self.pending.get(plan_id)
        if not item:
            raise HTTPException(409, "Plan expired or unavailable. Review again.")
        started = time.monotonic()
        proposal = db.unpack("review-" + plan_id, item.proposal)
        tools = proposal["tools"]
        check()
        if cancel:
            status, result = "cancelled", "Plan cancelled. No changes made."
        elif revision(db) != item.revision:
            status, result = "stale", "Notebook changed. Review the command again."
        else:
            if tools == ["undo"]:
                db.db.execute("DELETE FROM vault WHERE k='undo'")
            else:
                db.db.execute(
                    "INSERT OR REPLACE INTO vault VALUES ('undo',?)",
                    (db.pack("undo-v1", db.read()),),
                )
            db.write(proposal["state"])
            if db.read() != proposal["state"]:
                raise RuntimeError("Write verification failed.")
            status, result = "verified", proposal["result"]
        db.log(
            event_id=plan_id,
            status=status,
            route="approved-plan",
            tools=tools,
            elapsed_ms=round((time.monotonic() - started) * 1000, 2),
        )
        record = receipt(db, plan_id)
        if not record or record["status"] != status:
            raise RuntimeError("Receipt verification failed.")
        check()
        return dict(
            ok=status == "verified", receipt=record, result=result, replayed=False
        )
