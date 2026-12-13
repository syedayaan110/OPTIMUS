"""Run a repeatable offline session in a disposable OPTIMUS database."""
import secrets
from contextlib import closing
from tempfile import TemporaryDirectory

from optimus.core import Assistant
from optimus.router import Router
from optimus.store import Store


def run_demo():
    router = Router("", "")  # Ignore optional model settings on the reviewer's machine.
    key = secrets.token_urlsafe(24)

    def show(assistant, command, *, success=True, preview=False):
        print(f"> {'dry ' if preview else ''}{command}")
        ok, message = assistant.run(command, dry=preview)
        print(message)
        if ok != success:
            raise RuntimeError(f"Unexpected result for {command!r}")

    with TemporaryDirectory(prefix="optimus-demo-") as folder:
        with closing(Store(folder, key)) as store:
            assistant = Assistant(store, router)
            empty = store.read()
            show(assistant, "task Review Python", preview=True)
            if store.read() != empty:
                raise RuntimeError("Preview changed application state")
            show(assistant, "task Review Python && expense 45 tea")
            saved = store.read()
            if (len(saved["tasks"]), len(saved["expenses"])) != (1, 1):
                raise RuntimeError("Expected both records to be saved")
            show(assistant, "expense 90 lunch && finish 57", success=False)
            if store.read() != saved:
                raise RuntimeError("Failed batch changed application state")

        print("\nReopening the temporary database")
        with closing(Store(folder, key)) as store:
            assistant = Assistant(store, router)
            if store.read() != saved:
                raise RuntimeError("State changed after restart")
            show(assistant, "list tasks")
            show(assistant, "total expenses")
            show(assistant, "undo")
            show(assistant, "list tasks")
            show(assistant, "total expenses")
            if store.read() != empty:
                raise RuntimeError("Undo did not restore the initial state")
    print("\nChecks passed. Temporary database removed.")


if __name__ == "__main__":
    run_demo()
