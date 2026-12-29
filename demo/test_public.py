"""Run a real browser against a fresh build, or set DEMO_URL to check a deployment."""
import os
import subprocess
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser, url, width):
    page = browser.new_page(viewport={"width": width, "height": 870})
    page.set_default_timeout(6500)
    page.set_default_navigation_timeout(50000)
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: requests.append((r.url, r.method, r.resource_type)))
    page.on("dialog", lambda d: d.accept())
    response = page.goto(url, wait_until="networkidle")
    assert response.status == 200 and "OPTIMUS" in page.title()
    click, read = page.click, page.inner_text

    def counts(tasks, cards, spent):
        got = [read(s) for s in ("#todo", "#due", "#spent")]
        assert got == [str(tasks), str(cards), "₹" + str(spent)], got
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")

    counts(2, 1, 0)
    assert page.locator(".feedback").get_attribute("href") == "https://github.com/syedayaan110/OPTIMUS/issues/2"
    click("#submit")
    assert page.locator("#steps li").count() == 3
    click("#cancel")
    counts(2, 1, 0)
    click("#submit")
    click("#run")
    assert "Revise Python" in read("#message"), read("#message")
    counts(3, 1, 45)
    click("text=How much have I spent?")
    assert "₹45" in read("#message"), read("#message")
    click("#undo")
    counts(2, 1, 0)
    click("text=Find my library note")
    assert "4 pm" in read("#message"), read("#message")
    click("#commandTab")
    for text in ("task Never saved && expense -1 wrong", "note password", "send mail"):
        page.fill("#input", text)
        click("#submit")
        assert "Nothing saved" in read("#message")
        assert page.is_hidden("#run") and "Never saved" not in read("#items")
    counts(2, 1, 0)
    page.fill("#input", "note <img src=x>")
    click("#submit")
    click("#run")
    assert "<img src=x>" in read("#items") and not page.locator("#items img").count()
    click("#undo")
    page.fill("#input", "Meet my study group")
    click("#submit")
    page.select_option("#steps select", "task")
    page.check("#learn")
    click("#run")
    counts(3, 1, 0)
    assert page.evaluate("db.training.length") == 1
    click("#undo")
    assert page.evaluate("db.training.length") == 0
    click("text=Reveal")
    click("text=Got it")
    counts(2, 0, 0)
    click("text=Try Hinglish")
    click("#run")
    counts(3, 0, 25)
    click("#reset")
    counts(2, 1, 0)
    click("#submit")
    click("#run")
    page.reload(wait_until="networkidle")
    counts(2, 1, 0)
    assert "Revise Python" not in read("#items")
    assert page.evaluate("localStorage.length + sessionStorage.length") == 0
    assert all(urlsplit(u).netloc == urlsplit(url).netloc and method == "GET"
               and typ not in ("xhr", "fetch", "websocket") for u, method, typ in requests), requests
    assert not errors, errors
    print(f"PASS {width}px · plan, undo, refusal, lookup, safe rendering, labels, cards, Hinglish, reset, reload, requests")
    page.close()


def check(url):
    with sync_playwright() as p:
        proxy = os.getenv("DEMO_PROXY")
        browser = p.chromium.launch(executable_path=os.environ.get("CHROME_BIN"),
                                    proxy={"server": proxy} if proxy else None)
        for width in (360, 390, 820, 1344):
            exercise(browser, url, width)
        browser.close()


if __name__ == "__main__":
    if os.getenv("DEMO_URL"):
        check(os.environ["DEMO_URL"])
    else:
        with TemporaryDirectory() as folder:
            subprocess.run([sys.executable, Path(__file__).with_name("build.py"), folder], check=True)
            with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=folder)) as server:
                Thread(target=server.serve_forever, daemon=True).start()
                try:
                    check(f"http://127.0.0.1:{server.server_port}/")
                finally:
                    server.shutdown()
