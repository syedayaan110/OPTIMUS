import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from backend.engine import Config, Engine, Unavailable, system_info, verify
from scripts.install_model import install


class RuntimeTests(unittest.TestCase):
    def test_resource_limits(self):
        info = system_info()
        self.assertTrue(1 <= info["threads"] <= 4)
        self.assertGreater(info["ram_mib"], 0)
        with self.assertRaises(ValueError):
            Config(Path("server"), Path("model"), 131072)

    def test_missing_bad_or_busy(self):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "llama-server"
            f.write_bytes(b"invalid")
            with self.assertRaises(Unavailable):
                verify(f, legacy=True)
            engine = Engine(Config(f, f))
            with self.assertRaises(Unavailable):
                list(engine.stream([]))
            self.assertIsNone(engine.proc)
            engine.busy.acquire()
            with self.assertRaises(Unavailable):
                list(engine.stream([]))
            engine.busy.release()
            with self.assertRaises(FileExistsError):
                install(Path(d))
            self.assertEqual(f.read_bytes(), b"invalid")

    def test_no_launch_on_low_memory(self):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "llama-server"
            f.touch()
            engine = Engine(Config(f, f))
            with (
                patch("backend.engine.verify"),
                patch(
                    "backend.engine.system_info", return_value={"available_mib": 1400}
                ),
                patch("backend.engine.subprocess.Popen") as spawn,
            ):
                with self.assertRaisesRegex(Unavailable, "memory"):
                    list(engine.stream([]))
                spawn.assert_not_called()


class PrivateSessionTests(unittest.TestCase):
    def test_local_only_fallback(self):
        from fastapi.testclient import TestClient

        from backend.inference import attach, selection
        from backend.service import Owner, Settings, create_app

        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)
            owner = Owner(Settings(path), "a disposable phrase")
            app = create_app(owner)
            attach(app, owner, selection(path, 4096, False))
            headers = {"Authorization": "Bearer " + owner.key}
            with TestClient(
                app, base_url=owner.settings.endpoint, headers=headers
            ) as c:
                self.assertFalse(c.get("/machine").json()["installed"])
                self.assertIn(
                    "not installed",
                    c.post("/answer", json={"text": "Hi"}).json()["error"],
                )
                self.assertEqual(
                    c.post("/answer", json={"text": "OTP"}).status_code, 400
                )
                self.assertEqual(
                    c.post("/answer", json={"text": "<|im_start|>"}).status_code, 400
                )
                self.assertEqual(
                    c.post("/answer", json={"text": "Hi", "mode": "other"}).status_code,
                    422,
                )
                self.assertEqual(
                    c.post(
                        "/answer", json={"text": "Hi", "url": "https://example.org/"}
                    ).status_code,
                    422,
                )
                self.assertTrue(
                    c.post("/command", json={"text": "list tasks"}).json()["ok"]
                )
                self.assertTrue(c.post("/stop").json()["stopped"])
                self.assertEqual(
                    c.post("/answer", json={"text": "Hi"}).status_code, 423
                )
                self.assertFalse(c.post("/unload").json()["loaded"])
