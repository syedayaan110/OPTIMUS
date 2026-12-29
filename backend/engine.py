"""A single, authenticated llama.cpp slot. No remote destination, tools or auto-download."""

from __future__ import annotations

import hashlib
import json
import os
import platform
import secrets
import socket
import subprocess
import tempfile
import threading
import time
from dataclasses import dataclass
from pathlib import Path

import httpx
import psutil

NAME = "Qwen3-4B-Q4_K_M.gguf"
REV = "bc640142c66e1fdd12af0bd68f40445458f3869b"
URL = f"https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/{REV}/{NAME}"
DIGEST = "7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5"
LEGACY = "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db"
SIZE = 2497280256
BUDGET = {"fast": 96, "standard": 256, "thinking": 640, "research": 480}
MIB = 1024**2


class Unavailable(RuntimeError):
    """Safe, public status. Never include request contents or runtime logs."""


def verify(path, legacy=False):
    if (
        not path.is_file()
        or path.is_symlink()
        or (not legacy and path.stat().st_size != SIZE)
    ):
        raise Unavailable("Install the expected GGUF in a regular file.")
    with path.open("rb") as fh:
        if hashlib.file_digest(fh, "sha256").hexdigest() != (
            LEGACY if legacy else DIGEST
        ):
            raise Unavailable("GGUF digest mismatch. Refusing to load.")


def system_info():
    mem = psutil.virtual_memory()
    info = dict(
        os=platform.system(),
        arch=platform.machine(),
        cpu=platform.processor() or platform.machine(),
        threads=max(1, min(4, (psutil.cpu_count(logical=False) or 2) - 1)),
        ram_mib=mem.total // MIB,
        available_mib=mem.available // MIB,
        disk_free_mib=psutil.disk_usage(str(Path.home())).free // MIB,
        gpu=None,
        vram_free_mib=None,
        vram_total_mib=None,
        power_limit_w=None,
        cpu_features=[],
    )
    cpuinfo = Path("/proc/cpuinfo")
    if cpuinfo.is_file():
        values = dict(
            line.split(":", 1)
            for line in cpuinfo.read_text().splitlines()[:60]
            if ":" in line
        )
        values = {k.strip(): v.strip() for k, v in values.items()}
        info["cpu"] = values.get("model name", info["cpu"])
        flags = values.get("flags", values.get("Features", "")).split()
        info["cpu_features"] = [
            k for k in ("avx", "avx2", "avx512f", "fma", "asimd") if k in flags
        ]
    if mem.total <= 9 * 1024 * MIB:
        info["threads"] = min(2, info["threads"])
    smi = (
        Path(os.getenv("SystemRoot", r"C:\Windows")) / "System32" / "nvidia-smi.exe"
        if os.name == "nt"
        else Path("/usr/bin/nvidia-smi")
    )
    if smi.is_file():
        try:
            out = subprocess.check_output(
                [
                    str(smi),
                    "--query-gpu=name,memory.free,memory.total,power.limit",
                    "--format=csv,noheader,nounits",
                ],
                stderr=subprocess.DEVNULL,
                timeout=3,
                text=True,
            )
            name, free, total, power = out.splitlines()[0].split(", ")
            info.update(
                gpu=name,
                vram_free_mib=int(free),
                vram_total_mib=int(total),
                power_limit_w=float(power)
                if power.replace(".", "", 1).isdigit()
                else None,
            )
        except (OSError, ValueError, IndexError, subprocess.SubprocessError):
            pass
    return info


@dataclass(frozen=True)
class Config:
    server: Path
    weights: Path
    context: int = 4096
    cuda: bool = False
    legacy: bool = False
    repack: bool = False

    def __post_init__(self):
        if self.context not in (2048, 4096, 8192):
            raise ValueError("Choose 2048, 4096 or 8192 tokens.")


class Engine:
    def __init__(self, config):
        self.config = config
        self.busy = threading.Lock()
        self.guard = threading.RLock()
        self.proc = None
        self.folder = None
        self.timer = None
        self.cancelled = threading.Event()
        self.client = None
        self.info = system_info()
        self.metrics = {}

    def unload(self):
        self.cancelled.set()
        with self.guard:
            if self.timer:
                self.timer.cancel()
                self.timer = None
            proc, self.proc = self.proc, None
            if proc is not None and proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(timeout=3)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait()
            if self.client:
                self.client.close()
                self.client = None
            if self.folder:
                self.folder.cleanup()
                self.folder = None

    def _load(self):
        c = self.config
        if self.proc and self.proc.poll() is None:
            return
        if not c.server.is_file() or c.server.name not in (
            "llama-server",
            "llama-server.exe",
        ):
            raise Unavailable("Select a verified llama-server executable.")
        verify(c.weights, c.legacy)
        if self.cancelled.is_set():
            raise Unavailable("Cancelled.")
        self.info = system_info()
        if self.info["available_mib"] < (1600 if c.legacy else 3800) + (
            1200 if c.context > 4096 else 0
        ):
            raise Unavailable(
                "Insufficient available memory. Close other applications or use local commands."
            )
        gpu = c.cuda and (self.info["vram_free_mib"] or 0) >= 4500
        if c.cuda and not gpu:
            raise Unavailable(
                "No verified NVIDIA memory headroom. Restart in CPU mode."
            )
        with self.guard:
            if self.cancelled.is_set():
                raise Unavailable("Cancelled.")
            with socket.socket() as sock:
                sock.bind(("127.0.0.1", 0))
                port = sock.getsockname()[1]
            self.folder = tempfile.TemporaryDirectory(prefix="optimus-runtime-")
            keyfile = Path(self.folder.name) / "session.key"
            key = secrets.token_urlsafe(36)
            keyfile.write_text(key, encoding="ascii")
            args = [
                str(c.server.resolve()),
                "-m",
                str(c.weights.resolve()),
                "--host",
                "127.0.0.1",
                "--port",
                str(port),
                "--api-key-file",
                str(keyfile),
                "--offline",
                "--no-webui",
                "--no-slots",
                "--no-warmup",
                "-c",
                str(c.context),
                "-np",
                "1",
                "-t",
                str(self.info["threads"]),
                "-b",
                "128",
                "-ub",
                "128",
                "-ngl",
                "99" if gpu else "0",
                "--jinja",
                "--reasoning-format",
                "deepseek",
                "--no-context-shift",
                "--no-cache-prompt",
                "--repack" if c.repack else "--no-repack",
                "--sleep-idle-seconds",
                "90",
            ]
            env = {
                k: v
                for k, v in os.environ.items()
                if k
                in (
                    "PATH",
                    "HOME",
                    "USERPROFILE",
                    "SystemRoot",
                    "SYSTEMROOT",
                    "TEMP",
                    "TMP",
                    "WINDIR",
                    "CUDA_PATH",
                )
            }
            self.proc = proc = subprocess.Popen(
                args,
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                env=env,
                cwd=self.folder.name,
            )
            self.client = client = httpx.Client(
                base_url=f"http://127.0.0.1:{port}",
                trust_env=False,
                timeout=120,
                headers={"Authorization": "Bearer " + key},
                follow_redirects=False,
            )
        deadline = time.monotonic() + 100
        while time.monotonic() < deadline and not self.cancelled.wait(0.2):
            if proc.poll() is not None:
                break
            try:
                response = client.get("/v1/models", timeout=2)
                if response.status_code == 200 and response.json().get("data"):
                    keyfile.unlink(missing_ok=True)
                    return
            except httpx.HTTPError:
                pass
        raise Unavailable("Local model failed to start or was stopped.")

    def stream(
        self, messages, mode="standard", limit=None, stop=None, structured=False
    ):
        if mode not in BUDGET:
            raise Unavailable("Unknown mode.")
        if not self.busy.acquire(blocking=False):
            raise Unavailable("Model is busy. Try again after the current request.")
        with self.guard:
            if self.timer:
                self.timer.cancel()
            self.cancelled.clear()
        try:
            if stop and stop.is_set():
                raise Unavailable("Stopped.")
            began = time.monotonic()
            self.metrics = {}
            self._load()
            self.metrics["ready_s"] = round(time.monotonic() - began, 3)
            client = self.client
            if not client or self.cancelled.is_set() or (stop and stop.is_set()):
                raise Unavailable("Cancelled.")
            thinking = (
                mode in {"thinking", "research"}
                and not self.config.legacy
                and not structured
            )
            budget = min(
                BUDGET[mode], max(8, limit or BUDGET[mode]), self.config.context // 3
            )
            payload = dict(
                model="local",
                messages=messages,
                stream=True,
                max_tokens=budget,
                seed=42,
                temperature=0.6 if thinking else 0.7,
                top_p=0.95 if thinking else 0.8,
                top_k=20,
                chat_template_kwargs={"enable_thinking": thinking},
                reasoning_budget=min(256, budget // 2) if thinking else 0,
            )
            if structured:
                payload["response_format"] = {"type": "json_object"}
            complete = False
            seen = False
            deadline = time.monotonic() + 180
            with client.stream(
                "POST", "/v1/chat/completions", json=payload
            ) as response:
                if response.status_code != 200:
                    raise Unavailable(
                        "The local model rejected the request. Shorten the context."
                    )
                for line in response.iter_lines():
                    if (
                        self.cancelled.is_set()
                        or (stop and stop.is_set())
                        or time.monotonic() > deadline
                    ):
                        raise Unavailable("Cancelled or time budget reached.")
                    if not line.startswith("data:"):
                        continue
                    data = line[5:].strip()
                    if data == "[DONE]":
                        complete = True
                        break
                    item = json.loads(data)
                    for k in (
                        "prompt_n",
                        "prompt_ms",
                        "predicted_n",
                        "predicted_per_second",
                    ):
                        v = item.get("timings", {}).get(k)
                        if isinstance(v, (float, int)):
                            self.metrics[k] = round(v, 3)
                    choices = item.get("choices", [])
                    if not choices:
                        continue
                    choice = choices[0]
                    content = choice.get("delta", {}).get("content")
                    if content:
                        if not seen:
                            self.metrics["first_answer_s"] = round(
                                time.monotonic() - began, 3
                            )
                        seen = True
                        yield content
                    if choice.get("finish_reason") == "length":
                        raise Unavailable(
                            "Output limit reached. Try a shorter question."
                        )
            if not complete or not seen:
                raise Unavailable("Incomplete or empty generation.")
        except GeneratorExit:
            self.unload()
            raise
        except (
            httpx.HTTPError,
            OSError,
            ValueError,
            KeyError,
            TypeError,
            RuntimeError,
        ) as exc:
            self.unload()
            if isinstance(exc, Unavailable):
                raise
            raise Unavailable("Model interrupted or unavailable.") from None
        finally:
            with self.guard:
                if self.proc:
                    self.timer = threading.Timer(120, self._idle)
                    self.timer.daemon = True
                    self.timer.start()
            self.busy.release()

    def _idle(self):
        if self.busy.acquire(False):
            try:
                self.unload()
            finally:
                self.busy.release()
