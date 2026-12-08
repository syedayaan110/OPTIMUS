"""Explicit user-invoked downloads. Validate archive paths and publish atomically."""
import os
import shutil
import tempfile
import urllib.request
import zipfile
from pathlib import Path
from huggingface_hub import snapshot_download

def install():
    root = Path("models").resolve()
    root.mkdir(exist_ok=True)
    whisper = root / "whisper-small"
    snapshot_download("Systran/faster-whisper-small", local_dir=whisper,
        allow_patterns=["config.json", "model.bin", "tokenizer.json", "vocabulary.*", "preprocessor_config.json"])
    name = "vosk-model-small-en-us-0.15"
    if (root / name / "am/final.mdl").is_file():
        return
    with tempfile.TemporaryDirectory(dir=root) as tmp:
        work = Path(tmp)
        archive = work / "model.zip"
        url = "https://alphacephei.com/vosk/models/" + name + ".zip"
        with urllib.request.urlopen(url, timeout=60) as source, archive.open("wb") as target:
            shutil.copyfileobj(source, target)
        with zipfile.ZipFile(archive) as packed:
            if sum(e.file_size for e in packed.infolist()) > 300_000_000:
                raise ValueError("Unexpected wake model size")
            for entry in packed.infolist():
                parts = Path(entry.filename).parts
                if not parts or parts[0] != name or not (work / entry.filename).resolve().is_relative_to(work / name):
                    raise ValueError("Unexpected wake model archive layout")
            packed.extractall(work)
        if not (work / name / "am/final.mdl").is_file():
            raise ValueError("Wake model missing acoustic data")
        os.rename(work / name, root / name)

if __name__ == "__main__":
    install()
