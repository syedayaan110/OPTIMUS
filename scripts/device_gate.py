"""Interactive release evidence using an isolated DPAPI vault and the actual tray."""
import json
import os
import subprocess
import sys
import tempfile
import time
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from optimus.store import Store

HERE = Path(__file__).resolve().parents[1]
PHRASES = {
    "English": "Add a task to revise Python lists after dinner",
    "Hinglish": "Kal mujhe Python ke teen questions solve karne hain",
    "Urdu": "مجھے کل صبح ریاضی کا ایک سوال حل کرنا ہے",
}

def words(s):
    s = unicodedata.normalize("NFKC", s.casefold())
    return "".join(c if c.isalnum() or c.isspace() or unicodedata.category(c).startswith("M") else " " for c in s).split()

def errors(reference, actual):
    a, b = words(reference), words(actual)
    row = list(range(len(b) + 1))
    for i, left in enumerate(a, start=1):
        current = [i]
        for j, right in enumerate(b, start=1):
            current.append(min(row[j] + 1, current[-1] + 1, row[j-1] + (left != right)))
        row = current
    return row[-1], len(a)

def witness(message):
    print("\n" + message)
    return input("Type PASS only after observing the described result: ").strip() == "PASS"

def run():
    if os.name != "nt":
        sys.exit("DEVICE GATE PENDING: run on the Windows laptop with its microphone.")
    import psutil
    os.chdir(HERE)
    report = {"utc": datetime.now(timezone.utc).isoformat(), "checks": {}, "voice": {}}
    checks = report["checks"]
    out = HERE / "evidence" / "windows-device.json"
    out.parent.mkdir(exist_ok=True)
    print("Exit any running OPTIMUS tray first. This run uses an empty temporary test vault.")
    try:
        result = subprocess.run([sys.executable, "-m", "unittest", "-v", "tests.test_brain", "tests.test_desktop"])
        checks["windows_unit_and_chromium"] = result.returncode == 0
        if result.returncode:
            raise RuntimeError("Desktop or text contract test failed")
        with tempfile.TemporaryDirectory(prefix="optimus-check-") as tmp:
            home = Path(tmp)
            first = Store(home)
            first.close()
            store = Store(home)
            try:
                meta = json.loads(store.db.execute("SELECT v FROM vault WHERE k='key'").fetchone()[0])
                checks["windows_user_vault"] = meta["mode"] == "dpapi"
                ui = subprocess.Popen([sys.executable, "-m", "desktop", "--home", str(home)])
                try:
                    checks["tray_and_show"] = witness("Close the window with X, open another app, then press Ctrl+Alt+Space. Confirm the OPTIMUS window returns.")
                    if ui.poll() is not None:
                        raise RuntimeError("Tray exited early; check for a second instance.")
                    checks["review_screen"] = witness("Run preview screen. Cancel once. Repeat, approve, and confirm a local screen preview clears after 15 seconds.")
                    checks["calculator_cancel"] = witness("Run open calculator and Cancel preview. Verify no Calculator opened. Repeat and approve; verify Calculator opens.")
                    checks["python_source"] = witness("Run read python docs, approve and verify a readable excerpt plus its docs.python.org source.")
                    checks["wake"] = witness("Click Wake mic once, wait until active, then say hey computer. Confirm a dictation window appears.")
                    checks["stop_during_job"] = witness("While dictation or transcription is running, switch focus to another app and press Ctrl+Alt+Esc. Confirm STOPPED, microphone off and no late result.")
                    checks["persistent_latch"] = (home / "STOPPED").is_file()
                    checks["stop_cancellation_audited"] = any(r["status"] == "cancelled" and r["route"] == "voice" for r in store.logs())
                    checks["voice_stop"] = witness("Click Resume, Approve preview, Wake mic; wait for active status. Say stop computer. Verify STOPPED and microphone off.")
                    checks["voice_stop_latch"] = (home / "STOPPED").is_file()
                    print("\nResume and approve. Leave wake mic off. Dictate each phrase and paste the unedited transcript here. Do not execute it.")
                    for name, reference in PHRASES.items():
                        print(name + " — " + reference)
                        actual = input("Unedited transcript: ")
                        wrong, count = errors(reference, actual)
                        report["voice"][name] = {"word_edits": wrong, "reference_words": count, "wer": round(wrong/count, 3)}
                        checks["usable_" + name] = bool(actual.strip()) and witness("Read the transcript. Did it preserve your intended task, numbers and time?")
                    print("With mic off, leave the app idle for ten seconds.")
                    proc = psutil.Process(ui.pid)
                    samples = []
                    for _ in range(5):
                        time.sleep(2)
                        processes = [proc, *proc.children(recursive=True)]
                        samples.append(sum(p.memory_info().rss for p in processes if p.is_running()))
                    report["peak_idle_mib_over_10s"] = round(max(samples) / 2**20, 1)
                    checks["idle_below_2gb"] = max(samples) < 2_000_000_000
                    checks["normal_exit"] = witness("Exit via the tray menu, then confirm the tray icon disappears.")
                    ui.wait(timeout=10)
                finally:
                    if ui.poll() is None:
                        ui.terminate()
                        ui.wait(timeout=10)
            finally:
                store.close()
    except (Exception, KeyboardInterrupt) as exc:
        report["failure_type"] = type(exc).__name__
        print("Check interrupted:", type(exc).__name__)
    report["pass"] = bool(checks) and all(checks.values()) and "failure_type" not in report and "normal_exit" in checks
    out.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print("PASS" if report["pass"] else "PENDING / FAILED", "—", out)
    return 0 if report["pass"] else 2

if __name__ == "__main__":
    sys.exit(run())
