import json
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from backend.service import Owner, Settings, create_app


class Contracts(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        settings = Settings(Path(temp.name))
        self.owner = Owner(settings, "test workflow sample")
        self.c = TestClient(
            create_app(self.owner),
            base_url=settings.endpoint,
            headers={"Authorization": "Bearer " + self.owner.key},
        )
        self.addCleanup(self.c.close)
        self.sample = json.loads(
            (Path(__file__).parents[1] / "examples" / "revision.json").read_text()
        )

    def test_registry_and_review(self):
        tools = self.c.get("/tools").json()["tools"]
        self.assertEqual(len(tools), 14)
        self.assertTrue(all(t["tier"] == "GREEN" for t in tools.values()))
        proposal = self.c.post("/workflow", json=self.sample).json()
        with self.owner.vault() as db:
            self.assertEqual(db.read()["tasks"], [])
        result = self.c.post("/approve", json={"plan_id": proposal["plan_id"]}).json()
        self.assertEqual(result["receipt"]["tools"], self.sample["permissions"])
        self.assertTrue(result["ok"])

    def test_denied_manifests(self):
        for extra in [
            dict(api="optimus.workflow/2"),
            dict(version="latest"),
            dict(code="untrusted"),
            dict(permissions=["task"]),
            dict(permissions=self.sample["permissions"] + ["note"]),
            dict(commands=["task sample && expense 10 lunch"]),
            dict(commands=["prepare my week"] * 3),
            dict(commands=["send a message"]),
            dict(commands=["undo"]),
        ]:
            with self.subTest(fields=extra):
                self.assertIn(
                    self.c.post("/workflow", json={**self.sample, **extra}).status_code,
                    [400, 422],
                )
        self.assertFalse(self.owner.plans.pending)
        with self.owner.vault() as db:
            self.assertEqual(db.read()["tasks"], [])
