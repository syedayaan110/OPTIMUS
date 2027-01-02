"""Offline browser integration. No real credentials or provider traffic."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os

root = Path(__file__).resolve().parents[1] / "workspace"
origin = "https://optimus-chat.vercel.app/"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROMIUM") or os.environ.get("CHROME_BIN"), args=["--no-sandbox"])
    for width, shared, mini in [(1280,False,True),(380,False,False),(360,True,False)]:
        calls, errors = [], []
        t = b.new_page(viewport={"width":width,"height":735},reduced_motion="reduce", service_workers="block")
        t.set_default_timeout(5000)
        t.on("pageerror",lambda err:errors.append(str(err)))
        t.on("console", lambda m:print(m.text[:150]) if m.type=="error" else None)
        def handle(r):
            req = r.request
            if not req.url.startswith(origin):
                errors.append(req.url)
                return r.abort()
            path = req.url[len(origin):]
            if path=="api/shared":
                if req.method=="GET":
                    return r.fulfill(json=dict(enabled=shared,name="Test",model="mock",version="a"*20))
                assert shared and "authorization" not in req.headers and req.headers["x-optimus-shared"]=="a"*20
                calls.append(req.post_data_json)
                return r.fulfill(json={"reply":"Reviewed" if len(calls)>1 else "Draft"})
            if path=="api/research":
                calls.append(req.post_data_json)
                return r.fulfill(json={"reply":"Evidence [1]","sources":[{"title":"Reference","url":"https://example.com/","version":"1.0"}],"checked":"2026-12-29T00:00:00Z"})
            file=root/("index.html" if path=="mini.html" else path)
            if not file.is_file():
                errors.append(path)
                return r.abort()
            r.fulfill(path=file)
        t.route("**/*",handle)
        t.add_init_script("""window.requests=[]; window.OptimusHost={send(raw){
          const req=JSON.parse(raw);requests.push(req);
          if(req.op==='generate' && !req.text.includes('pending example'))
            setTimeout(()=>window.optimusReply({id:req.id,text:requests.length>1?'Reviewed':'Draft'}),50);
        }}""")
        t.goto(origin+("mini.html" if mini else "index.html"))
        try:
            t.wait_for_function("document.documentElement.dataset.workspace==='3.3' && !document.querySelector('#modelName').textContent.includes('Connecting')")
            assert ("Shared" if shared else "0.5B" if mini else "4B") in t.inner_text("#modelName")
            assert t.evaluate("document.querySelector('main').scrollWidth <= innerWidth+1")
            if os.environ.get("CAPTURE"): t.screenshot(path="/tmp/opt"+str(width)+".png")
            t.click("#think")
            t.fill("#input","Explain a binary tree")
            t.press("#input","Enter")
            t.wait_for_selector("text=Reviewed")
            if shared:
                assert [c["mode"] for c in calls]==["reason","review"]
                assert not t.evaluate("requests")
            else:
                assert not calls and len(t.evaluate("requests"))==2
                t.fill("#input","pending example")
                t.press("#input","Enter")
                t.wait_for_function("requests.length===3")
                t.click("#stop")
                t.wait_for_selector("#send:enabled")
                assert t.evaluate("requests.at(-1).op")== "stop"
                t.fill("#input","latest Python version")
                t.press("#input","Enter")
                t.wait_for_selector("#review")
                assert not calls
                t.click("#lookup")
                t.wait_for_selector("text=Evidence",state="visible")
                assert calls==[{"question":"latest Python version"}]
            t.click("#mode")
            assert t.input_value("#engine")==("shared" if shared else "browser")
            t.click("#save")
            assert t.is_hidden("#dialog")
            before = len(calls), len(t.evaluate("requests"))
            for question, answer in [("/day","No open tasks"),("/tasks Study; Revise","Review and add tasks"),
                                     ("/recall reading","No saved preference"),("12.5% of 480","= 60")]:
                t.fill("#input",question)
                t.press("#input","Enter")
                t.wait_for_selector(".assistant:has-text('" + answer + "')")
            assert before == (len(calls), len(t.evaluate("requests")))
            assert "Study" not in t.evaluate("localStorage.getItem('optimus.chats.v2')")
            t.close()
        finally:
            assert not errors,errors
        print("PASS",width,"shared" if shared else "native")
    b.close()
