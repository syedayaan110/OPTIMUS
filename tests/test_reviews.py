from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend import knowledge, perception
from backend.service import Owner, Settings, create_app
from optimus.store import Store


class ReviewTest(TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.owner, self.c = self.client()

    def client(self, workspace="personal", **flags):
        settings = Settings(self.root, workspace=workspace, **flags)
        owner = Owner(settings, "test project on loopback")
        app = create_app(owner)
        knowledge.attach(app, owner)
        perception.attach(app, owner)
        client = TestClient(
            app,
            base_url=settings.endpoint,
            headers={"Authorization": "Bearer " + owner.key},
        )
        self.addCleanup(client.close)
        return owner, client

    def plan(self, text="task Test && expense 15 tea"):
        r = self.c.post("/command", json={"text": text})
        self.assertEqual(r.status_code, 200, r.text)
        return {"plan_id": r.json()["plan_id"]}

    def test_changed_data_or_handle(self):
        request = self.plan()
        self.assertEqual(
            self.c.post(
                "/approve", json={**request, "text": "task different"}
            ).status_code,
            422,
        )
        other = self.plan("task Updated")
        self.assertTrue(self.c.post("/approve", json=other).json()["ok"])
        stale = self.c.post("/approve", json=request).json()
        self.assertFalse(stale["ok"])
        self.assertEqual(stale["receipt"]["status"], "stale")
        with self.owner.vault() as store:
            self.assertEqual(store.read()["expenses"], [])

    def test_concurrent_duplicate_and_receipt_after_restart(self):
        request = self.plan()
        with ThreadPoolExecutor(max_workers=2) as pool:
            replies = list(
                pool.map(
                    lambda _: self.c.post("/approve", json=request).json(), range(2)
                )
            )
        self.assertEqual(sorted(r["replayed"] for r in replies), [False, True])
        owner, c = self.client()
        self.assertEqual(c.post("/receipt", json=request).json()["status"], "verified")
        self.assertTrue(c.post("/approve", json=request).json()["replayed"])
        with owner.vault() as store:
            self.assertEqual(len(store.read()["expenses"]), 1)
            self.assertEqual(len(store.read()["tasks"]), 1)

    def test_cancel_expire_and_stop(self):
        plan = self.plan()
        self.assertEqual(
            self.c.post("/cancel", json=plan).json()["receipt"]["status"], "cancelled"
        )
        self.assertFalse(self.c.post("/approve", json=plan).json()["ok"])
        plan = self.plan()
        review = self.owner.plans.pending[plan["plan_id"]]
        with patch("backend.plans.time.monotonic", return_value=review.until + 1):
            self.owner.plans.purge()
        self.assertEqual(self.c.post("/approve", json=plan).status_code, 409)
        plan = self.plan()
        self.c.post("/stop")
        self.assertEqual(self.c.post("/approve", json=plan).status_code, 423)
        self.c.post("/resume")
        self.assertEqual(self.c.post("/approve", json=plan).status_code, 409)
        with self.owner.vault() as store:
            self.assertFalse(store.read()["expenses"])

    def test_interrupted_before_commit(self):
        plan = self.plan()
        original = Store.write

        def interrupted(db, state):
            original(db, state)
            self.owner.cancel.set()

        with patch.object(Store, "write", interrupted):
            self.assertEqual(self.c.post("/approve", json=plan).status_code, 423)
        with self.owner.vault() as store:
            self.assertFalse(store.read()["expenses"])
        self.assertEqual(self.c.post("/receipt", json=plan).status_code, 404)

    def test_revoke_and_restart(self):
        plan = self.plan()
        self.owner.jobs.extend([float("inf")] * 90)
        self.assertEqual(self.c.post("/revoke").status_code, 200)
        self.assertIsNone(self.owner._unlocked)
        for route in ("/approve", "/resume", "/receipt"):
            self.assertEqual(self.c.post(route, json=plan).status_code, 401)
        owner, c = self.client()
        self.assertTrue(owner.cancel.is_set())
        c.post("/resume")
        self.assertEqual(c.post("/approve", json=plan).status_code, 409)

    def test_workspaces_and_restrictions(self):
        other, c = self.client("academic", web=False, capture=False)
        self.assertIn("camera=()", c.get("/").headers["permissions-policy"])
        self.assertEqual(c.get("/workspace").json()["name"], "academic")
        with patch("backend.knowledge.public_hits") as fetch:
            self.assertEqual(
                c.post(
                    "/research",
                    json={"text": "physics", "online": True, "consent": "physics"},
                ).status_code,
                403,
            )
            fetch.assert_not_called()
        self.assertEqual(
            c.post("/perceive", json={"kind": "voice", "payload": "AAAA"}).status_code,
            403,
        )
        plan = self.plan("note Private label")
        self.assertEqual(c.post("/approve", json=plan).status_code, 409)
        self.c.post("/approve", json=plan)
        self.c.post("/sources", json={"name": "Example", "body": "Private label"})
        self.assertEqual(c.get("/sources").json(), [])
        self.assertEqual(c.post("/receipt", json=plan).status_code, 404)
        with other.vault() as db:
            self.assertEqual(db.read()["notes"], [])
            self.assertEqual(db.logs(), [])
        for name in ("../bad", "Academic"):
            with self.assertRaises(ValueError):
                Settings(self.root, workspace=name)

    def test_workflow_receipt_is_minimal(self):
        result = self.c.post(
            "/command", json={"text": "task Personal wording && prepare my week"}
        ).json()
        self.assertEqual(
            [s["tool"] for s in result["steps"]], ["task", "agenda", "total", "week"]
        )
        self.assertTrue(all(s["tier"] == "GREEN" for s in result["steps"]))
        decision = self.c.post("/approve", json={"plan_id": result["plan_id"]}).json()
        self.assertEqual(decision["result"], result["result"])
        self.assertNotIn("Personal wording", self.c.get("/activity").text)
        self.assertNotIn(
            b"Personal wording", (self.root / "brain.sqlite3").read_bytes()
        )

    def test_bound_unlock(self):
        other, _ = self.client("development")
        with self.assertRaisesRegex(ValueError, "identity"):
            Store(other.settings.home, unlocked=self.owner._unlocked)
        with patch(
            "optimus.store.Scrypt.derive",
            side_effect=AssertionError("Repeated derivation"),
        ):
            self.assertTrue(self.c.post("/approve", json=self.plan()).json()["ok"])
