from pathlib import Path
import sys
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome')
    p=browser.new_page()
    p.goto(sys.argv[1] if len(sys.argv)>1 else Path('index.html').resolve().as_uri())
    p.wait_for_selector('.row')
    p.evaluate("""() => {
      window.sample = Array.from({length:10000},(_,i)=>meta({id:String(i),type:'Фильм',name:'Test '+i,grade:'A'},i))
      indexList(sample.slice(0,19))
    }""")
    expect(p.locator('.card')).to_have_count(19)
    expect(p.locator('.nav')).to_have_count(0)
    p.evaluate('indexList(sample)')
    for width in [1280,390,1500]:
        p.set_viewport_size(dict(width=width,height=820))
        p.wait_for_timeout(200)
        for fraction in [0,.5,1]:
            p.evaluate('v=>scrollTo(0,document.documentElement.scrollHeight*v)',fraction)
            p.wait_for_timeout(200)
            assert p.locator('.card').count()<400
            if fraction==1:expect(p.locator('[data-id="9999"]')).to_be_visible()
            if fraction==0:expect(p.locator('[data-id="0"]')).to_be_visible()
            if fraction==.5:expect(p.locator('[data-id="5000"]')).to_be_visible()
    p.fill('#query','Test 9999')
    expect(p.locator('.card')).to_have_count(1)
    print('19 continuous cards, 10k virtual scroll, resize and search OK')
