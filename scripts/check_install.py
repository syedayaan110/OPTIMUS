"""Linux installation smoke test. Run from outside the source tree in the clean venv."""

import json
import os
import secrets
import select
import shutil
import socket
import subprocess
import tempfile
import time
import urllib.request
from pathlib import Path


def main() -> None:
    entry = shutil.which("optimus-local")
    if not entry:
        raise RuntimeError("Activate the environment containing the installed wheel.")
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    with tempfile.TemporaryDirectory() as tmp:
        master, slave = os.openpty()
        proc = subprocess.Popen(
            [
                entry,
                "--port",
                str(port),
                "--workspace",
                "academic",
                "--offline",
                "--no-capture",
            ],
            stdin=slave,
            stdout=slave,
            stderr=slave,
            start_new_session=True,
            cwd=tmp,
            env={**os.environ, "HOME": tmp, "PYTHONPATH": ""},
        )
        os.close(slave)

        def wait_for(marker: bytes) -> bytes:
            collected = b""
            until = time.monotonic() + 15
            while marker not in collected:
                if time.monotonic() > until or proc.poll() is not None:
                    raise RuntimeError("Installed service failed startup.")
                if select.select([master], [], [], 0.25)[0]:
                    collected += os.read(master, 4096)
            return collected

        try:
            phrase = secrets.token_urlsafe(24).encode() + b"\n"
            wait_for(b"new vault): ")
            os.write(master, phrase)
            wait_for(b"Repeat passphrase: ")
            os.write(master, phrase)
            output = wait_for(b"terminal private) ")
            if not output.endswith(b"\n"):
                output += wait_for(b"\n")
            key = (
                output.split(b"terminal private) ")[-1].splitlines()[0].strip().decode()
            )
            opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
            url = f"http://127.0.0.1:{port}"

            def call(path: str, body: dict | None = None) -> dict:
                request = urllib.request.Request(
                    url + path,
                    data=json.dumps(body).encode() if body is not None else None,
                    headers={
                        "Authorization": "Bearer " + key,
                        "Content-Type": "application/json",
                    },
                )
                with opener.open(request, timeout=8) as result:
                    return json.load(result)

            for _ in range(60):
                try:
                    call("/health")
                    break
                except OSError:
                    time.sleep(0.1)
            assert call("/workspace") == dict(
                name="academic", web=False, capture=False, stopped=False
            )
            with opener.open(url + "/client.js", timeout=5) as response:
                assert b"receipt" in response.read()
            draft = call("/command", {"text": "task Review && expense 45 tea"})
            handle = {"plan_id": draft["plan_id"]}
            assert call("/approve", handle)["receipt"]["status"] == "verified"
            assert call("/approve", handle)["replayed"]
            assert "45.00" in call("/command", {"text": "total expenses"})["result"]
            assert call(
                "/approve", {"plan_id": call("/command", {"text": "undo"})["plan_id"]}
            )["ok"]
            assert "₹0.00" in call("/command", {"text": "total expenses"})["result"]
            assert call("/revoke", {})["revoked"]
            assert (Path(tmp) / "OptimusLocal/workspaces/academic/STOPPED").is_file()
            print(
                "Installed CLI, local UI asset, restricted workspace, approval, replay, undo and revocation passed."
            )
        finally:
            if proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(timeout=6)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait()
            os.close(master)


if __name__ == "__main__":
    main()
