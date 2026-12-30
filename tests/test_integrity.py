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

    def test_session_only_reopens_the_original_vault(self):
        self.event()
        key = self.store.session_key
        reopened = Store(self.path, unlocked=key)
        self.addCleanup(reopened.close)
        self.assertEqual(reopened.verify_audit(), 1)
        with tempfile.TemporaryDirectory() as other:
            with self.assertRaisesRegex(ValueError, "missing"):
                Store(other, unlocked=key)
            with self.assertRaisesRegex(ValueError, "matching passphrase"):
                Store(other, "short")
            different = Store(other, self.phrase)
            different.close()
            with self.assertRaisesRegex(ValueError, "identity changed"):
                Store(other, unlocked=key)

    def test_unknown_vault_format_stops_reopen(self):
        self.db.execute("UPDATE vault SET v=? WHERE k='key'", ('{"mode":"other"}',))
        with self.assertRaisesRegex(ValueError, "Unknown vault format"):
            Store(self.path, self.phrase)


class ActionIntegrityTest(unittest.TestCase):
    def test_closed_registry_and_input_limits(self):
        from optimus.actions import Rejected, step, validate

        for plan in (
            [],
            [step("tasks")] * 9,
            [{"tool": "tasks"}],
            [step("unknown")],
            [step("task", text="read", extra="unexpected")],
            [step("note", text="")],
            [step("note", text="a" * 2001)],
            [step("note", text="line\x00break")],
            [step("expense", text="tea", amount="-3")],
            [step("expense", text="tea", amount="0.00")],
            [step("finish", id="0")],
        ):
            with self.subTest(plan=plan), self.assertRaises(Rejected):
                validate(plan)
        self.assertEqual(len(validate([step("tasks")] * 8)), 8)

    def test_rejected_operations_and_week_capacity(self):
        from optimus.actions import Rejected, apply, step

        state = {"tasks": [], "profile": {"study start": "23:45"}}
        for action in (
            step("finish", id="1"),
            step("week"),
            step("recall", key="unavailable"),
            step("unknown"),
        ):
            with self.subTest(action=action), self.assertRaises(Rejected):
                apply(state, action)
        self.assertIn("No weekly plan", apply(state, step("last_week")))
        self.assertEqual(state["tasks"], [])
        state["profile"]["study start"] = "00:00"
        self.assertIn("No pending tasks", apply(state, step("week")))
        for i in range(16):
            apply(state, step("task", text=f"Unit {i + 1}"))
        apply(state, step("finish", id="1"))
        plan = apply(state, step("week"))
        self.assertIn("Block 14: #15 Unit 15", plan)
        self.assertTrue(plan.endswith("Backlog: #16 Unit 16"))
        self.assertNotIn("#1 Unit 1", plan)
        self.assertEqual(apply(state, step("last_week")), plan)

    def test_interactive_consent_is_explicit_and_store_closes(self):
        from unittest.mock import patch
        from optimus import __main__ as cli

        def execute(command, dry, approve):
            self.assertEqual(command, "list tasks")
            self.assertFalse(dry)
            accepted = approve([{"tool": "tasks", "args": {}}])
            return accepted, "test response"

        for tty, answer, code in ((False, "y", 2), (True, "", 2), (True, "Y", 0)):
            with (
                self.subTest(tty=tty, answer=answer),
                patch.object(cli, "Store") as store,
                patch.object(cli, "Assistant") as agent,
                patch.object(cli.sys, "argv", ["optimus", "--command", "list tasks"]),
                patch.object(cli.sys.stdin, "isatty", return_value=tty),
                patch("builtins.input", return_value=answer) as prompt,
                patch("builtins.print"),
            ):
                agent.return_value.run.side_effect = execute
                self.assertEqual(cli.main(), code)
                self.assertEqual(prompt.called, tty)
                store.return_value.close.assert_called_once_with()
