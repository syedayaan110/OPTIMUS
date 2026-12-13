"""Loopback-only single-owner API. A model never approves or invokes a tool."""

from __future__ import annotations

import secrets
import sqlite3
import time
from collections import deque
from contextlib import asynccontextmanager, contextmanager
from dataclasses import dataclass
from pathlib import Path
from threading import Event, Lock

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from optimus.actions import Rejected
from optimus.store import Store

from .plans import Handle, Plans, receipt
from .workflows import Workflow, capabilities

WORKSPACES = ("personal", "academic", "research", "development")


@dataclass(frozen=True)
class Settings:
    home: Path
    port: int = 8731

    workspace: str = "personal"
    web: bool = True
    capture: bool = True

    def __post_init__(self):
        if self.workspace not in WORKSPACES:
            raise ValueError("Unknown workspace.")
        root = self.home.resolve()
        home = (
            root
            if self.workspace == "personal"
            else root / "workspaces" / self.workspace
        )
        for candidate in (home.parent, home, home / "brain.sqlite3", home / "STOPPED"):
            if candidate.resolve() != candidate:
                raise ValueError("Do not link workspace paths.")
        object.__setattr__(self, "home", home)

        if not 1024 <= self.port <= 65535:
            raise ValueError("Set a port in the range 1024 to 65535.")

    @property
    def host(self):
        return f"127.0.0.1:{self.port}"

    @property
    def endpoint(self):
        return "http://" + self.host


class Command(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    text: str = Field(min_length=1, max_length=2000)
    preview: bool = True


class Owner:
    def __init__(self, settings, passphrase=None):
        self.settings = settings
        self.key = secrets.token_urlsafe(32)
        self.gate = Lock()
        self.cancel = Event()
        self.revoked = Event()
        self.control = Lock()
        self.plans = Plans()
        self.latch = settings.home / "STOPPED"
        self.jobs = deque()
        self.cancellers = []
        db = Store(settings.home, passphrase)
        try:
            db.verify_audit()
            self._unlocked = db.session_key
        finally:
            db.close()
        if self.latch.exists():
            self.cancel.set()

    @contextmanager
    def vault(self, *, active=False):
        # Each worker owns its connection. Serialize commands, including unlock.
        with self.gate:
            if active:
                self.check()
            if self._unlocked is None:
                raise HTTPException(401, "Session ended.")
            db = Store(self.settings.home, unlocked=self._unlocked)
            try:
                if active:
                    self.check()
                yield db
            finally:
                db.close()

    def audit(self, event):
        if self.revoked.is_set():
            return
        with self.vault() as db:
            db.log(status=event, route="service", tools=[])

    def stop(self, *, revoke=False):
        with self.control:
            self.cancel.set()
            if revoke:
                self.revoked.set()
                self.key = ""
            try:
                try:
                    self.latch.touch(mode=0o600)
                finally:
                    for halt in self.cancellers:
                        halt()
                with self.vault() as db:
                    db.log(
                        status="revoked" if revoke else "stopped",
                        route="service",
                        tools=[],
                    )
            finally:
                with self.gate:
                    self.plans.pending.clear()
                    if revoke:
                        self._unlocked = None

    def check(self):
        if self.revoked.is_set():
            raise HTTPException(401, "Session ended. Restart the local service.")
        if self.cancel.is_set() or self.latch.exists():
            raise HTTPException(423, "Stop is active. Resume from the local session.")


def create_app(owner: Owner):
    @asynccontextmanager
    async def lifespan(app):
        yield
        for close in owner.cancellers:
            close()

    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)

    def error(code, message):
        return JSONResponse({"detail": message}, status_code=code)

    @app.exception_handler(RequestValidationError)
    async def invalid(request, exc):
        return error(422, "Check the request fields and lengths.")

    @app.exception_handler(sqlite3.Error)
    async def storage(request, exc):
        return error(503, "Vault unavailable. Check the receipt before retrying.")

    @app.exception_handler(Rejected)
    async def declined(request, exc):
        return error(400, "Unsupported or sensitive request. No action taken.")

    @app.middleware("http")
    async def access(request: Request, call_next):
        settings = owner.settings
        path = request.url.path
        headers = request.headers
        if (
            headers.get("host") != settings.host
            or headers.get("origin", settings.endpoint) != settings.endpoint
        ):
            return error(403, "Local session required.")
        if request.url.query or headers.get("sec-fetch-site", "none") not in {
            "none",
            "same-origin",
        }:
            return error(403, "Invalid request origin.")
        public = request.method == "GET" and path in {
            "/health",
            "/",
            "/client.js",
            "/client.css",
            "/mark.svg",
        }
        if not public and (
            owner.revoked.is_set()
            or not secrets.compare_digest(
                headers.get("authorization", "").encode(),
                ("Bearer " + owner.key).encode(),
            )
        ):
            return error(401, "Unlock the local session.")
        if request.method == "POST":
            size = headers.get("content-length", "")
            if (
                "transfer-encoding" in headers
                or not size.isdecimal()
                or len(size) > 7
                or int(size) > 1_500_000
            ):
                return error(413, "Request too large or missing size.")
            if (
                int(size)
                and headers.get("content-type", "").split(";")[0] != "application/json"
            ):
                return error(415, "Use JSON.")
        if not public and path not in {"/stop", "/revoke"}:
            now = time.monotonic()
            while owner.jobs and owner.jobs[0] < now - 60:
                owner.jobs.popleft()
            if len(owner.jobs) >= 90:
                return error(429, "Too many requests. Try again shortly.")
            owner.jobs.append(now)
        response = await call_next(request)
        response.headers.update(
            {
                "Cache-Control": "no-store",
                "Referrer-Policy": "no-referrer",
                "X-Content-Type-Options": "nosniff",
                "Content-Security-Policy": "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
                "Permissions-Policy": (
                    "camera=(self), microphone=(self), display-capture=(self), geolocation=()"
                    if settings.capture
                    else "camera=(), microphone=(), display-capture=(), geolocation=()"
                ),
            }
        )
        return response

    @app.get("/health")
    def health():
        return {"service": "OPTIMUS", "ready": True}

    @app.get("/tools")
    def registry():
        return capabilities()

    @app.post("/workflow")
    def workflow(data: Workflow):
        try:
            text = data.compile()
        except Rejected:
            owner.audit("workflow-declined")
            raise
        return command(Command(text=text))

    @app.post("/command")
    def command(data: Command):
        with owner.vault(active=True) as db, db.transaction():
            if not data.preview:
                db.log(status="declined", route="rules", tools=[])
                return error(400, "Preview first, then approve the returned plan ID.")
            try:
                return owner.plans.preview(db, data.text, owner.check)
            except Rejected:
                db.log(status="declined", route="rules", tools=[])
                return error(
                    400, "Unsupported, invalid or sensitive request. No action taken."
                )

    def decide(handle: Handle, cancel: bool):
        with owner.vault(active=True) as db:
            with db.transaction():
                result = owner.plans.decide(db, handle.plan_id, owner.check, cancel)
            owner.plans.pending.pop(handle.plan_id, None)
            return result

    @app.post("/approve")
    def approve(handle: Handle):
        return decide(handle, False)

    @app.post("/cancel")
    def cancel(handle: Handle):
        return decide(handle, True)

    @app.post("/receipt")
    def lookup(handle: Handle):
        with owner.vault() as db, db.transaction():
            if owner.revoked.is_set():
                raise HTTPException(401, "Session ended.")
            found = receipt(db, handle.plan_id)
            if not found:
                raise HTTPException(404, "No completed decision recorded.")
            return found

    @app.get("/workspace")
    def workspace():
        return {
            "name": owner.settings.workspace,
            "web": owner.settings.web,
            "capture": owner.settings.capture,
            "stopped": owner.cancel.is_set(),
        }

    @app.post("/revoke")
    def revoke():
        owner.stop(revoke=True)
        return {"revoked": True}

    @app.get("/activity")
    def activity():
        with owner.vault() as db:
            if owner.revoked.is_set():
                raise HTTPException(401, "Session ended.")
            return {"stopped": owner.cancel.is_set(), "events": db.logs(20)}

    @app.post("/stop")
    def stop():
        owner.stop()
        return {"stopped": True}

    @app.post("/resume")
    def resume():
        with owner.control, owner.vault() as db:
            if owner.revoked.is_set():
                raise HTTPException(401, "Session ended.")
            db.verify_audit()
            db.log(status="resumed", route="service", tools=[])
            owner.latch.unlink(missing_ok=True)
            owner.cancel.clear()
        return {"stopped": False}

    return app
