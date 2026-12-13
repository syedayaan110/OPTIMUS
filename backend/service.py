"""Loopback-only single-owner API. A model never approves or invokes a tool."""

from __future__ import annotations

import secrets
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

from optimus.actions import Rejected, check_text
from optimus.core import Assistant
from optimus.router import Router, rules
from optimus.store import Store


@dataclass(frozen=True)
class Settings:
    home: Path
    port: int = 8731

    def __post_init__(self):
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
        self.phrase = passphrase
        self.gate = Lock()
        self.cancel = Event()
        self.latch = settings.home / "STOPPED"
        self.jobs = deque()
        self.cancellers = []
        with self.vault() as db:
            db.verify_audit()
        if self.latch.exists():
            self.cancel.set()

    @contextmanager
    def vault(self):
        # Each worker owns its connection. Serialize commands, including unlock.
        with self.gate:
            db = Store(self.settings.home, self.phrase)
            try:
                yield db
            finally:
                db.close()

    def audit(self, event):
        with self.vault() as db:
            db.log(status=event, route="service", tools=[])

    def stop(self):
        self.cancel.set()
        for halt in self.cancellers:
            halt()
        self.latch.touch(mode=0o600)
        self.audit("stopped")

    def check(self):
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
        if not public and not secrets.compare_digest(
            headers.get("authorization", "").encode(), ("Bearer " + owner.key).encode()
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
        if path not in {"/stop", "/health"}:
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
                "Permissions-Policy": "camera=(self), microphone=(self), display-capture=(self), geolocation=()",
            }
        )
        return response

    @app.get("/health")
    def health():
        return {"service": "OPTIMUS", "ready": True}

    @app.post("/command")
    def command(data: Command):
        owner.check()
        with owner.vault() as db:
            check_text(data.text)
            text = data.text.strip()
            if text.lower() not in {"audit", "undo"} and rules(text) is None:
                db.log(status="declined", route="rules", tools=[])
                raise Rejected("Unknown command")
            agent = Assistant(db, Router(fast="", strong=""))
            ok, result = agent.run(text, dry=data.preview)
            return {"ok": ok, "preview": data.preview, "result": result}

    @app.get("/activity")
    def activity():
        with owner.vault() as db:
            return {"stopped": owner.cancel.is_set(), "events": db.logs(20)}

    @app.post("/stop")
    def stop():
        owner.stop()
        return {"stopped": True}

    @app.post("/resume")
    def resume():
        with owner.vault() as db:
            owner.latch.unlink(missing_ok=True)
            owner.cancel.clear()
            db.log(status="resumed", route="service", tools=[])
        return {"stopped": False}

    return app
