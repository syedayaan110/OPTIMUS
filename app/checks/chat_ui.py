"""Exercise the offline UI with an isolated host adapter. No network or real vault."""
import os
from threading import Thread
from functools import partial
from http.server import ThreadingHTTPServer
from browser import Quiet, ROOT, sync_playwright

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'web'))) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=p.chromium.launch(executable_path=os.getenv('CHROME_BIN'))
    for width in [1024,410]:
        page=browser.new_page(viewport={"width":width,"height":705})
        page.set_default_timeout(4500)
        errors=[]
        url='http://127.0.0.1:%s/'%server.server_port
        page.on("pageerror",lambda exc:errors.append(str(exc)))
        page.on("request",lambda r:errors.append(r.url) if not r.url.startswith(url) else None)
        page.add_init_script("""window.wire=new EventTarget();
        window.chrome=window.chrome||{};window.chrome.webview=wire;
        wire.messages=[];window.send=data=>wire.dispatchEvent(new MessageEvent('message',{data}));
        wire.postMessage=raw=>{
          if(raw.startsWith('OPT1:')){window.sealed=raw.slice(5);return;}
          const m=JSON.parse(raw);wire.messages.push(m);
          if(m.op==='desktopInfo')send({id:m.id,op:m.op,model:'Qwen3 4B'});
        };""")
        page.goto(url)
        page.wait_for_selector("#conversation")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if width==1024 and os.getenv("CHAT_CAPTURE"):
            page.screenshot(path=os.environ["CHAT_CAPTURE"])
        page.fill('#chatInput','What is 2 + 2?')
        page.press('#chatInput','Enter')
        assert page.evaluate("wire.messages.at(-1).op==='bundled'")
        page.evaluate("send({id:activeRequest,op:'partial',text:'4'})")
        assert page.inner_text('.answer')=='4'
        page.evaluate("send({id:activeRequest,op:'bundled',text:'Offline Qwen · verify\\n4'})")
        page.fill('#chatInput','Add 10.')
        page.click('#chatSend')
        assert page.evaluate("wire.messages.at(-1).text.includes('Assistant 4')")
        page.click('#chatStop')
        page.evaluate("send({id:activeRequest-1,op:'bundled',text:'Late result'})")
        assert page.locator('.answer').last.inner_text()=='Stopped.'
        page.fill('#chatInput','latest Python version')
        page.click('#chatSend')
        assert page.is_visible('#reviewSearch') and page.evaluate("wire.messages.at(-1).op!=='lookup'")
        page.click('#runSearch')
        assert page.evaluate("wire.messages.at(-1).op==='lookup' && wire.messages.at(-1).text==='latest Python version'")
        page.evaluate("""send({id:activeRequest,op:'lookup',payload:JSON.stringify({reply:'Evidence [1]',sources:[
            {title:'Python',url:'https://www.python.org/downloads/'},{title:'bad',url:'javascript:bad'}]})})""")
        assert page.locator('.source').count()==1
        assert page.get_attribute('.source','href')=='https://www.python.org/downloads/'
        page.click('#transferChat')
        page.fill('#movePassword','temporary test passphrase')
        page.click('#moveSave')
        page.wait_for_selector('#moveChat',state='hidden')
        import base64
        encrypted=base64.b64decode(page.evaluate('window.sealed'))
        assert encrypted.startswith(b'OPT1') and b'Python' not in encrypted
        page.click('#resetChat')
        page.click('#transferChat')
        page.fill('#movePassword','temporary test passphrase')
        page.set_input_files('#moveFile',{'name':'Chat.optimus','mimeType':'application/octet-stream','buffer':encrypted})
        page.wait_for_selector('.answer')
        assert page.inner_text('.answer')=='Evidence [1]'
        page.click('#goNotebook')
        assert page.is_visible('#gate')
        assert not page.inner_text('#turns')
        page.click('#goChat')
        assert page.is_visible('#conversation')
        page.fill('#chatInput','my OTP 123456')
        page.click('#chatSend')
        assert page.evaluate("!JSON.stringify(wire.messages).includes('123456')")
        assert not errors,errors
        print('Desktop chat UI passed at',width)
        page.close()
    browser.close()
    server.shutdown()
