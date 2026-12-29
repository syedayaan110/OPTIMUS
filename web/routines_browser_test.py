"""Local and hosted-mode browser checks, with synthetic research and vision responses."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

def exercise(browser, width, remote):
    page=browser.new_page(viewport={"width":width,"height":815},reduced_motion="reduce")
    page.set_default_timeout(24000)
    errors,vision,queries=[],[],[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    def research(route):
        queries.append(route.request.post_data_json)
        route.fulfill(json={"reply":"A new release [1]","sources":[{"title":"Release","url":"https://example.org"}]})
    def inspect(route):
        vision.append(route.request.post_data_json)
        route.fulfill(json={"steps":[{"text":"Select General","x":30,"y":40},{"text":"Choose Language"}]})
    page.route('**/api/research',research)
    page.route('**/api/vision',inspect)
    page.route('**/api/engines',lambda r:r.fulfill(json={"models":["local-vision"]}))
    def static(route):
        path=route.request.url.split('example.test/')[1] or 'index.html'
        if path.startswith('api/'):return route.fallback()
        route.fulfill(path='public/'+path)
    if remote:
        page.route("https://example.test/**", static)
        page.route("https://example.test/api/shared", lambda r: r.fulfill(json={"enabled": False}))
    page.goto('https://example.test/' if remote else 'http://127.0.0.1:8787/')
    def submit(q):
        page.fill("#input", q)
        assert page.input_value("#input") == q
        page.press("#input", "Enter")
    def close():
        page.keyboard.press("Escape")
        page.wait_for_selector("dialog[open]", state="detached")
    def schedule():
        page.click('#routineBody button.primary')
        page.wait_for_selector('.job')
    submit('Remind me in 25 minutes to get water')
    assert page.input_value('#jobText')=='get water'
    schedule()
    page.get_by_text("Run now",exact=True).first.click()
    page.click('#routineInbox')
    page.locator('#routineBody .activity').first.click()
    page.get_by_text("Snooze 10 min",exact=True).click()
    page.wait_for_selector('#routineBody .job')
    assert page.evaluate("document.querySelector('main').scrollWidth<=innerWidth")
    close()
    submit("Follow up on my study plan every weekday at 7 pm")
    schedule()
    page.get_by_text("Progress",exact=True).first.click()
    page.fill('#routineBody textarea','Solved 20 questions')
    page.get_by_text("Save update",exact=True).click()
    page.wait_for_selector('text=Solved 20 questions')
    page.get_by_text("Continue in chat",exact=True).click()
    assert 'Solved 20 questions' in page.input_value('#input')
    assert not queries
    page.fill('#input','')
    if remote:
        submit("Track Python releases daily at 9 am")
        assert not queries
        page.check('#approveSearch')
        schedule()
        page.get_by_text("Run now",exact=True).first.click()
        page.wait_for_selector('text=Research ready',timeout=21000)
        assert queries==[{'question':'Python releases'}]
        close()
    page.reload()
    page.wait_for_selector('#agenda')
    if remote:page.wait_for_selector('#unread')
    else:assert page.is_hidden('#unread')
    page.click('#mode')
    if remote:
        page.fill('#key','gsk_'+'synthetic'*5)
        page.fill('#modelId','vision-example')
    else:
        page.select_option('#ollamaModel','local-vision')
    page.click('#save')
    page.click('#screenQuick')
    page.set_input_files('#photo','public/icon-192.png')
    page.wait_for_selector('#frame')
    page.fill('#guideQuestion','Show me a control')
    assert not vision
    page.once('dialog',lambda d:d.dismiss())
    page.click('#inspect')
    assert not vision
    page.once('dialog',lambda d:d.accept())
    page.click('#inspect')
    page.wait_for_selector('#guidePin')
    assert len(vision)==1 and vision[0]['jpeg'].startswith('/9j/')
    assert vision[0]['provider']==('groq' if remote else 'ollama')
    page.click('#nextStep')
    assert not page.is_visible('#guidePin')
    close()
    page.wait_for_function("document.querySelector('#frame').width===1")
    assert 'jpeg' not in page.evaluate("JSON.stringify(localStorage)")
    assert not errors, errors
    print("PASS",width,"hosted" if remote else "local","scheduling, snooze, goal notes, inbox persistence, image approval and cleanup")
    page.close()

def tab_controls(browser):
    page=browser.new_page()
    page.set_content('<label>Search<input type="search"></label><button onclick="this.textContent=\'Finished\'">Next</button><input type="password" placeholder="Code"><button>Close</button><button>Close</button><button>Pay</button>')
    script=Path('../browser-guide/actions.mjs').read_text().split('export function pageStep')[1]
    page.evaluate('window.pageStep = function pageStep'+script+';void 0')
    def step(op,action,label,**kwargs):
        return page.evaluate("([op,s])=>window.pageStep(op,s)",[op,dict(type=action,label=label,**kwargs)])
    assert step('preview','type','Search',value='optics')['ready']
    assert not page.input_value('input[type=search]')
    assert step('apply','type','Search',value='optics')['ok']
    assert page.input_value('input[type=search]')=='optics'
    assert step('preview','click','Pay').get('error')
    assert step('preview','type','Code',value='a').get('error')
    assert len(step('preview','click','Close')['options'])==2
    assert step('preview','click','Next')['ready']
    page.evaluate("document.querySelector('button').textContent='Send'")
    assert step('apply','click','Next').get('error')
    page.evaluate("document.querySelector('button').textContent='Next'")
    assert step('preview','click','Next')['ready']
    page.keyboard.press("Escape")
    assert step('apply','click','Next').get('error')
    assert step('preview','click','Next')['ready']
    assert step('apply','click','Next')['ok']
    assert page.locator('button').first.inner_text()=='Finished'
    print('PASS page actions in Chromium fixture, sensitive controls, ambiguity, stale-target rejection and Escape')
    page.close()

if __name__=='__main__':
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.getenv('CHROME_BIN'))
        tab_controls(b)
        exercise(b,1280,False)
        exercise(b,320,True)
        b.close()
