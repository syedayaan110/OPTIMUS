"""Run a pairing session in Chromium against an in-memory WebView2 message adapter."""
import os
from threading import Thread
from functools import partial
from http.server import ThreadingHTTPServer
from browser import Quiet, ROOT, sync_playwright

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'web'))) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=p.chromium.launch(executable_path=os.getenv('CHROME_BIN'))
    page=browser.new_page()
    page.set_default_timeout(8000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("""window.wire=new EventTarget();
    window.chrome=window.chrome||{};
    window.chrome.webview=wire;
    wire.messages=[];
    wire.postMessage=raw=>{
      const m=JSON.parse(raw);
      wire.messages.push(m);
      if(m.op==='peerList')wire.dispatchEvent(new MessageEvent('message',{data:{id:m.id,op:'peerList',addresses:['192.168.1.22']}}));
      if(m.op==='peerStart')wire.dispatchEvent(new MessageEvent('message',{data:{id:m.id,op:'peerReady'}}));
    };""")
    page.goto('http://127.0.0.1:%s/'%server.server_port)
    for i in ['password','confirm']:page.fill('#'+i,'mock-test-only-notebook')
    page.click('#go')
    page.click('#askTab')
    page.click('#wake')
    assert page.evaluate('wire.messages.at(-1).op')=='wake'
    page.click('#silence')
    assert page.evaluate('wire.messages.at(-1).op')=='stop'
    page.click('#settings')
    page.click('#beginPair')
    page.click('#startPair')
    def wait_until(check):
        for _ in range(160):
            if page.evaluate(check):return
            page.wait_for_timeout(50)
        raise AssertionError(check)
    wait_until("document.querySelector('#key').textContent.length===39")
    page.evaluate("""async()=>{
      const bytes=new Uint8Array($('key').textContent.replaceAll(' ','').match(/../g).map(x=>parseInt(x,16)));
      const key=await Replica.importKey(bytes);
      const nonce=Replica.hex(Replica.rand(16)),iv=Replica.rand(12);
      const obj={v:1,items:[{id:'2'.repeat(24),type:'note',text:'paired text',at:122}],removed:[]};
      const additionalData=new TextEncoder().encode('OPT4-Q-'+nonce);
      const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,new TextEncoder().encode(JSON.stringify(obj)));
      const packet=btoa(String.fromCharCode(...iv,...new Uint8Array(encrypted)));
      wire.dispatchEvent(new MessageEvent('message',{data:{id:link,op:'peerData',packet,nonce}}));
    }""")
    wait_until("wire.messages.at(-1).op==='peerReply'")
    assert page.evaluate("wire.messages.at(-1).text.length>100 && !JSON.stringify(wire.messages).includes('paired text')")
    assert page.locator('#key').inner_text()==''
    page.click('#library')
    assert 'paired text' in page.locator('#all').inner_text()
    page.click('#lock')
    assert page.evaluate("pairKey===null && wire.messages.some(m=>m.op==='peerStop') && !localStorage.getItem('optimus.v1').includes('paired text')")
    assert not errors,errors
    browser.close()
    server.shutdown()
    print('Pairing UI, encrypted receipt, saved entry, lock and wake/stop dispatch passed.')
