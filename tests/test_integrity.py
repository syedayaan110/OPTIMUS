import tempfile
import unittest
import uuid

from optimus.store import Store


class IntegrityTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = temp.name
        self.phrase = "synthetic vault example"
        self.store = Store(self.path, self.phrase)
        self.addCleanup(self.store.close)
        self.db = self.store.db

    def event(self):
        self.store.log(status="ok", route="test", tools=[])

    def test_bridge_and_reopen(self):
        trace = uuid.uuid4().hex
        previous = self.store.pack(trace, {"trace": trace, "status": "legacy"})
        self.db.execute("INSERT INTO audit(id,v) VALUES (?,?)", (trace, previous))
        self.event()
        self.assertEqual(self.store.verify_audit(), 2)
        self.assertEqual(
            self.db.execute("SELECT v FROM audit WHERE seq=1").fetchone()[0], previous
        )
        other = Store(self.path, self.phrase)
        self.addCleanup(other.close)
        self.assertEqual([e["status"] for e in other.logs()], ["ok", "legacy"])

    def test_order_and_removal(self):
        self.event()
        self.event()
        self.event()
        for change in [
            "DELETE FROM audit WHERE seq=1",
            "DELETE FROM audit WHERE seq=3",
            "UPDATE audit SET seq=0 WHERE seq=1",
            "UPDATE audit SET v=x'00' WHERE seq=1",
            "DELETE FROM vault WHERE k='audit-head'",
        ]:
            with (
                self.subTest(change=change),
                self.assertRaises(ValueError),
                self.store.transaction(),
            ):
                self.db.execute(change)
                self.store.logs()
        self.assertEqual(self.store.verify_audit(), 3)

    def test_missing_key_never_reinitializes(self):
        self.event()
        old = self.db.execute("SELECT v FROM vault WHERE k='state'").fetchone()
        self.db.execute("DELETE FROM vault WHERE k='key'")
        with self.assertRaisesRegex(ValueError, "metadata"):
            Store(self.path, self.phrase)
        self.assertEqual(
            old, self.db.execute("SELECT v FROM vault WHERE k='state'").fetchone()
        )

    def test_rollback_includes_checkpoint(self):
        self.event()
        with self.assertRaises(RuntimeError), self.store.transaction():
            self.event()
            raise RuntimeError("interrupted")
        self.assertEqual(self.store.verify_audit(), 1)
