"""Build twice from an explicit allowlist and export an unsigned development bundle."""

import argparse
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import tomllib
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def build(out: Path) -> Path:
    subprocess.run(
        [sys.executable, "-m", "hatchling", "build", "-t", "wheel", "-d", str(out)],
        check=True,
        cwd=ROOT,
        env={**os.environ, "SOURCE_DATE_EPOCH": "1704067200"},
    )
    (wheel,) = out.glob("*.whl")
    allowed = {
        str(p.relative_to(ROOT).as_posix())
        for folder in ("backend", "optimus")
        for p in (ROOT / folder).glob("*.py")
    }
    allowed.update(
        {
            "backend/ui/" + name
            for name in ("mark.svg", "client.js", "index.html", "client.css")
        }
    )
    allowed.update(
        {
            "optimus/personality.txt",
            "backend/install_model.py",
            "backend/import_document.py",
        }
    )
    with zipfile.ZipFile(wheel) as package:
        actual = {n for n in package.namelist() if ".dist-info/" not in n}
        if actual != allowed or package.testzip():
            raise RuntimeError(f"Check wheel contents: {actual ^ allowed}")
    return wheel


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    dest = parser.parse_args().output.resolve()
    version = tomllib.loads((ROOT / "pyproject.toml").read_text())["project"]["version"]
    lock = (ROOT / "requirements-linux314.lock").read_bytes()
    parts = [line.split("==") for line in lock.decode().splitlines()]
    inventory = {
        "bomFormat": "CycloneDX",
        "specVersion": "1.5",
        "version": 1,
        "metadata": {
            "component": {
                "type": "application",
                "name": "optimus-local-preview",
                "version": version,
            }
        },
        "components": [
            {
                "type": "library",
                "name": name,
                "version": v,
                "purl": f"pkg:pypi/{name}@{v}",
            }
            for name, v in parts
        ],
    }
    with tempfile.TemporaryDirectory() as folder:
        first = build(Path(folder) / "one")
        second = build(Path(folder) / "two")
        if first.read_bytes() != second.read_bytes():
            raise RuntimeError("Wheel mismatch.")
        files = {
            first.name: first.read_bytes(),
            "requirements-linux314.lock": lock,
            "sbom.json": (json.dumps(inventory, indent=2) + "\n").encode(),
            "INSTALL.md": (ROOT / "docs/next/PACKAGE.md").read_bytes(),
        }
        files["SHA256SUMS"] = "".join(
            f"{hashlib.sha256(data).hexdigest()}  {name}\n"
            for name, data in files.items()
        ).encode()
        with zipfile.ZipFile(dest, "x") as archive:
            for name, data in files.items():
                archive.writestr(zipfile.ZipInfo(name, (2024, 1, 1, 0, 0, 0)), data)
        print(
            files["SHA256SUMS"].decode(),
            hashlib.sha256(dest.read_bytes()).hexdigest(),
            dest.name,
        )


if __name__ == "__main__":
    main()
