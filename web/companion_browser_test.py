"""Run against local.mjs. No paid calls, all model and search requests intercepted."""
import json
import os
from playwright.sync_api import sync_playwright


def test(browser, width):
    p = browser.new_page(viewport={"width": width, "height": 820}, reduced_motion="reduce")
    errors, chats, searches = [], [], []
    p.set_default_timeout(12000)
    p.on("pageerror", lambda e: errors.append(str(e)))
    evidence = "The team used optical sensors to track changes."
    fake = "gsk_" + "synthetic" * 3

    def model(r):
        j = r.request.post_data_json
        assert r.request.headers.get("authorization") == "Bearer " + fake
        assert fake not in str(j)
        chats.append(j)
        answer = "Draft"
        if j["mode"] == "plan":
            answer = json.dumps({"tasks": ["Draft outline", "Review sources"]})
        elif j["mode"] == "review":
            answer = "Revised"
        if evidence in j["messages"][-1]["content"]:
            answer = json.dumps({"findings": [{"claim": "The team used optical sensors.", "evidence": [{"id": 1, "quote": evidence}]}]})
        r.fulfill(json={"reply": answer})

    def search(r):
        assert "authorization" not in r.request.headers
        searches.append(r.request.post_data_json)
        r.fulfill(json={"reply": evidence+" [1]", "sources": [{"kind":"Page","text":evidence,"title":"Paper","url":"https://www.nasa.gov/"}],"checked":"2026-01-01T00:00:00Z"})

    p.route("**/api/chat",model)
    p.route("**/api/research",search)
    p.route("**/api/engines",lambda r:r.fulfill(json={"models":["qwen3:0.6b"]}))
    p.goto("http://127.0.0.1:8787/")

    def send(text):
        p.fill("#input",text)
        p.press("#input","Enter")
        p.wait_for_selector("#send:enabled")

    def side(id):
        if width <= 820:
            p.click("#menu")
        p.click("#"+id)

    send("Add task: revise chemistry")
    send("Brief me")
    assert "revise chemistry" in p.locator(".assistant .content").last.inner_text()
    send("Start a 25 minute timer")
    p.once("dialog",lambda d:d.accept())
    send("Remember that I prefer short answers")
    assert not chats and not searches
    side("memory")
    p.check("#toolsBody input[type=checkbox]")
    p.keyboard.press("Escape")
    side("settings")
    p.select_option("#engine","cloud")
    p.fill("#key",fake)
    assert p.input_value("#provider")=="groq"
    p.click("#save")
    p.click("#think")
    send("Explain the phases of the moon")
    assert [m["mode"] for m in chats]==["reason","review"], chats
    assert "Revised" in p.locator(".assistant .content").last.inner_text()
    assert "short answers" in str(chats[0])
    assert "chemistry" not in str(chats)
    p.click("#web")
    send("Study optical sensors")
    assert not searches
    p.fill("#searchText","optical sensors")
    p.click("#lookup")
    p.wait_for_selector(".content a")
    assert searches==[{"question":"optical sensors"}]
    assert [m["mode"] for m in chats[-2:]]==["research","review"]
    assert "short answers" not in str(chats[-2:])
    send("/plan prepare my speech")
    p.get_by_text("Review and add tasks").click()
    assert "Draft outline" not in p.evaluate("localStorage.getItem('optimus.workspace.v3')")
    p.get_by_text("Add selected tasks").click()
    assert "Draft outline" in p.evaluate("localStorage.getItem('optimus.workspace.v3')")
    p.keyboard.press("Escape")
    assert fake not in p.evaluate("JSON.stringify(localStorage)+JSON.stringify(sessionStorage)")
    p.reload()
    assert "Add key" in p.inner_text("#modelName")
    side("tasks")
    assert "revise chemistry" in p.inner_text("#toolbox")
    assert not errors,errors
    print("PASS",width,"tasks, timer, memory boundaries, provider detection, two passes, search, plan review, key lifetime")
    p.close()


if __name__ == "__main__":
    with sync_playwright() as driver:
        browser = driver.chromium.launch(executable_path=os.getenv("CHROME_BIN"))
        try:
            for width in (1280,390):
                test(browser, width)
        finally:
            browser.close()
