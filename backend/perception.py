"""Optional local, review-only perception. No capture on server startup."""

from __future__ import annotations

import base64
import binascii
import io
import json
import os
import shutil
import subprocess
import threading
from pathlib import Path
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field

from optimus.actions import check_text


class Sample(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    kind: Literal["voice", "image"]
    payload: str = Field(min_length=4, max_length=1350000)


def read_image(raw, stop):
    from PIL import Image, ImageOps

    tool = shutil.which("tesseract")
    if not tool:
        raise HTTPException(
            503, "Install Tesseract with English data before image recognition."
        )
    with Image.open(io.BytesIO(raw), formats=["PNG", "JPEG"]) as img:
        if img.width * img.height > 5000000:
            raise ValueError("Image too large")
        stream = io.BytesIO()
        ImageOps.grayscale(ImageOps.exif_transpose(img)).save(stream, format="PNG")
    if stop.is_set():
        return ""
    with subprocess.Popen(
        [tool, "stdin", "stdout", "-l", "eng", "--psm", "6"],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
    ) as job:
        try:
            for i in range(60):
                if stop.is_set():
                    return ""
                try:
                    output, _ = job.communicate(
                        stream.getvalue() if i == 0 else None, timeout=0.25
                    )
                    if job.returncode:
                        raise ValueError("Recognition failed")
                    return output.decode("utf-8").strip()
                except subprocess.TimeoutExpired:
                    continue
            raise ValueError("Image recognition timeout")
        finally:
            if job.poll() is None:
                job.kill()
                job.communicate()


def listen(raw, folder, stop):
    if not 3200 <= len(raw) <= 16 * 16000 * 2 or len(raw) % 2:
        raise ValueError("Use 0.1–16 seconds of 16 kHz mono PCM16")
    if not (folder / "am" / "final.mdl").is_file():
        raise HTTPException(
            503, "Install the English model using python -m scripts.install_voice."
        )
    from vosk import KaldiRecognizer, Model, SetLogLevel

    SetLogLevel(-1)
    recorder = KaldiRecognizer(Model(str(folder)), 16000)
    parts = []
    for i in range(0, len(raw), 3200):
        if stop.is_set():
            return ""
        if recorder.AcceptWaveform(raw[i : i + 3200]):
            parts.append(json.loads(recorder.Result()).get("text", ""))
    parts.append(json.loads(recorder.FinalResult()).get("text", ""))
    return " ".join(parts).strip()


def attach(app, owner):
    gate = threading.Lock()
    folder = Path(
        os.environ.get(
            "OPTIMUS_WAKE_DIR",
            Path.home() / "OptimusModels" / "vosk-model-small-en-us-0.15",
        )
    )

    @app.post("/perceive")
    def inspect(data: Sample):
        owner.check()
        if not owner.settings.capture:
            raise HTTPException(403, "Media input is disabled in this workspace.")
        if not gate.acquire(False):
            raise HTTPException(409, "One capture at a time.")
        state = "capture-declined"
        try:
            if app.state.session.engine.busy.locked():
                raise HTTPException(409, "Wait for the model or stop it first.")
            app.state.session.engine.unload()
            raw = base64.b64decode(data.payload, validate=True)
            text = (
                listen(raw, folder, owner.cancel)
                if data.kind == "voice"
                else read_image(raw, owner.cancel)
            )
            owner.check()
            text = text[:1900].strip()
            if not text:
                raise ValueError("No words recognised.")
            check_text(text)
            state = data.kind + "-review"
            return {"text": text, "executed": False}
        except ImportError:
            raise HTTPException(
                503, "Install the optional perception dependencies."
            ) from None
        except (OSError, binascii.Error, ValueError, RuntimeError):
            raise HTTPException(
                422, "No usable text. Inspect the sample or try a clearer input."
            ) from None
        finally:
            gate.release()
            owner.audit(state)
