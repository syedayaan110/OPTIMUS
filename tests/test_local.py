import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from fastapi.testclient import TestClient

from backend.service import Owner, Settings, create_app


class LocalTest(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name)
        self.settings = Settings(self.path)
        self.phrase = "only a disposable test phrase"
        self.restart()

    def restart(self):
        self.owner = Owner(self.settings, self.phrase)
        self.client = TestClient(
            create_app(self.owner), base_url=self.settings.endpoint
        )
        self.addCleanup(self.client.close)
        self.headers = {"Authorization": "Bearer " + self.owner.key}

    def cmd(self, text, **extra):
        return self.client.post(
            "/command", headers=self.headers, json={"text": text, **extra}
        )

    def approve(self, text):
        plan = self.cmd(text).json()
        self.assertTrue(
            self.client.post(
                "/approve", headers=self.headers, json={"plan_id": plan["plan_id"]}
            ).json()["ok"]
        )

    def test_authentication_and_origin(self):
        self.assertEqual(self.client.get("/health").status_code, 200)
        self.assertEqual(self.client.get("/activity").status_code, 401)
        for k, v in [
            ("origin", "https://bad.example"),
            ("host", "bad.example"),
            ("sec-fetch-site", "cross-site"),
        ]:
            self.assertEqual(
                self.client.get(
                    "/activity", headers={**self.headers, k: v}
                ).status_code,
                403,
            )
        self.assertEqual(self.cmd("task study", approve=True).status_code, 422)
        self.assertEqual(self.cmd("x" * 2001).status_code, 422)

    def test_preview_restart_undo(self):
        self.assertTrue(self.cmd("task discrete mathematics").json()["preview"])
        self.assertNotIn("discrete", self.cmd("list tasks").text)
        self.assertEqual(self.cmd("task rejected", preview=False).status_code, 400)
        self.approve("task discrete mathematics && expense 45 tea")
        self.assertEqual(self.cmd("expense 90 meal && finish 57").status_code, 400)
        prior = self.headers
        self.restart()
        self.assertEqual(self.client.get("/activity", headers=prior).status_code, 401)
        self.assertIn("discrete", self.cmd("list tasks").text)
        self.assertNotIn(b"discrete", (self.path / "brain.sqlite3").read_bytes())
        self.assertNotIn(
            "discrete", self.client.get("/activity", headers=self.headers).text
        )
        self.approve("undo")
        self.assertNotIn("discrete", self.cmd("list tasks").text)

    def test_stop_and_refusal(self):
        for s in [
            "send a message",
            "note password",
            "invent a new tool",
            "ask something",
        ]:
            self.assertEqual(self.cmd(s, preview=False).status_code, 400)
        self.client.post("/stop", headers=self.headers)
        self.restart()
        self.assertEqual(self.cmd("task X").status_code, 423)
        self.client.post("/resume", headers=self.headers)
        self.assertEqual(self.cmd("task X").status_code, 200)

    def test_rate_and_stop(self):
        for _ in range(90):
            self.assertEqual(self.cmd("x", extra="bad").status_code, 422)
        self.assertEqual(self.cmd("x").status_code, 429)
        self.assertEqual(
            self.client.post("/stop", headers=self.headers).status_code, 200
        )
