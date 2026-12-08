"""No worker enters its handler until Windows has placed it in a kill-on-close Job."""
import multiprocessing as mp
import time
from . import plugins, voice
from optimus.actions import Rejected
from optimus.core import Assistant
from optimus.store import Store
from optimus.router import Router


def worker(conn, gate, home, kind, value, approved):
    if not gate.wait(6):
        return
    try:
        if (home / "STOPPED").exists():
            raise Rejected("Stop is latched.")
        if kind == "voice":
            reply = voice.dictate(conn)
        elif kind == "wake":
            voice.listen(conn)
            return
        elif kind == "speak":
            reply = voice.speak(value)
        elif kind == "desktop":
            reply = plugins.execute(value, approved=approved)
        elif kind in {"core", "preview-core"}:
            store = Store(home)
            try:
                def confirm(plan):
                    conn.send(("plan", plan))
                    return conn.poll(45) and conn.recv() == "allow" and not (home / "STOPPED").exists()
                router = Router("", "") if (home / "LOW_POWER").exists() else Router()
                ok, msg = Assistant(store, router).run(value, dry=(kind == "preview-core"), approve=confirm)
                reply = ("text" if ok else "denied", msg)
            finally:
                store.close()
        else:
            raise Rejected("Unknown worker type.")
        conn.send(reply)
    except Rejected as exc:
        conn.send(("denied", str(exc)))
    except Exception as exc:
        # Third-party exception strings may contain private content.
        conn.send(("error", f"{type(exc).__name__}. Check model paths, microphone, installed dependencies or connectivity."))
    finally:
        conn.close()


class Worker:
    def __init__(self, home, kind, value="", approved=False, timeout=30):
        import win32api
        import win32job
        import win32con
        ctx = mp.get_context("spawn")
        gate = ctx.Event()
        self.conn, child = ctx.Pipe()
        self.process = ctx.Process(target=worker, args=(child, gate, home, kind, value, approved), daemon=True)
        self.kind, self.value = kind, value
        self.deadline = time.monotonic() + timeout if timeout else float("inf")
        self.job = win32job.CreateJobObject(None, None)
        try:
            info = win32job.QueryInformationJobObject(self.job, win32job.JobObjectExtendedLimitInformation)
            info["BasicLimitInformation"]["LimitFlags"] |= (
                win32job.JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE | win32job.JOB_OBJECT_LIMIT_JOB_MEMORY)
            info["JobMemoryLimit"] = (3 if kind in {"voice", "desktop"} else 1) * 1024**3
            win32job.SetInformationJobObject(self.job, win32job.JobObjectExtendedLimitInformation, info)
            self.process.start()
            handle = win32api.OpenProcess(win32con.PROCESS_SET_QUOTA | win32con.PROCESS_TERMINATE, False, self.process.pid)
            try:
                win32job.AssignProcessToJobObject(self.job, handle)
            finally:
                handle.Close()
            gate.set()
            self.gate = gate
        except BaseException:
            self.close()
            raise
        finally:
            child.close()

    def close(self):
        if self.job:
            self.job.Close()
            self.job = None
        if self.process.pid:
            if self.process.is_alive():
                self.process.terminate()
            self.process.join(timeout=0.2)
        self.conn.close()
