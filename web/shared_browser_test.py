"""End-to-end shared AI. Run with a free port 8787. Only the provider is simulated."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from subprocess import Popen, PIPE
from tempfile import TemporaryDirectory
import os

fixture = """
const key = process.env.OPTIMUS_API_KEY;
globalThis.fetch=async (url,options)=>{
  if(url!=="https://api.groq.com/openai/v1/chat/completions"||
     options.headers.Authorization!=="Bearer "+key||
     options.body.includes(key))throw Error("provider contract");
  const data=JSON.parse(options.body), m=data.messages.at(-1).content;
  if(data.messages.some(x=>typeof x.content==="string"&&x.content.includes("red notebook")) && JSON.stringify(data.messages).includes("blue notebook"))throw Error("private histories crossed");
  const answer=Array.isArray(m)?JSON.stringify({steps:[{text:"Select Settings",x:20,y:25}]}):
    m.includes("blue notebook")?"Blue reply":m.includes("red notebook")?"Red reply":"OK";
  return Response.json({choices:[{message:{content:answer}}]});
};
await import("./local.mjs");
"""

def run(browser):
    pages=[]
    problems=[]
    for number,(width,height) in enumerate([(1280,800),(320,690)]):
        page=browser.new_page(viewport={"width":width,"height":height},reduced_motion="reduce",service_workers="block")
        page.set_default_timeout(20000)
        pages.append(page)
        page.on("pageerror",lambda error:problems.append(str(error)))
        calls=[]
        def proxy(route):
            r=route.request
            path=r.url.removeprefix('https://example.test')
            if path!='/api/shared':
                if not path.startswith('/') or path.startswith('/api/'):
                    problems.append(path)
                    return route.abort()
                return route.fulfill(path='public/'+(path[1:] or 'index.html'))
            assert "authorization" not in r.headers
            if r.method=="POST":
                data=r.post_data_json
                assert not set(data).intersection({"provider","model","url","key","adaptive"})
                calls.append(data)
            response=route.fetch(url="http://127.0.0.1:8787/api/shared",headers={**r.headers,"host":"127.0.0.1:8787","origin":"http://127.0.0.1:8787","sec-fetch-site":"same-origin"})
            assert "gsk_" not in response.text()
            route.fulfill(response=response)
        page.route("**/*",proxy)
        page.goto("https://example.test/")
        page.wait_for_selector("#accessBadge")
        assert "Groq" in page.inner_text("#modelName")
        assert page.inner_text("#profileName")=="Guest"
        assert "red notebook" not in page.content().lower()
        assert page.evaluate("document.querySelector('main').scrollWidth<=innerWidth")
        if os.getenv("OPTIMUS_CAPTURE_TESTS"):
            page.screenshot(path=f"../../shared{width}.png")
        if not number:page.click("#think")
        page.fill("#input","Describe a "+("red notebook" if not number else "blue notebook"))
        page.press("#input","Enter")
        page.wait_for_selector("text="+("Red reply" if not number else "Blue reply"))
        page.wait_for_selector("#send:enabled")
        assert len(calls)==(2 if not number else 1)
        if not number:assert calls[-1]["mode"]=="review"
        else:assert "red notebook" not in str(calls)
        assert not page.is_visible("#dialog")
        page.click("#mode")
        assert page.input_value("#engine")=="shared" and page.is_hidden("#key")
        assert page.input_value("#key")==""
        page.click("#save")
        page.reload()
        page.wait_for_selector("#accessBadge")
        state=page.evaluate("JSON.stringify(localStorage)")
        assert "gsk_" not in state and ("red notebook" in state) == (not number)
        # A successful save to one store must never mask a failure in the other.
        blocked = "optimus.workspace.v3" if number else "optimus.provider.v3"
        page.evaluate("""key => {
            const write = Storage.prototype.setItem;
            Storage.prototype.setItem = function (name, value) {
                if (name === key) throw new DOMException("Full", "QuotaExceededError");
                return write.call(this, name, value);
            };
        }""", blocked)
        page.click("#mode")
        page.click("#save")
        assert "could not be saved" in page.inner_text("#status")
        page.reload()
        page.wait_for_selector("#accessBadge")
        if number:
            page.click("#screenQuick")
            page.set_input_files("#photo","public/icon-192.png")
            page.wait_for_selector("#frame")
            page.fill("#guideQuestion","Find the settings")
            page.once("dialog",lambda d:d.accept())
            page.click("#inspect")
            page.wait_for_selector("#guidePin")
            assert calls[-1]["kind"]=="vision"
        print("PASS shared AI, no visitor credential, private browser history, persisted settings",width)
    assert not problems,problems

def check_activation(browser):
    for manual in (False, True):
        page = browser.new_page(
            viewport={"width": 390, "height": 800},
            reduced_motion="reduce" if manual else "no-preference",
            service_workers="block",
        )
        page.set_default_timeout(10000)
        requests = []

        def route_app(route):
            path = route.request.url.removeprefix("https://example.test")
            if path == "/api/shared":
                requests.append(route.request.method)
                return route.fulfill(json={"enabled": False} if len(requests) == 1 else {
                    "enabled": True, "name": "Groq", "model": "test", "version": "a"*20
                })
            assert not path.startswith("/api/")
            return route.fulfill(path="public/"+(path[1:] or "index.html"))

        page.route("**/*", route_app)
        page.goto("https://example.test/")
        page.wait_for_selector("#accessBadge.standby")
        animation = page.locator(".orbit").evaluate("e=>getComputedStyle(e).animationName")
        assert animation == ("none" if manual else "orbital")
        if manual:
            page.fill("#input", "Preserve this draft")
            page.click("#mode")
            page.click("#checkAccess")
            page.wait_for_selector("#checkAccess",state="hidden")
            assert page.input_value("#engine") == "cloud"
            page.select_option("#engine", "shared")
            page.click("#save")
            assert page.input_value("#input") == "Preserve this draft"
        else:
            page.evaluate("window.dispatchEvent(new Event('online'))")
        page.wait_for_selector("#accessBadge:not(.standby)")
        assert "Groq" in page.inner_text("#modelName")
        for question in ("17 times 9", "25 times 4"):
            page.fill("#input", question)
            page.press("#input", "Enter")
            page.wait_for_selector("#send:enabled")
            if question.startswith("17"):
                page.locator(".assistant").evaluate("e=>window.firstReply=e")
        assert page.evaluate("window.firstReply === document.querySelector('.assistant')")
        assert page.locator(".assistant").count() == 2
        assert requests == ["GET", "GET"], requests
        print("PASS shared activation, local answers and stable message nodes", manual)
        page.close()


def check_workspace_tools(browser):
    """Exercise the actual UI, with deterministic responses and a private clipboard."""
    for width in (1280, 390, 320):
        page = browser.new_page(
            viewport={"width": width, "height": 740},
            service_workers="block", reduced_motion="no-preference",
        )
        page.set_default_timeout(7000)
        errors, posted = [], []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.add_init_script("""
          Object.defineProperty(navigator, 'clipboard', {value: {
            writeText: async value => {window.copied = value}
          }});
          const proto = CanvasRenderingContext2D.prototype;
          const stroke = proto.stroke;
          window.drawCount = 0;
          proto.stroke = function(...args) {drawCount++; return stroke.apply(this, args)};
        """)

        def route_app(route):
            path = route.request.url.removeprefix("https://example.test/")
            if path == "api/shared":
                if route.request.method == "GET":
                    return route.fulfill(json={
                        "enabled": True, "name": "Model", "model": "test", "version": "a"*20
                    })
                posted.append(route.request.post_data_json)
                return route.fulfill(json={"reply": "## Example\n| Item | Total |\n| --- | ---: |\n| **Code** | <img> |\n\n```js\nconst n = '<b>safe</b>';\n```\n" + "Example line\n"*65})
            assert not path.startswith("api/")
            route.fulfill(path="public/" + (path or "index.html"))

        page.route("**/*", route_app)
        page.goto("https://example.test/")
        page.wait_for_selector("#orb[data-drawn]")
        page.wait_for_selector("#accessBadge")
        page.evaluate("document.fonts.ready")
        assert page.evaluate("document.querySelector('main').scrollWidth <= innerWidth")
        assert page.evaluate("getComputedStyle(orb).animationName") == "orbital"
        draws = page.evaluate("drawCount")
        page.evaluate("""new Promise(done => requestAnimationFrame(() =>
            requestAnimationFrame(() => requestAnimationFrame(() => done(true)))))""")
        assert page.evaluate("drawCount") == draws
        page.click("#options")
        page.click("#motion")
        page.keyboard.press("Escape")
        page.reload()
        page.wait_for_selector("#accessBadge")
        assert page.evaluate("getComputedStyle(orb).animationName") == "none"
        if width < 820:
            page.click("#menu")
            assert page.locator("main").get_attribute("inert") is not None
            page.keyboard.press("Escape")
            assert page.is_hidden("#sidebar")
        page.click("#shortcuts")
        page.wait_for_selector("#commands")
        page.press("#input", "ArrowDown")
        page.press("#input", "Enter")
        assert page.input_value("#input") == "/brief" and not posted
        page.press("#input", "Enter")
        page.wait_for_selector(".assistant .content")
        page.fill("#input", "/fo")
        page.locator("#commands button").first.click()
        assert page.input_value("#input") == "/focus 25"
        assert page.is_hidden("#timeLeft")
        page.fill("#input", "/task Private example")
        page.press("#input", "Enter")
        page.wait_for_selector(".assistant:has-text('Added to Tasks')")
        assert not posted
        page.click("#options")
        assert page.is_disabled("#pinChat") and page.is_disabled("#renameChat")
        page.keyboard.press("Escape")
        page.fill("#input", "Explain a loop")
        page.press("#input", "Enter")
        page.wait_for_selector(".codeBlock")
        assert page.locator(".codeBlock pre").inner_text() == "const n = '<b>safe</b>';\n"
        assert page.locator(".codeBlock pre b").count() == 0
        page.click(".codeBlock button")
        assert page.evaluate("window.copied") == "const n = '<b>safe</b>';\n"
        page.click("#latest")
        page.wait_for_selector("#latest", state="hidden")
        assert len(posted) == 1 and "Private example" not in str(posted)
        page.keyboard.press("Control+k")
        page.fill("#toolsBody input", "Private example")
        assert page.is_visible("#toolsBody :text('No matching chats.')")
        page.fill("#toolsBody input", "Explain a loop")
        assert page.is_visible("#toolsBody .clip")
        page.keyboard.press("Escape")
        assert page.locator(".content h3").inner_text() == "Example"
        assert page.locator(".answerTable td strong").inner_text() == "Code"
        assert page.locator(".answerTable td.end").inner_text() == "<img>"
        assert page.locator(".answerTable img").count() == 0
        assert page.evaluate("document.querySelector('main').scrollWidth <= innerWidth")
        page.click("#options")
        page.click("#renameChat")
        page.fill("#chatName", "Loop notes")
        page.press("#chatName","Enter")
        page.click("#options")
        page.click("#pinChat")
        page.fill("#input", "My unfinished draft")
        page.keyboard.press("Control+i")
        assert not page.input_value("#input")
        page.fill("#input", "5% of 200")
        page.press("#input","Enter")
        page.wait_for_selector(".assistant:has-text('= 10')")
        if width < 820:
            page.click("#menu")
        assert page.locator("#history button").first.inner_text() == "Loop notes"
        page.click("#history button.pinned")
        assert page.input_value("#input") == "My unfinished draft"
        saved = page.evaluate("JSON.parse(localStorage.getItem('optimus.chats.v2'))")
        assert saved[0]["pinned"] and saved[0]["title"] == "Loop notes"
        assert "unfinished draft" not in str(saved) and "Private example" not in str(saved)
        page.reload()
        assert page.locator("#history .pinned").text_content() == "Loop notes"
        assert len(posted)==1
        assert not errors, errors
        print("PASS", width, "pinned chats, drafts, tables, cached artwork, motion, commands, code, jump and private search")
        page.close()


with TemporaryDirectory() as home:
    env={k:v for k,v in os.environ.items() if not k.startswith("OPTIMUS_")}
    env.update(HOME=home,OPTIMUS_API_KEY="gsk_"+"fixture"*4,OPTIMUS_VISION_MODEL="vision-test")
    app=Popen(["node","--input-type=module","--eval",fixture],env=env,stdout=PIPE,text=True)
    try:
        assert "127.0.0.1:8787" in app.stdout.readline()
        with sync_playwright() as p:
            b=p.chromium.launch(executable_path=os.getenv("CHROME_BIN"))
            run(b)
            check_activation(b)
            check_workspace_tools(b)
            b.close()
    finally:
        app.terminate()
        app.wait(timeout=10)
