from pathlib import Path
import sys
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome')
    p=browser.new_page()
    p.set_default_timeout(12000)
    p.goto(sys.argv[1] if len(sys.argv)>1 else Path('index.html').resolve().as_uri())
    p.wait_for_selector('.row')
    def motion():
        return p.evaluate("""['train','clouds','stars','meteor'].map(s=>{
            const style=getComputedStyle(document.querySelector('.'+s))
            return s==='stars'?style.opacity:style.transform
        })""")
    before=motion()
    p.wait_for_timeout(450)
    after=motion()
    assert all(x!=y for x,y in zip(before[:3],after[:3]))
    p.click('#motion')
    p.wait_for_timeout(150)
    paused=motion()
    p.wait_for_timeout(400)
    assert paused==motion()
    p.reload()
    p.wait_for_selector('.row')
    expect(p.locator('.panorama')).to_have_class('panorama still paused')
    p.click('#motion')
    p.emulate_media(reduced_motion='reduce')
    p.wait_for_timeout(200)
    assert motion()[0]=='none'
    for width in [320,375,390,412,760,820,1024,1440]:
        p.set_viewport_size(dict(width=width,height=840))
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"),width
    p.evaluate("""() => indexList(Array.from({length:235},(_,i)=>meta({id:String(i),type:'Фильм',name:'Test '+i,grade:'A'},i)))""")
    p.click('#snapshot')
    expect(p.locator('#shotStatus')).to_contain_text('1 из 2')
    p.click('#shotTools button:has-text("Далее")')
    expect(p.locator('#shotStatus')).to_contain_text('2 из 2')
    assert p.locator('#shotView img').evaluate('async el=>{await el.decode();return el.naturalWidth}')==2160
    p.click('#capture .close')
    p.fill('#query','Test 230')
    p.click('#snapshot')
    expect(p.locator('#shotStatus')).to_contain_text('По текущему фильтру · 1 ')
    print('Train, layers, pause, reduced motion, widths, large and filtered PNG OK')
