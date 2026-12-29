"""Fast rules and an optional, loopback-only Ollama adapter."""

import json
import logging
from http.client import HTTPException
import os
import re
import urllib.request
from pathlib import Path
from .actions import EXTERNAL, TOOLS, Rejected, check_text, step, validate

log = logging.getLogger(__name__)

_prompt = Path(__file__).with_name("personality.txt")
if not _prompt.is_file():
    _prompt = Path(__file__).resolve().parents[1] / "docs/personality.txt"
PERSONALITY = _prompt.read_text(encoding="utf-8")
EXACT = {
    "list tasks": "tasks",
    "tasks": "tasks",
    "my tasks": "tasks",
    "mere tasks": "tasks",
    "کام دکھاؤ": "tasks",
    "list drafts": "drafts",
    "drafts": "drafts",
    "total expenses": "total",
    "kharcha kitna hai": "total",
    "کل خرچ": "total",
    "agenda": "agenda",
    "show week": "last_week",
}
PATTERNS = [
    ("remember", r"(?:remember|yaad rakho)\s+(.+?)\s*=\s*(.+)", ("key", "value")),
    ("recall", r"(?:recall|what is my)\s+(.+?)\??", ("key",)),
    (
        "task",
        r"(?:add (?:a )?task|task|kaam jodo|کام شامل کرو)\s*[: ]\s*(.+)",
        ("text",),
    ),
    ("finish", r"(?:finish|complete)\s+(?:task\s+)?#?(\d+)", ("id",)),
    ("note", r"(?:note|save note|likh lo|نوٹ)\s*[: ]\s*(.+)", ("text",)),
    ("search", r"(?:find notes?|search notes?)\s+(.+)", ("query",)),
    (
        "expense",
        r"(?:expense|spent|kharcha)\s+(?:₹|inr\s*)?(\d+(?:\.\d+)?)\s+(?:on\s+|for\s+)?(.+)",
        ("amount", "text"),
    ),
    ("draft", r"(?:draft|save draft)\s*[: ]\s*(.+)", ("text",)),
]


def rules(command):
    parts = [c.strip() for c in command.split(" && ")]
    plan = []
    for c in parts:
        if EXTERNAL.search(c):
            raise Rejected(
                "External or sensitive action. Complete it in the official app."
            )
        if c.casefold() in EXACT:
            plan.append(step(EXACT[c.casefold()]))
        elif c.casefold() == "prepare my week":
            plan.extend([step("agenda"), step("total"), step("week")])
        else:
            for tool, pattern, fields in PATTERNS:
                match = re.fullmatch(pattern, c, re.I | re.S)
                if match:
                    plan.append(
                        step(
                            tool,
                            **dict(zip(fields, (v.strip() for v in match.groups()))),
                        )
                    )
                    break
            else:
                return None
    return validate(plan)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class Router:
    def __init__(self, fast=None, strong=None):
        self.fast = (
            fast if fast is not None else os.getenv("OPTIMUS_FAST_MODEL", "qwen3:4b")
        )
        self.strong = (
            strong if strong is not None else os.getenv("OPTIMUS_STRONG_MODEL", "")
        )
        self.history = []
        self.http = urllib.request.build_opener(
            urllib.request.ProxyHandler({}), NoRedirect()
        )

    def _models(self, command: str) -> tuple[str, ...]:
        complex_task = re.search(
            r"\b(plan|code|debug|project|explain|compare|analy[sz]e|reason|prove)\b",
            command,
            re.I,
        )
        names = (self.strong, self.fast) if complex_task else (self.fast, self.strong)
        return tuple(dict.fromkeys(name for name in names if name))

    @staticmethod
    def _reply(raw: bytes) -> str:
        if len(raw) > 65536:
            raise ValueError("Oversized model response")
        payload = json.loads(raw)
        if not isinstance(payload, dict) or payload.get("done") is not True:
            raise ValueError("Incomplete model response")
        if payload.get("done_reason") == "length":
            raise ValueError("Model reply truncated")
        message = payload.get("message")
        if not isinstance(message, dict):
            raise ValueError("Missing model message")
        result = message.get("content")
        if not isinstance(result, str) or len(result) > 8000 or not result.strip():
            raise ValueError("Invalid model output")
        if any(ord(c) < 32 and c not in "\n\t\r" for c in result):
            raise ValueError("Invalid control characters")
        return result

    def request(
        self, model: str, messages: list[dict[str, str]], structured: bool
    ) -> str:
        # Ollama supports local and remote-backed names. Require local-only server configuration too.
        if "cloud" in model.casefold() or not re.fullmatch(r"[\w.:/-]{1,120}", model):
            raise Rejected("Configure a local model tag.")
        data = {
            "model": model,
            "messages": messages,
            "stream": False,
            "keep_alive": "5m",
            "think": False,
            "options": {"num_ctx": 4096, "num_predict": 1024, "temperature": 0},
        }
        if structured:
            data["format"] = "json"
        request = urllib.request.Request(
            "http://127.0.0.1:11434/api/chat",
            data=json.dumps(data).encode(),
            headers={"Content-Type": "application/json"},
        )
        with self.http.open(request, timeout=120) as response:
            return self._reply(response.read(65537))

    def _messages(self, command: str, chat: bool) -> list[dict[str, str]]:
        schema = {k: list(spec.fields) for k, spec in TOOLS.items()}
        prompt = (
            PERSONALITY
            if chat
            else (
                'Return exactly {"steps":[{"tool":"...","args":{...}}]}. '
                "Use only these tool names and string fields: "
                + json.dumps(schema)
                + ". Return empty steps for unsupported requests. Never report execution."
            )
        )
        messages = [{"role": "system", "content": prompt}]
        if chat:
            messages.extend(self.history)
        messages.append({"role": "user", "content": command})
        return messages

    def model(self, command: str, chat: bool = False):
        messages = self._messages(command, chat)
        for name in self._models(command):
            try:
                reply = self.request(name, messages, structured=not chat)
                if chat:
                    visible = reply if len(reply) <= 2000 else reply[:1999] + "…"
                    check_text(visible)
                    self.history = (
                        self.history
                        + [messages[-1], {"role": "assistant", "content": visible}]
                    )[-10:]
                    return visible
                obj = json.loads(reply)
                if not isinstance(obj, dict) or set(obj) != {"steps"}:
                    raise ValueError
                return validate(obj["steps"])
            except (ValueError, KeyError, TypeError, OSError, HTTPException) as exc:
                # Never record prompts, provider messages, or the user's model tag.
                log.info("Local model attempt failed (%s)", type(exc).__name__)
        raise Rejected(
            "No local model returned a usable response. Start Ollama and run ollama pull qwen3:4b. Use help for offline commands."
        )
