"""Redaction of secrets before anything is logged, stored or shown to a model."""
from __future__ import annotations

import re

_PATTERNS = [
    (re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----.*?-----END [A-Z ]*PRIVATE KEY-----", re.S), "[REDACTED_PRIVATE_KEY]"),
    (re.compile(r"\b(?:sk|rk|pk)-[A-Za-z0-9_\-]{16,}"), "[REDACTED_KEY]"),
    (re.compile(r"\bgsk_[A-Za-z0-9]{20,}"), "[REDACTED_KEY]"),
    (re.compile(r"\bAIza[0-9A-Za-z_\-]{30,}"), "[REDACTED_KEY]"),
    (re.compile(r"\bgh[pousr]_[A-Za-z0-9]{30,}"), "[REDACTED_KEY]"),
    (re.compile(r"\bAKIA[0-9A-Z]{16}\b"), "[REDACTED_KEY]"),
    (re.compile(r"(?i)\bbearer\s+[A-Za-z0-9._\-]{16,}"), "Bearer [REDACTED]"),
    (re.compile(r"(?i)\b(password|passwd|pwd|passphrase|secret|token|api[_ -]?key|otp|pin)\s*(?:is|[:=])\s*\S+"), r"\1=[REDACTED]"),
    (re.compile(r"\b[A-Z]{5}[0-9]{4}[A-Z]\b"), "[REDACTED_PAN]"),                  # Indian PAN
]
_AADHAAR = re.compile(r"(?<!\d)(?<!\d[ -])\d{4}[ ]?\d{4}[ ]?\d{4}(?![ -]?\d)")                  # Aadhaar-like 12 digits
_CARD = re.compile(r"\b(?:\d[ -]?){13,19}\b")


def _luhn(digits: str) -> bool:
    total, alt = 0, False
    for ch in reversed(digits):
        d = int(ch)
        if alt:
            d *= 2
            if d > 9:
                d -= 9
        total += d
        alt = not alt
    return total % 10 == 0


def redact(text: str) -> str:
    if not text:
        return text
    for rx, repl in _PATTERNS:
        text = rx.sub(repl, text)

    def card(m: re.Match) -> str:
        digits = re.sub(r"\D", "", m.group(0))
        return "[REDACTED_CARD]" if 13 <= len(digits) <= 19 and _luhn(digits) else m.group(0)

    text = _CARD.sub(card, text)               # cards first (Luhn), so a 16-digit card is not half-eaten
    return _AADHAAR.sub("[REDACTED_ID]", text)


def looks_secret(text: str) -> bool:
    return redact(text) != text


def redact_obj(obj, max_str: int = 2000):
    """Recursively redact (and length-cap) strings inside JSON-like data."""
    if isinstance(obj, str):
        s = redact(obj)
        return s if len(s) <= max_str else s[:max_str] + f"...[+{len(s) - max_str} chars]"
    if isinstance(obj, dict):
        return {k: redact_obj(v, max_str) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [redact_obj(v, max_str) for v in obj]
    return obj
