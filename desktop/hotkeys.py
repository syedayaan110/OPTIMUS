import ctypes
import threading
from ctypes import wintypes


def start(queue):
    def loop():
        user = ctypes.windll.user32
        ids = []
        actions = {1: ("show", 0x20), 2: ("stop", 0x1B)}
        try:
            for key, (action, code) in actions.items():
                if not user.RegisterHotKey(None, key, 0x4003, code):  # Ctrl+Alt, MOD_NOREPEAT
                    queue.put(("hotkey_error", action))
                    return
                ids.append(key)
            queue.put(("keys_ready", None))
            msg = wintypes.MSG()
            while user.GetMessageW(ctypes.byref(msg), None, 0, 0) > 0:
                if msg.message == 0x0312 and msg.wParam in actions:
                    queue.put((actions[msg.wParam][0], None))
        finally:
            for key in ids:
                user.UnregisterHotKey(None, key)
    threading.Thread(target=loop, daemon=True).start()
