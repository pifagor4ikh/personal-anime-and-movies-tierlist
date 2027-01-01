from pathlib import Path
from tempfile import TemporaryDirectory
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import threading
from playwright.sync_api import sync_playwright,expect
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:%s/'%server.server_port
source=Path('account.js').read_text(encoding='utf8')
source=source.replace('initializeApp(config)',"initializeApp({...config,apiKey:'demo',projectId:'demo-tierlist'})").replace('const auth = api.getAuth(app)',"""const auth = api.getAuth(app)
  api.connectAuthEmulator(auth, 'http://127.0.0.1:9297',{disableWarnings:true})""").replace('api.signInWithPopup(auth, new api.GoogleAuthProvider())','api.signInAnonymously(auth)')
assert 'connectAuthEmulator' in source and 'signInAnonymously' in source
with TemporaryDirectory() as folder, sync_playwright() as pw:
    def start():
        ctx=pw.chromium.launch_persistent_context(folder,channel='chrome',headless=True)
        ctx.route('**/account.js*',lambda r:r.fulfill(body=source,content_type='text/javascript'))
        ctx.route('**/cloud.js*',lambda r:r.fulfill(body='export async function switchList(){}',content_type='text/javascript'))
        ctx.route('**/comparison.js*',lambda r:r.fulfill(body='export function setupCompare(){return ()=>{}}',content_type='text/javascript'))
        p=ctx.pages[0]
        p.set_default_timeout(12000)
        p.goto(url)
        p.wait_for_function('!document.querySelector("#login").disabled')
        return ctx,p
    ctx,p=start()
    p.click('#account')
    p.click('#login')
    expect(p.locator('#account')).to_have_text('Профиль')
    ctx.close()
    ctx,p=start()
    expect(p.locator('#account')).to_have_text('Профиль')
    p.click('#account')
    p.click('#logout')
    expect(p.locator('#account')).to_have_text('Войти')
    ctx.close()
    ctx,p=start()
    expect(p.locator('#account')).to_have_text('Войти')
    ctx.close()
    print('Browser restart, persisted login and explicit logout OK')
server.shutdown()
