"""Only owner-supplied questions can reach the private model. Responses are text."""

import json
import threading
from pathlib import Path
from typing import Literal

from fastapi import HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

from optimus.actions import check_text
from optimus.router import PERSONALITY

from .engine import NAME, Config, Engine, Unavailable, system_info


class Question(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    text: str = Field(min_length=1, max_length=1800)
    mode: Literal["fast", "standard", "thinking"] = "standard"


def selection(folder: Path, context: int, cuda: bool):
    matches = [
        p
        for p in (
            folder / "llama-b13171" / "llama-server",
            folder / "llama-server",
            folder / "llama-server.exe",
            folder / "llama-b13171" / "llama-server.exe",
        )
        if p.is_file()
    ]
    return Config(
        matches[0] if matches else folder / "llama-server", folder / NAME, context, cuda
    )


def event(**fields):
    return json.dumps(fields, ensure_ascii=False) + "\n"


class Session:
    def __init__(self, owner, engine):
        self.owner = owner
        self.engine = engine
        self.history = []
        self.gate = threading.Lock()
        owner.cancellers.append(self.stop)

    def stop(self):
        self.engine.unload()
        self.history.clear()

    def generate(self, data):
        if not self.gate.acquire(False):
            yield event(error="Wait for the current answer or press Stop.")
            return
        status = "interrupted"
        stream = None
        try:
            if self.owner.cancel.is_set():
                yield event(error="Stopped.")
                return
            prompt = (
                PERSONALITY
                + " You cannot perform actions, use external tools or read the owner's files. Answer only."
            )
            question = {"role": "user", "content": data.text}
            history = list(self.history)
            cap = max(1100, self.engine.config.context - 850)
            while (
                history
                and len(json.dumps(history, ensure_ascii=False).encode())
                + len(data.text.encode())
                > cap
            ):
                history = history[2:]
            messages = [{"role": "system", "content": prompt}, *history, question]
            if not self.engine.config.weights.is_file():
                raise Unavailable(
                    "Qwen3-4B is not installed. Local notebook commands remain available."
                )
            stream = self.engine.stream(messages, data.mode, stop=self.owner.cancel)
            reply = ""
            for part in stream:
                if self.owner.cancel.is_set():
                    raise Unavailable("Stopped.")
                reply += part
                yield event(text=part)
            if not self.owner.cancel.is_set():
                self.history = (
                    history + [question, {"role": "assistant", "content": reply[:1600]}]
                )[-8:]
                status = "answered"
                yield event(done=True)
        except Unavailable as exc:
            yield event(error=str(exc))
        finally:
            if stream:
                stream.close()
            self.gate.release()
            self.owner.audit(status)


def attach(app, owner, config):
    session = Session(owner, Engine(config))
    app.state.session = session

    @app.get("/machine")
    def machine():
        return dict(
            hardware=system_info(),
            last_generation=dict(session.engine.metrics),
            model=NAME,
            context=config.context,
            cuda_requested=config.cuda,
            installed=config.weights.is_file() and config.server.is_file(),
            loaded=session.engine.proc is not None,
            stopped=owner.cancel.is_set(),
        )

    @app.post("/answer")
    def answer(data: Question):
        owner.check()
        check_text(data.text)
        if any(s in data.text for s in ("<|im_start|>", "<|im_end|>")):
            raise HTTPException(400, "Unsupported template marker.")
        return StreamingResponse(
            session.generate(data), media_type="application/x-ndjson"
        )

    @app.post("/unload")
    def unload():
        session.stop()
        owner.audit("unloaded")
        return {"loaded": False}
