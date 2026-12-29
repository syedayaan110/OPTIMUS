import argparse
import io
import json
import multiprocessing
import os
import queue
import sys
import threading
import time
import tkinter as tk
from tkinter import ttk
from pathlib import Path

from optimus.__main__ import HELP, default_home
from optimus.store import Store
from optimus.chat_input import route_input
from . import hotkeys
from .plugins import CAPS, execute
from .supervisor import Worker


class Desk:
    def __init__(self, root, home):
        from PIL import Image, ImageDraw
        import pystray
        self.root, self.home = root, home
        self.store = Store(home)
        self.latch = home / "STOPPED"
        self.low = home / "LOW_POWER"
        self.jobs, self.pending, self.last, self.image = {}, None, "", None
        self.keys_ready = False
        self.events = queue.Queue()
        self.status = tk.StringVar(value="Starting desktop controls…")
        self.entry = tk.StringVar()
        root.title("OPTIMUS • personal assistant")
        root.minsize(620, 370)
        panel = ttk.Frame(root, padding=14)
        panel.pack(fill="both", expand=True)
        ttk.Label(panel, textvariable=self.status, wraplength=640).pack(anchor="w")
        self.box = ttk.Entry(panel, textvariable=self.entry)
        self.box.pack(fill="x", pady=8)
        self.box.bind("<Return>", lambda _: self.submit())
        row = ttk.Frame(panel)
        row.pack(fill="x")
        for title, action in [("Run", self.submit), ("Dictate / finish", self.dictate), ("Wake mic", self.wake),
                              ("Read aloud", self.read_aloud), ("STOP", self.stop), ("Resume", self.resume)]:
            ttk.Button(row, text=title, command=action).pack(side="left")
        self.power_text = tk.StringVar(value="Low power: on" if self.low.exists() else "Low power: off")
        ttk.Button(panel, textvariable=self.power_text, command=self.power).pack(anchor="w")
        self.output = tk.Text(panel, width=78, height=13, wrap="word", state="disabled")
        self.output.pack(fill="both", expand=True, pady=8)
        self.preview = ttk.Label(panel)
        self.preview.pack()
        confirm = ttk.Frame(panel)
        confirm.pack(fill="x")
        ttk.Button(confirm, text="Approve preview", command=self.allow).pack(side="left")
        ttk.Button(confirm, text="Cancel preview", command=self.deny).pack(side="left")
        icon = Image.new("RGB", (64, 64), "#15303c")
        ImageDraw.Draw(icon).ellipse((12, 12, 52, 52), outline="#78e8bd", width=6)
        def item(label, action):
            return pystray.MenuItem(label, lambda icon, item: self.events.put((action, None)))
        self.tray = pystray.Icon("OPTIMUS", icon, "OPTIMUS", pystray.Menu(
            item("Show", "show"), item("Stop all", "stop"), item("Exit", "exit")))
        threading.Thread(target=self.tray.run, daemon=True).start()
        hotkeys.start(self.events)
        root.protocol("WM_DELETE_WINDOW", root.withdraw)
        self.display(HELP + "\nDesktop: " + ", ".join(CAPS))
        self.box.focus_set()
        root.after(40, self.poll)

    def display(self, text):
        self.output.config(state="normal")
        self.output.delete("1.0", "end")
        self.output.insert("end", text)
        self.output.config(state="disabled")

    def log(self, route, status):
        self.store.log(status=status, route=route, tools=[], elapsed_ms=None)

    def show(self):
        self.root.deiconify()
        self.root.lift()
        self.box.focus_force()

    def available(self):
        if not self.keys_ready or self.latch.exists():
            self.display("Desktop paused. Verify both hotkeys are registered, then use Resume.")
            return False
        return True

    def power(self):
        if self.low.exists():
            self.low.unlink()
        else:
            self.low.touch()
            if "wake" in self.jobs:
                self.end("wake", "low_power")
            if "work" in self.jobs:
                self.end("work", "low_power")
            self.pending = None
        self.power_text.set("Low power: on" if self.low.exists() else "Low power: off")
        self.log("power", "low" if self.low.exists() else "normal")

    def start(self, kind, value="", approved=False, seconds=90):
        if not self.available():
            return
        if self.low.exists() and (kind in {"voice", "wake"} or value in {"read python docs", "read sqlite docs"}):
            self.display("Low power is enabled. Turn it off for voice or browser work.")
            return
        slot = "wake" if kind == "wake" else "work"
        if slot in self.jobs:
            self.display("Another operation is running.")
            return
        label = value if kind == "desktop" else kind
        self.log(label, "started")
        try:
            self.jobs[slot] = Worker(self.home, kind, value, approved, seconds)
            self.status.set("Running " + label + (" • wake mic enabled" if "wake" in self.jobs else ""))
        except Exception as exc:
            self.log(label, "startup_failed")
            self.display(f"Worker failed to start ({type(exc).__name__}).")

    def submit(self):
        if not self.available() or self.pending or "work" in self.jobs:
            return
        cmd = self.entry.get().strip()
        name = cmd.casefold()
        if not cmd:
            return
        if name == "help":
            self.display(HELP + "\nDesktop: " + ", ".join(CAPS))
        elif name in {"stop computer", "stop optimus", "stop listening"}:
            self.stop()
        elif name.startswith("dry ") and name[4:] in CAPS:
            self.display(execute(name[4:], dry=True)[1])
            self.log(name[4:], "preview")
        elif name.startswith("dry "):
            self.start("preview-core", cmd[4:])
        elif name in CAPS:
            cap = CAPS[name]
            if cap.tier == "GREEN":
                self.start("desktop", name, seconds=cap.seconds)
            else:
                self.display(f"{cap.tier} approval requested\n{cap.preview}\nAction: {name}")
                self.log(name, "awaiting_approval")
                self.pending = ("desktop", name)
        else:
            self.start("core", route_input(cmd), seconds=180)

    def allow(self):
        if not self.pending or (self.pending[0] != "resume" and not self.available()):
            return
        tag, value = self.pending
        self.pending = None
        if tag == "desktop":
            self.start("desktop", value, approved=True, seconds=CAPS[value].seconds)
        elif tag == "model" and self.jobs.get("work") is value:
            value.conn.send("allow")
        elif tag == "resume" and self.keys_ready:
            self.latch.unlink(missing_ok=True)
            self.log("stop", "resumed")
            self.status.set("Ready • mic off")

    def deny(self):
        if self.pending:
            tag, value = self.pending
            self.pending = None
            if tag == "model" and self.jobs.get("work") is value:
                value.conn.send("deny")
            if tag == "desktop":
                self.log(value, "declined")
            self.display("Preview cancelled.")

    def dictate(self):
        if not self.available() or self.pending:
            return
        work = self.jobs.get("work")
        if work and work.kind == "voice":
            work.conn.send("end")
        elif not work:
            self.start("voice", seconds=150)

    def wake(self):
        if "wake" in self.jobs:
            self.end("wake", "disabled")
        elif not self.pending:
            self.start("wake", seconds=None)

    def read_aloud(self):
        if self.last and not self.pending and "wake" not in self.jobs:
            self.start("speak", self.last, seconds=90)
        elif "wake" in self.jobs:
            self.display("Turn off the wake mic before reading aloud.")

    def end(self, slot, status):
        job = self.jobs.pop(slot, None)
        if job:
            job.close()
            if self.pending and self.pending[0] == "model" and self.pending[1] is job:
                self.pending = None
            self.log(job.value if job.kind == "desktop" else job.kind, status)
        self.status.set("Wake mic enabled" if "wake" in self.jobs else "Ready • mic off")

    def clear_image(self):
        self.preview.configure(image="")
        self.image = None

    def stop(self):
        self.latch.touch(exist_ok=True)
        self.pending = None
        # Cancel every job before any potentially contended audit write.
        jobs, self.jobs = self.jobs, {}
        for job in jobs.values():
            job.close()
        self.clear_image()
        self.entry.set("")
        self.last = ""
        self.status.set("STOPPED • microphone off")
        self.display("All supervised workers stopped. Resume requires local confirmation.")
        for job in jobs.values():
            self.log(job.value if job.kind == "desktop" else job.kind, "cancelled")
        self.log("stop", "latched")

    def resume(self):
        if self.keys_ready and self.latch.exists():
            self.pending = ("resume", None)
            self.display("Resume local work with microphone off? Click Approve preview.")
            # allow() normally checks the latch. Only this local gesture may remove it.

    def message(self, slot, job, tag, value):
        if tag == "status":
            self.status.set(value)
        elif tag == "stop":
            self.stop()
        elif tag == "wake":
            if not self.pending and "work" not in self.jobs:
                self.show()
                self.dictate()
        elif tag == "plan":
            self.pending = ("model", job)
            self.display("Review the proposed actions:\n" + json.dumps(value, ensure_ascii=False, indent=2))
        else:
            self.end(slot, "ok" if tag in {"image","text","dictated"} else tag)
            if tag == "image":
                from PIL import Image, ImageTk
                self.image = ImageTk.PhotoImage(Image.open(io.BytesIO(value)))
                self.preview.configure(image=self.image)
                self.root.after(15000, self.clear_image)
                self.display("Screen preview clears in 15 seconds.")
            elif tag == "dictated":
                if value.strip().casefold().strip(".!?") in {"stop computer", "stop optimus", "stop listening"}:
                    self.stop()
                else:
                    self.entry.set(value)
                    self.display("Review the transcript, edit any errors, then press Run.")
            else:
                self.display(value)
                self.last = value if tag == "text" and job.kind != "speak" else ""

    def poll(self):
        while not self.events.empty():
            action, detail = self.events.get_nowait()
            if action == "exit":
                self.stop()
                self.tray.stop()
                self.store.close()
                self.root.destroy()
                return
            if action == "show":
                self.show()
            elif action == "stop":
                self.stop()
            elif action == "hotkey_error":
                self.stop()
                self.display(f"Could not register {detail} hotkey. Free the shortcut and restart.")
            elif action == "keys_ready":
                self.keys_ready = True
                self.status.set("STOPPED • use Resume" if self.latch.exists() else "Ready • mic off")
        for slot, job in list(self.jobs.items()):
            if self.jobs.get(slot) is not job:
                continue
            try:
                if time.monotonic() > job.deadline:
                    self.end(slot, "timeout")
                    self.display("Time budget exceeded. Worker stopped.")
                elif job.conn.poll():
                    self.message(slot, job, *job.conn.recv())
                elif not job.process.is_alive():
                    self.end(slot, "interrupted")
                    self.display("Worker exited before reporting.")
            except (EOFError, BrokenPipeError, OSError):
                self.end(slot, "disconnected")
                self.display("Worker disconnected.")
        self.root.after(40, self.poll)


def main():
    if os.name != "nt":
        sys.exit("Desktop requires an interactive Windows session. For text use python -m optimus.")
    import win32event, win32api, winerror
    mutex = win32event.CreateMutex(None, False, "Local\\OptimusDesktopOwnerSession")
    if win32api.GetLastError() == winerror.ERROR_ALREADY_EXISTS:
        sys.exit("OPTIMUS is already running in this session.")
    parser = argparse.ArgumentParser()
    parser.add_argument("--home", type=Path, default=default_home())
    options = parser.parse_args()
    root = tk.Tk()
    desk = Desk(root, options.home)
    try:
        root.mainloop()
    finally:
        for job in desk.jobs.values():
            job.close()
        mutex.Close()

if __name__ == "__main__":
    multiprocessing.freeze_support()
    main()
