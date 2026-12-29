"""Explicit download of pinned desktop assets. No execution, no replacement of user files."""

import argparse
import hashlib
import platform
import shutil
import tarfile
import tempfile
import zipfile
from pathlib import Path
from urllib.request import urlopen

from backend.engine import DIGEST, NAME, SIZE, URL, verify

RUNTIME = {
    "Linux": (
        "ubuntu-x64.tar.gz",
        23947989,
        "9dfd06783e12d2d03db426fa77497f380acea847b8b3ce1c24b9d6b11b401e9b",
    ),
    "Windows": (
        "win-cpu-x64.zip",
        25741203,
        "5d91f747a77f5418ba825ec7f6b7a51c31fdbada720a51ad6ba3c3982525fbef",
    ),
}


def download(url, target, size, expected):
    digest = hashlib.sha256()
    written = 0
    with target.open("xb") as out, urlopen(url, timeout=100) as src:
        if not src.geturl().startswith("https://"):
            raise ValueError("HTTPS required.")
        while part := src.read(1024 * 1024):
            written += len(part)
            if written > size:
                raise ValueError("Unexpected download length.")
            out.write(part)
            digest.update(part)
            if written % (128 * 1024**2) == 0:
                print(f"{written // 1048576} MiB downloaded", flush=True)
    if written != size or digest.hexdigest() != expected:
        raise ValueError("Verification failed. Nothing installed.")


def install(root, fetch=download):
    system = platform.system()
    if system not in RUNTIME or platform.machine().lower() not in ("amd64", "x86_64"):
        raise ValueError("The verified CPU bundle is for Windows or Linux x64.")
    root = root.expanduser().absolute()
    root.parent.mkdir(parents=True, exist_ok=True)
    if root.exists() or root.is_symlink():
        raise FileExistsError(
            "Choose an unused directory. Existing installations are never overwritten."
        )
    if shutil.disk_usage(root.parent).free < SIZE + 300 * 1024**2:
        raise ValueError("Allow at least 2.8 GB free.")
    suffix, size, digest = RUNTIME[system]
    url = (
        "https://github.com/ggml-org/llama.cpp/releases/download/b13171/llama-b13171-bin-"
        + suffix
    )
    with tempfile.TemporaryDirectory(dir=root.parent) as tmp:
        work = Path(tmp)
        package = work / "runtime"
        staged = work / "staged"
        staged.mkdir()
        fetch(url, package, size, digest)
        if system == "Linux":
            with tarfile.open(package) as archive:
                archive.extractall(staged, filter="data")
        else:
            with zipfile.ZipFile(package) as archive:
                archive.extractall(staged)
        binary = "llama-server.exe" if system == "Windows" else "llama-server"
        servers = list(staged.rglob(binary))
        if len(servers) != 1:
            raise ValueError("Invalid runtime layout.")
        fetch(URL, staged / NAME, SIZE, DIGEST)
        verify(staged / NAME)
        print("Server", root / servers[0].relative_to(staged))
        print("Weights", root / NAME)
        if root.exists():
            raise FileExistsError("Destination already exists.")
        staged.rename(root)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument(
        "folder",
        type=Path,
        nargs="?",
        default=Path.home() / "OptimusModels" / "qwen3-4b",
    )
    install(ap.parse_args().folder)
