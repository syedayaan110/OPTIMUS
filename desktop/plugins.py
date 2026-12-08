"""Fixed desktop capabilities. No user-supplied executable, URL or script."""
import io
import os
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from optimus.actions import Rejected
from optimus.router import NoRedirect
from .reader import plain_article
from .files import inventory

@dataclass(frozen=True)
class Capability:
    tier: str
    seconds: int
    preview: str

CAPS = {
    "list workspace files": Capability("GREEN", 10, "List regular files in the designated workspace."),
    "find duplicates": Capability("GREEN", 20, "Compare file contents in the designated workspace."),
    "list windows": Capability("GREEN", 8, "List titles of visible desktop windows."),
    "system status": Capability("GREEN", 8, "Read local RAM and battery status."),
    "open calculator": Capability("YELLOW", 10, "Launch Windows Calculator in this session."),
    "preview screen": Capability("YELLOW", 12, "Capture the primary screen once and show a temporary local preview."),
    "read python docs": Capability("YELLOW", 30, "Contact docs.python.org and display its tutorial introduction."),
    "read sqlite docs": Capability("YELLOW", 30, "Contact www.sqlite.org and display its documentation index."),
}
SOURCES = {"read python docs": "https://docs.python.org/3/tutorial/index.html",
           "read sqlite docs": "https://www.sqlite.org/docs.html"}


def article(html):
    # Browser has no network, profile, credentials, scripts, downloads or service workers.
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        opts = {"chromium_sandbox": True}
        if os.name != "nt" and Path("/usr/lib/chromium/chromium").is_file():
            opts["executable_path"] = "/usr/bin/chromium"
        browser = pw.chromium.launch(**opts)
        try:
            ctx = browser.new_context(java_script_enabled=False, offline=True,
                                      accept_downloads=False, service_workers="block")
            ctx.route("**/*", lambda route: route.abort())
            page = ctx.new_page()
            page.set_default_timeout(5000)
            page.set_content(html, wait_until="domcontentloaded", timeout=5000)
            main = page.locator("main,article,[role=main]").first
            body = main if main.count() else page.locator("body")
            return page.title()[:200] + "\n" + body.inner_text()[:2400]
        finally:
            browser.close()


def execute(name, *, approved=False, dry=False):
    if name not in CAPS:
        raise Rejected("Unknown desktop capability.")
    cap = CAPS[name]
    if dry:
        return "text", f"{cap.tier} preview: {cap.preview}"
    if cap.tier != "GREEN" and not approved:
        raise Rejected("This exact action needs foreground confirmation.")
    if name in SOURCES:
        url = SOURCES[name]
        client = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
        req = urllib.request.Request(url, headers={"User-Agent": "OPTIMUS-Reader/0.1"})
        with client.open(req, timeout=6) as reply:
            if reply.headers.get_content_type() != "text/html":
                raise Rejected("Source did not return an HTML document.")
            raw = reply.read(1_000_001)
            if len(raw) > 1_000_000:
                raise Rejected("Source exceeds the reading limit.")
            charset = reply.headers.get_content_charset() or "utf-8"
        html = raw.decode(charset, errors="replace")
        from playwright.sync_api import Error as BrowserError
        try:
            body, mode = article(html), "isolated Chromium"
        except BrowserError:
            body, mode = plain_article(html), "offline HTML parser"
        return "text", f"{body}\nReader: {mode}\nSource: {url}"
    if name in {"list workspace files", "find duplicates"}:
        root = Path(os.environ.get("OPTIMUS_WORKSPACE", str(Path.home() / "OptimusWorkspace")))
        return "text", inventory(root, duplicates=name == "find duplicates")
    if name == "system status":
        import psutil
        battery = psutil.sensors_battery()
        return "text", f"RAM used: {psutil.virtual_memory().percent}%\nBattery: " + (
            f"{battery.percent:.0f}%" if battery else "sensor unavailable")
    if name == "list windows":
        import win32gui
        titles = []
        def collect(hwnd, unused):
            if win32gui.IsWindowVisible(hwnd):
                title = win32gui.GetWindowText(hwnd)
                if title:
                    titles.append(title[:180])
        win32gui.EnumWindows(collect, None)
        return "text", "\n".join(titles[:60]) or "No visible titled windows."
    if name == "preview screen":
        from PIL import ImageGrab
        img = ImageGrab.grab(all_screens=False)
        img.thumbnail((760, 420))
        buffer = io.BytesIO()
        img.convert("RGB").save(buffer, format="JPEG", quality=75)
        return "image", buffer.getvalue()
    import win32api
    # Calculator is an owner-requested external UI. Keep it separate from agent workers.
    result = win32api.ShellExecute(0, "open", str(Path(win32api.GetSystemDirectory()) / "calc.exe"), None, None, 1)
    if result <= 32:
        raise Rejected("Windows rejected the launch.")
    return "text", "Windows accepted the Calculator launch request."
