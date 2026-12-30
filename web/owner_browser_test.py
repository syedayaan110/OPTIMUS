"""Exercise the static owner UI without contacting production or a provider."""

import os
from pathlib import Path

from playwright.sync_api import sync_playwright

ORIGIN = "https://optimus-chat.vercel.app"
CODE = "optown_" + "d" * 64
KEY = "gsk_" + "test" * 8


def exercise(browser, width):
    page = browser.new_page(
        viewport={"width": width, "height": 780}, service_workers="block"
    )
    page.set_default_timeout(6500)
    attempts, errors = [], []
    current = {"enabled": False}
    page.on("pageerror", lambda exc: errors.append(str(exc)))

    def intercept(route):
        nonlocal current
        req = route.request
        path = req.url.removeprefix(ORIGIN)
        if path == "/api/owner":
            assert req.headers["authorization"] == "Bearer " + CODE
            body = req.post_data_json
            action = body["action"]
            attempts.append(action)
            if action == "save":
                assert body["key"] == KEY and body["provider"] == "groq"
                current = {
                    "enabled": True,
                    "version": "c" * 20,
                    "name": "Groq",
                    "model": "test",
                }
            elif action == "remove":
                current = {"enabled": False}
            return route.fulfill(
                json={"active": current, "revision": str(len(attempts))}
            )
        if path == "/api/shared":
            assert "authorization" not in req.headers
            return route.fulfill(json=current)
        if path not in {
            "/owner",
            "/providers.js",
            "/owner.css",
            "/owner.js",
            "/manrope.woff2",
            "/icon.svg",
        }:
            errors.append(path)
            return route.abort()
        return route.fulfill(
            path=Path("public", "owner.html" if path == "/owner" else path[1:])
        )

    page.route("**/*", intercept)
    page.goto(ORIGIN + "/owner")
    page.fill("#code", CODE)
    page.click("#open")
    page.wait_for_selector("#manage")
    page.fill("#credential", "sk-unknown-test")
    assert page.is_disabled("#save")
    page.select_option("#provider", "deepseek")
    assert page.is_enabled("#save")
    page.select_option("#provider", "")
    page.fill("#credential", KEY)
    page.click("#save")
    page.wait_for_function(
        "document.querySelector('#message').textContent.includes('Test passed')"
    )
    assert page.input_value("#credential") == page.input_value("#code") == ""
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    state = page.evaluate(
        "JSON.stringify([localStorage, sessionStorage, document.cookie,location.href,document.body.innerText])"
    )
    assert KEY not in state and CODE not in state
    page.once("dialog", lambda dialog: dialog.dismiss())
    page.click("#remove")
    assert attempts == ["status", "save"]
    page.once("dialog", lambda dialog: dialog.accept())
    page.click("#remove")
    page.wait_for_function(
        "document.querySelector('#message').textContent.includes('removed')"
    )
    page.click("#lock")
    assert page.is_visible("#access") and page.is_hidden("#manage")
    assert attempts == ["status", "save", "remove"] and not errors
    print(
        "PASS owner setup, ambiguous provider, privacy, cancellation and removal", width
    )
    page.close()


if __name__ == "__main__":
    with sync_playwright() as p:
        chrome = p.chromium.launch(executable_path=os.getenv("CHROME_BIN"))
        for size in (320, 1280):
            exercise(chrome, size)
        chrome.close()
