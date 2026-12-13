"""Fetch only the Vosk small English model. The same digest is pinned by the Android build."""

import hashlib
import tempfile
import urllib.request
from pathlib import Path
from zipfile import ZipFile

NAME = "vosk-model-small-en-us-0.15"
SHA = "30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498"


def main():
    root = Path.home() / "OptimusModels"
    root.mkdir(exist_ok=True)
    if (root / NAME).exists():
        raise SystemExit("Destination already exists. No changes made.")
    with tempfile.TemporaryDirectory(dir=root) as work:
        archive = Path(work) / "voice.zip"
        with (
            urllib.request.urlopen(
                "https://alphacephei.com/vosk/models/" + NAME + ".zip", timeout=100
            ) as r,
            archive.open("xb") as f,
        ):
            while block := r.read(1024**2):
                f.write(block)
                if f.tell() > 48 * 1024**2:
                    raise SystemExit("Oversized download.")
        with archive.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != SHA:
                raise SystemExit("Voice download digest mismatch.")
        with ZipFile(archive) as z:
            z.extractall(work)
        (Path(work) / NAME).rename(root / NAME)
    print("Offline English speech model installed.")


if __name__ == "__main__":
    main()
