import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

from desktop.__main__ import Desk
from desktop.plugins import CAPS, article, execute
from desktop.reader import plain_article
from desktop.files import inventory
from optimus.actions import Rejected
from optimus.core import Assistant
from optimus.router import Router
from optimus.store import Store

class DesktopTest(unittest.TestCase):
    def test_capability_policy(self):
        for name, cap in CAPS.items():
            self.assertIn(cap.tier, {"GREEN", "YELLOW"})
            self.assertIn("preview", execute(name, dry=True)[1])
            if cap.tier == "YELLOW":
                with self.assertRaises(Rejected):
                    execute(name)
        for invalid in ["pay 500", "send email", "python -c print(1)", "open https://localhost/"]:
            with self.assertRaises(Rejected):
                execute(invalid, approved=True)

    @unittest.skipUnless(os.name == "nt", "Windows device gate exercises installed Chromium")
    def test_browser_live_engine_offline_html(self):
        page = '<title>Lesson</title><main>Lists are mutable.</main><script>document.querySelector("main").remove()</script>'
        self.assertEqual(article(page), "Lesson\nLists are mutable.")

    def test_low_power_reader(self):
        self.assertEqual(plain_article("<title>A</title><main>Read <b>this</b><script>ignored</script></main>"), "A\nRead this")

    def test_reader_with_fetch_fixture(self):
        import io
        from email.message import Message
        msg = Message()
        msg["Content-Type"] = "text/html; charset=utf-8"
        reply = io.BytesIO(b"<title>Fixture</title><article>Known source text</article>")
        reply.headers = msg
        with patch("desktop.plugins.urllib.request.build_opener") as builder:
            builder.return_value.open.return_value = reply
            kind, output = execute("read python docs", approved=True)
            self.assertEqual(kind, "text")
            self.assertIn("Known source text", output)
            self.assertIn("Source: https://docs.python.org/", output)
            self.assertEqual(builder.return_value.open.call_count, 1)

    def test_workspace_duplicate_scan(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name, contents in [("a.txt","one"),("b.txt","one"),("c.txt","two")]:
                (root / name).write_text(contents)
            self.assertEqual(inventory(root, duplicates=True), "a.txt = b.txt")
            self.assertIn("c.txt", inventory(root))
            self.assertEqual(sorted(p.name for p in root.iterdir()), ["a.txt","b.txt","c.txt"])

    def test_latched_cli_and_restart(self):
        with tempfile.TemporaryDirectory() as path:
            store = Store(path, "test vault passphrase")
            try:
                Path(path, "STOPPED").touch()
                ok, text = Assistant(store, Router("", "")).run("task Test")
                self.assertFalse(ok)
                self.assertIn("latched", text)
                self.assertEqual(store.read()["tasks"], [])
            finally:
                store.close()

    def test_stop_cancels_jobs_and_revokes_preview(self):
        with tempfile.TemporaryDirectory() as path:
            ui = Desk.__new__(Desk)
            ui.latch = Path(path) / "STOPPED"
            work, wake = MagicMock(), MagicMock()
            ui.jobs = {"work": work, "wake": wake}
            ui.pending = ("desktop", "open calculator")
            ui.clear_image, ui.entry, ui.status, ui.display, ui.log = [MagicMock() for _ in range(5)]
            ui.keys_ready = True
            ui.stop()
            work.close.assert_called_once()
            wake.close.assert_called_once()
            self.assertTrue(ui.latch.exists())
            self.assertFalse(ui.jobs)
            self.assertIsNone(ui.pending)
            ui.allow()
            self.assertTrue(ui.latch.exists())
            ui.resume()
            self.assertTrue(ui.latch.exists())
            ui.allow()
            self.assertFalse(ui.latch.exists())

    def test_changed_entry_cannot_change_approved_action(self):
        ui = Desk.__new__(Desk)
        ui.pending = ("desktop", "preview screen")
        ui.available, ui.start = (lambda: True), MagicMock()
        ui.allow()
        ui.start.assert_called_once_with("desktop", "preview screen", approved=True, seconds=12)
        ui.allow()
        self.assertEqual(ui.start.call_count, 1)

if __name__ == "__main__":
    unittest.main()
