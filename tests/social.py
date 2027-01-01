from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import threading,uuid
from playwright.sync_api import sync_playwright
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:%s/'%server.server_port
uid='test'+uuid.uuid4().hex[:8]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome')
 b.on('disconnected',lambda:server.shutdown())
 def page(user):
  p=b.new_page()
  p.set_default_timeout(9000)
  p.on('pageerror',lambda e: print('ERROR',e))
  p.on('console',lambda m:print(m.text[:160]) if m.type in ('warning','error') else None)
  s=Path('account.js').read_text(encoding='utf-8-sig')
  s=s.replace('const app = initializeApp(config)',"""const app=initializeApp({...config,projectId:'demo-tierlist',databaseURL:'https://demo-tierlist-default-rtdb.firebaseio.com'})
  const mod=await import(sdk+'firebase-database.js')
  const database=mod.getDatabase(app)
  mod.connectDatabaseEmulator(database,'127.0.0.1',9393,%s)
  window.readPath=k=>mod.get(mod.ref(database,k)).then(s=>s.val(),()=>false)
  window.putPath=(k,v)=>mod.set(mod.ref(database,k),v).then(()=>true,()=>false)
  """%("{mockUserToken:{sub:'"+user+"'}}" if user else '{}'))
  s=s.replace('api.onAuthStateChanged(auth, user => {','window.testUser = user => {').replace('  })\n}\n\nconnect()',"""  }
  window.testUser(%s)
}

connect()"""%("{uid:'"+user+"'}" if user else 'null'))
  assert 'connectDatabaseEmulator' in s and 'window.testUser = user' in s
  p.route('**/account.js*',lambda r:r.fulfill(body=s,content_type='text/javascript'))
  p.goto(url)
  p.wait_for_function('window.testUser && !document.querySelector("main").inert && '+('document.querySelector("#status").textContent.includes("облаке")' if user else 'true'))
  return p
 a=page(uid)
 for tab in a.locator('#tabs button').all():
  tab.click()
  for opener in ['#create','.row:nth-child(3) .add']:
   a.click(opener)
   assert a.locator('#kind').is_hidden() and a.input_value('#kind')=='Без типа'
   assert a.input_value('#tier')==('S' if opener=='#create' else 'B')
   a.click('#editor .close')
 print('all tabs default to auto')
 a.locator('#tabs button').first.click()
 # Use fixture responses, keeping the real search form and image pipeline.
 a.click('#create')
 assert a.input_value('#kind')=='Без типа' and a.locator('#kind').is_hidden()
 poster=a.locator('#editor').screenshot()
 a.route('https://static.tvmaze.com/test.png',lambda r:r.fulfill(body=poster,content_type='image/png'))
 a.route('https://upload.wikimedia.org/test.png',lambda r:r.fulfill(body=poster,content_type='image/png'))
 a.route('https://api.tvmaze.com/search/**',lambda r:r.fulfill(json=[
  dict(show=dict(id=i,name='Example',image=dict(medium='https://static.tvmaze.com/test.png'),language=lang,type=genre))
  for i,(lang,genre) in enumerate([('Japanese','Animation'),('English','Scripted')])]))
 a.route('https://en.wikipedia.org/w/api.php**',lambda r:r.fulfill(json=dict(query=dict(pages={
  '1':dict(title='Example (film)',description='2021 film',index=1,original=dict(width=200,height=300,source='https://upload.wikimedia.org/test.png'))
 }))))
 for kind in ['Фильм','Аниме','Сериал']:
  a.fill('#nameField','Example')
  a.click('#find')
  a.locator('[data-kind="'+kind+'"]').click()
  a.wait_for_function("document.querySelector('#save').disabled===false")
  assert a.input_value('#kind')==kind and a.locator('#kind').is_hidden()
 a.click('#correctKind')
 assert a.locator('#kind').is_visible()
 a.click('#editor .close')
 print('automatic category OK')
 c=page(uid)
 d=page(uid+'other')
 def add(p,n,g,photo=False):
  p.click('#create');p.fill('#nameField',n);p.select_option('#tier',g)
  if photo:p.set_input_files('#poster',dict(name='poster.png',mimeType='image/png',buffer=p.locator('#editor').screenshot()))
  p.click('#save');p.wait_for_selector('#editor',state='hidden')
 add(a,'Матрица','A',True)
 c.wait_for_selector('.card img[src]')
 assert d.evaluate("readPath('users/"+uid+"/cards')")==False
 assert not d.evaluate("putPath('users/"+uid+"/cards',null)")
 assert not d.locator('.card').count()
 c.drag_and_drop('.card','.row:first-child .lane')
 a.wait_for_selector('.row:first-child .card')
 a.wait_for_selector('.card img[src]')
 src=a.locator('.card img').get_attribute('src')
 a.click('.card',button='right')
 c.wait_for_selector('.card',state='detached')
 a.click('#undos button')
 c.wait_for_selector('.row:first-child .card img[src]')
 assert c.locator('.card img').get_attribute('src')==src
 print('sync, isolation, cover, drag and cloud undo OK')
 a.click('#account')
 a.fill('#nickname','Тестовый зритель')
 a.locator('#avatars button').nth(2).click()
 assert a.locator('#avatars button').nth(2).get_attribute('aria-pressed')=='true'
 a.set_input_files('#avatarFile',dict(name='icon.png',mimeType='image/png',buffer=b'bad file'))
 a.wait_for_function("document.querySelector('#avatarInfo').textContent.includes('корректный')")
 a.set_input_files('#avatarFile',dict(name='icon.png',mimeType='image/png',buffer=a.locator('#avatarPreview').screenshot()))
 a.wait_for_function("document.querySelector('#avatarPreview').naturalWidth===192")
 a.click('#saveProfile')
 a.wait_for_function("document.querySelector('#profileMsg').textContent.includes('закрыт')")
 assert d.evaluate("readPath('users/"+uid+"/profile')")==False
 a.check('#visible');a.click('#saveProfile')
 a.wait_for_function("document.querySelector('#profileMsg').textContent.includes('опубликован')")
 assert d.evaluate("readPath('users/"+uid+"/profile')")['nickname']=='Тестовый зритель'
 assert d.evaluate("readPath('users/"+uid+"/cards')")==False
 print('profile OK')
 a.check('#publishList');a.click('#saveProfile')
 a.wait_for_function("document.querySelector('#profileMsg').textContent.includes('опубликован')")
 a.evaluate('Object.defineProperty(navigator, "clipboard", {value:{writeText:t=>window.copied=t}})')
 a.click('#copyEmbed')
 embed=a.evaluate('window.copied')
 assert 'embed=1' in embed
 visitor=b.new_page()
 visitor.set_default_timeout(10000)
 visitor.on('console',lambda m:print(m.text[:180]))
 visitor.on('pageerror',lambda e:print(e))
 script=Path('public.js').read_text(encoding='utf-8-sig').replace('const db = getDatabase(initializeApp(config))',"""const db=getDatabase(initializeApp({...config,projectId:'demo-tierlist',databaseURL:'https://demo-tierlist-default-rtdb.firebaseio.com'}))
  const em=await import(sdk+'firebase-database.js')
  em.connectDatabaseEmulator(db,'127.0.0.1',9393)""")
 assert 'connectDatabaseEmulator' in script
 visitor.route('**/public.js',lambda r:r.fulfill(body=script,content_type='text/javascript'))
 class Host(Handler):
  def do_GET(self):
   self.send_response(200);self.send_header('Content-type','text/html');self.end_headers();self.wfile.write(embed.encode())
 host=ThreadingHTTPServer(('127.0.0.1',0),Host)
 threading.Thread(target=host.serve_forever,daemon=True).start()
 visitor.goto('http://localhost:%s/'%host.server_port)
 frame=visitor.frame_locator('iframe')
 frame.locator('figure img').wait_for()
 frame.locator('#face[src^="data:image/png"]').wait_for()
 assert frame.locator('figcaption').inner_text()=='Матрица'
 assert not frame.locator('input').count()
 assert not d.evaluate("putPath('users/"+uid+"/cards',null)")
 print('third party iframe OK')
 add(d,'Матрица','B')
 d.click('#compare');d.fill('#friendURL',url+'profile.html?id='+uid)
 d.click('#compareForm button')
 d.wait_for_selector('#pairs table')
 print(d.locator('#score').inner_text())
 assert '0%' in d.locator('#score').inner_text()
 assert d.locator('#pairs td').last.inner_text()=='S'
 d.click('#comparison .close')
 a.locator('#avatars button').nth(4).click()
 a.uncheck('#publishList');a.click('#saveProfile')
 frame.locator('figure').first.wait_for(state='detached')
 frame.locator('#face[src^="data:image/svg"]').wait_for()
 print('revoked, custom PNG and preset OK')


 d.click('#compare');d.click('#compareForm button')
 d.wait_for_function("document.querySelector('#score').textContent.includes('скрыт')")
 print('private comparison denied')
 a.click('#accountPanel .close')
 a.locator('.card').first.click()
 a.fill('#nameField','Не сохранять')
 a.evaluate('testUser(null)')
 a.wait_for_function("document.querySelector('#status').textContent.includes('локально')")
 assert not a.locator('.card').count()
 assert a.input_value('#nameField')=='' and a.input_value('#nickname')==''
 assert not a.locator('#preview').get_attribute('src')
 assert not a.locator('#avatarPreview').get_attribute('src')
 assert not a.locator('#profileLink').get_attribute('href')
 assert a.evaluate("['copyGuest','copyLink','copyEmbed','uploadAvatar'].every(id=>!document.getElementById(id).onclick)")
 print('sign-out cleanup OK')
 add(a,'Гость','B')
 a.evaluate("testUser({uid:'"+uid+"'})")
 a.wait_for_selector('.row:first-child .card')
 assert a.locator('.card').count()==1
 a.on('dialog',lambda dialog:dialog.accept())
 a.click('#account');a.click('#copyGuest')
 a.wait_for_function("document.querySelector('#accountError').textContent.includes('1')")
 a.click('#copyGuest')
 a.wait_for_function("document.querySelector('#accountError').textContent.includes('0')")
 assert a.locator('.card').count()==2
 print('guest isolated, import idempotent')
 a.click('#accountPanel .close')
 a.locator('.row:first-child .card').click()
 a.fill('#nameField','Черновик')
 a.evaluate("window.originalNode=document.querySelector('.row:first-child .card')")
 add(c,'Другая запись','C')
 a.wait_for_function("document.querySelectorAll('.card').length===3")
 assert a.evaluate("window.originalNode.isConnected")
 a.click('#save')
 c.wait_for_function("document.querySelector('.row:first-child .card span').textContent==='Черновик'")
 a.locator('.row:first-child .card').click()
 a.fill('#nameField','Второй вариант')
 c.locator('.row:first-child .card').click();c.fill('#nameField','Первый вариант');c.click('#save')
 a.wait_for_function("document.querySelector('.row:first-child .card span').textContent==='Первый вариант'")
 a.click('#save');a.wait_for_selector('#keepDraft')
 assert a.input_value('#nameField')=='Второй вариант'
 a.click('#keepDraft')
 c.wait_for_function("document.querySelectorAll('.row:first-child .card').length===2")
 print('unrelated change, stable DOM and conflict recovery OK')
 host.shutdown()
