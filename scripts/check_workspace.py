"""Exercise the private UI and authenticated API on a temporary loopback port."""

import os
import socket
import tempfile
import time
from pathlib import Path
from threading import Thread

import uvicorn
from playwright.sync_api import sync_playwright

from backend import inference, knowledge, perception, web
from backend.service import Owner, Settings, create_app


def run():
    with tempfile.TemporaryDirectory() as temp, socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        endpoint = Settings(Path(temp), sock.getsockname()[1])
        owner = Owner(endpoint, "fictional test data only")
        app = create_app(owner)
        inference.attach(app, owner, inference.selection(Path(temp), 4096, False))
        knowledge.attach(app, owner)
        web.attach(app)
        perception.attach(app, owner)
        server = uvicorn.Server(
            uvicorn.Config(app, log_level="error", access_log=False)
        )
        thread = Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
        thread.start()
        try:
            for _ in range(150):
                if server.started:
                    break
                time.sleep(0.04)
            assert server.started
            with sync_playwright() as p:
                browser = p.chromium.launch(
                    executable_path=os.getenv("CHROME_BIN"),
                    args=[
                        "--use-fake-device-for-media-stream",
                        "--use-fake-ui-for-media-stream",
                    ],
                )
                for width in [1240, 360]:
                    page = browser.new_page(viewport={"width": width, "height": 920})
                    page.set_default_timeout(12000)
                    errors = []
                    page.on(
                        "request",
                        lambda req: (
                            errors.append("external")
                            if not req.url.startswith(endpoint.endpoint + "/")
                            else None
                        ),
                    )
                    page.on("pageerror", lambda e: errors.append(str(e)))
                    page.on("dialog", lambda d: d.accept())
                    page.goto(endpoint.endpoint)
                    page.fill("#secret", owner.key)
                    page.click("#unlock button")
                    page.wait_for_selector("#desk")
                    assert page.inner_text("#submit") == "Find sources"
                    assert page.evaluate(
                        "document.documentElement.scrollWidth<=innerWidth"
                    )
                    page.click("summary:has-text('Index text')")
                    page.fill("#name", f"Course {width}")
                    page.fill("#body", f"The design lab is in hall {width}.")
                    page.click("#index")
                    page.wait_for_selector(f"#sources >> text=Course {width}")
                    page.fill("#prompt", "design lab")
                    page.click("#submit")
                    page.wait_for_selector(".citation")
                    with page.expect_download() as waiting:
                        page.click("#word")
                    from docx import Document

                    report = Document(waiting.value.path())
                    assert "design lab" in " ".join(p.text for p in report.paragraphs)
                    if os.environ.get("OPTIMUS_SCREEN_DIR"):
                        page.screenshot(
                            path=str(
                                Path(os.environ["OPTIMUS_SCREEN_DIR"])
                                / f"owner-{width}.png"
                            )
                        )
                    page.click('button:text-is("Commands")')
                    page.fill("#prompt", "task Review notes && expense 45 tea")
                    page.click("#submit")
                    page.wait_for_selector("#apply")
                    assert page.locator("#steps li").count() == 2
                    page.click("#discard")
                    page.wait_for_selector('#title:text-is("Cancelled")')
                    page.click("#submit")
                    page.click("#apply")
                    page.wait_for_selector('#title:text-is("Result")')
                    page.click("#receipt")
                    page.wait_for_selector('#title:text-is("Last receipt")')
                    assert "verified" in page.inner_text("#output")
                    page.click("#light")
                    page.click("#compact")
                    assert page.evaluate(
                        "document.documentElement.scrollWidth<=innerWidth"
                    )
                    page.click("#stop")
                    page.wait_for_selector('#stop:text-is("Resume")')
                    assert page.is_disabled("#submit")
                    page.click("#stop")
                    page.wait_for_selector('#stop:has-text("Stop")')
                    page.click('button:text-is("Fast")')
                    page.fill("#prompt", "Hello")
                    page.click("#submit")
                    page.wait_for_selector('#output:has-text("not installed")')
                    page.click("#capture summary")
                    page.click("#dictate")
                    page.wait_for_selector("#recording.active")
                    page.click("#end")
                    assert page.is_disabled("#end")
                    page.click("#camera")
                    page.wait_for_selector("#video:visible")
                    for _ in range(60):
                        if page.locator("#video").evaluate("el => el.videoWidth>0"):
                            break
                        page.wait_for_timeout(100)
                    else:
                        raise AssertionError("No camera frame")
                    page.click("#stop")
                    page.wait_for_selector('#stop:text-is("Resume")')
                    assert page.evaluate(
                        "document.querySelector('video').srcObject===null"
                    )
                    page.click("#stop")
                    page.wait_for_selector('#stop:has-text("Stop")')
                    if width == 360:
                        page.click("#logout")
                        page.wait_for_selector('h1:text-is("Workspace locked")')
                        assert (
                            page.locator("#desk").count() == 0
                            and owner.revoked.is_set()
                        )
                    assert not errors, errors
                    print("Local desktop preview passed", width, flush=True)
                    page.close()
                browser.close()
        finally:
            server.should_exit = True
            thread.join(timeout=10)


if __name__ == "__main__":
    run()
