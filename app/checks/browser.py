"""Run against a modern Chromium with Playwright. No external requests allowed."""
import json
import os
from pathlib import Path
from threading import Thread
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PW = 'a demo phrase for test only'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

def check(browser, url, width):
    context=browser.new_context(viewport={'width':width,'height':780},accept_downloads=True)
    errors=[]
    page=context.new_page()
    page.set_default_timeout(6000)
    page.on('pageerror',lambda exc:errors.append(str(exc)))
    page.on('request',lambda r:errors.append(r.url) if not r.url.startswith(url) else None)
    page.goto(url)
    page.wait_for_selector('#go')
    def until(condition):
        for _ in range(100):
            if page.evaluate(condition):
                return
            page.wait_for_timeout(50)
        raise AssertionError(condition)
    def click(key):
        page.locator('#'+key).click()
    def unlock():
        page.fill('#password',PW)
        click('go')
        page.wait_for_selector('#desk')
    def submit(text,apply=True):
        page.fill('#command',text)
        click('preview')
        if apply:
            click('apply')
            page.wait_for_selector('#result')
            return page.inner_text('#result')
    def fits():
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    def raw():
        return page.evaluate('Vault.raw()')
    def items():
        return page.evaluate('session.db.items')
    fits()
    page.fill('#confirm',PW)
    unlock()
    assert items()==[]
    assert 'Revise Python' in submit('task Revise Python && expense 45.25 tea && prepare my week')
    assert '₹45.25' in page.inner_text('#overview')
    assert len(items())==2 and 'Revise Python' not in raw()
    fits()
    before=raw()
    click('askTab')
    assert page.is_checked('#deep') and page.is_checked('#web')
    page.fill('#askInput','What should I do today?')
    click('askLocal')
    assert 'Revise Python' in page.inner_text('#reply')
    page.fill('#askInput','How much have I spent?')
    click('askLocal')
    assert '45.25' in page.inner_text('#reply')
    page.fill('#askInput','machine learning')
    click('research')
    assert page.is_visible('#onlineReview')
    assert 'Crossref' in page.inner_text('#outgoing')
    assert 'Revise Python' not in page.inner_text('#outgoing')
    click('abort')
    page.fill('#askInput','my OTP 123456')
    click('research')
    assert not page.is_visible('#onlineReview')
    assert raw()==before
    fits()
    click('home')
    assert not page.input_value('#askInput')
    assert not page.text_content('#reply')
    submit('task should rollback && expense invalid',False)
    assert raw()==before and page.is_visible('#error')
    submit('note OTP 123456',False)
    assert not page.is_visible('#proposal') and raw()==before
    submit('note <img src=x onerror=alert(1)>')
    assert page.locator('#recent img').count()==0
    click('undo')
    until('session.db.items.length===2')
    submit('zirconium recap',False)
    page.select_option('#steps select','habit')
    page.check('#learn')
    click('apply')
    until('session.db.training.length===1')
    submit('zirconium recap',False)
    assert page.input_value('#steps select')=='habit'
    click('cancel')
    page.locator('#recent .forget').first.click()
    page.locator('#recent .forget').first.click()
    until('session.db.training.length===0')
    assert page.is_disabled('#undo')
    assert 'چائے' in submit('یاد رکھو چائے && find چائے')
    submit('card Python | language')
    page.get_by_text('Reveal',exact=True).click()
    page.get_by_text('Got it',exact=True).click()
    until('session.db.items[0].level===1')
    click('library')
    page.fill('#query','Python')
    assert page.locator('#all .entry').count()==2
    fits()
    page.fill('#query','')
    page.locator('#all .buttons').get_by_text('Done',exact=True).click()
    until('session.db.items.some(e=>e.done)')
    original=items()
    click('settings')
    with page.expect_download() as d:
        click('export')
    backup=d.value.path().read_bytes()
    assert backup.decode()==raw()
    click('lock')
    assert not page.is_visible('#desk')
    assert 'Revise Python' not in page.text_content('body').replace('task Revise loops','')
    page.reload()
    page.fill('#password','this is not it')
    click('go')
    page.wait_for_selector('#error')
    assert not page.is_visible('#desk')
    unlock()
    assert items()==original
    page.evaluate('localStorage.clear()')
    page.reload()
    def restore(data):
        page.set_input_files('#file',{'name':'copy.json','mimeType':'application/json','buffer':data})
    tampered=json.loads(backup)
    tampered['data']='ABCD'+tampered['data'][4:]
    restore(json.dumps(tampered).encode())
    page.fill('#password',PW)
    click('go')
    page.wait_for_selector('#error')
    assert raw() is None
    restore(backup)
    unlock()
    assert items()==original
    page.evaluate('lastActive=0')
    page.wait_for_selector('#gate',timeout=8000)
    assert not errors,errors
    context.close()
    print('Browser checks passed at',width,'px')
if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'web'))) as server, sync_playwright() as p:
        Thread(target=server.serve_forever,daemon=True).start()
        browser=p.chromium.launch(executable_path=os.getenv('CHROME_BIN'))
        for width in (360,920):
            check(browser,'http://127.0.0.1:%s/'%server.server_port,width)
        browser.close()
        server.shutdown()
