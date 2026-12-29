"""Check tracked project files for common accidental disclosures. Never print matches."""

import re
import subprocess
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FORBIDDEN = {
    ".key",
    ".pem",
    ".keystore",
    ".p12",
    ".pfx",
    ".jks",
    ".env",
    ".sqlite",
    ".sqlite3",
    ".gguf",
    ".safetensors",
    ".apk",
    ".exe",
    ".aab",
}
PATTERNS = [
    rb"-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----",
    rb"\b(?:gh[pousr]_|github_pat_|sk-(?:proj-)?|vck_)[A-Za-z0-9_-]{24,}",
    rb"\bAKIA[A-Z0-9]{16}\b",
    rb'(?i)\b(?:api[_-]?key|access[_-]?token|client[_-]?secret)\s*[:=]\s*["\x27][a-z0-9._+/=-]{20,}["\x27]',
]


def inspect(path: Path, raw: bytes) -> bool:
    if (
        path.suffix.lower() in FORBIDDEN
        or path.name == ".env"
        or path.name.startswith(".env.")
    ):
        return False
    if path.suffix.lower() == ".png":
        # Verify the web icons and guide screenshots before allowing binary data.
        if not raw.startswith(b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"):
            return False
        pos = 8
        image = False
        while pos + 12 <= len(raw):
            end = pos + 8 + int.from_bytes(raw[pos : pos + 4], "big")
            if end + 4 > len(raw):
                return False
            chunk = raw[pos + 4 : end]
            if zlib.crc32(chunk) != int.from_bytes(raw[end : end + 4], "big"):
                return False
            if any(re.search(pattern, chunk[4:]) for pattern in PATTERNS):
                return False
            pos = end + 4
            if chunk[:4] == b"IDAT":
                image = True
            if chunk[:4] == b"IEND":
                return image and chunk == b"IEND" and pos == len(raw)
        return False
    elif b"\x00" in raw[:8192]:
        return path.suffix.lower() in {".webp", ".woff2"}
    return not any(re.search(pattern, raw) for pattern in PATTERNS)


def main() -> None:
    tracked = (
        subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT)
        .decode()
        .rstrip("\0")
        .split("\0")
    )
    bad = []
    for name in tracked:
        path = ROOT / name
        if (
            path.is_symlink()
            or not path.is_file()
            or not inspect(path, path.read_bytes())
        ):
            bad.append(name)
    if bad:
        raise SystemExit(
            f"Review {len(bad)} tracked files before sharing. No content printed."
        )
    print(
        f"Checked {len(tracked)} working files for known key formats and private artifacts."
    )


if __name__ == "__main__":
    main()
