from playwright.sync_api import sync_playwright
from pathlib import Path
import json
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome')
 c=b.new_context()
 a=c.new_page()
 url=Path('index.html').resolve().as_uri()
 a.goto(url)
 a.wait_for_selector('.row')
 a.evaluate("""()=>{
 const original=write
 window.resume=new Promise(r=>window.release=r)
 let count=0
 write=async(stores,fn)=>{
   await original(stores,fn)
   if(stores.join()==='stage' && ++count===2){window.paused=true;await window.resume}
 }
 }""")
 payload={'format':'kadr1','items':[dict(name=str(i),type='Сериал',grade='A',photo='') for i in range(150)]}
 a.click('#openBackup')
 a.set_input_files('#restore',dict(name='test.json',mimeType='application/json',buffer=json.dumps(payload).encode()))
 a.wait_for_function('window.paused',timeout=4000)
 second=c.new_page()
 second.goto(url)
 second.wait_for_selector('.row')
 a.evaluate('window.release()')
 a.wait_for_selector('#backup',state='hidden',timeout=4000)
 assert a.locator('#tabs small').first.inner_text()=='150'
 a.reload();a.wait_for_selector('.row')
 assert a.locator('#tabs small').first.inner_text()=='150'
 a.bring_to_front();a.set_default_timeout(4000);a.on('dialog',lambda dialog:dialog.accept())
 a.click('#openBackup')
 def upload(data):
  a.set_input_files('#restore',dict(name='backup.json',mimeType='application/json',buffer=data))
 upload(json.dumps(payload).encode()[:-2])
 a.wait_for_function("document.querySelector('#issue').textContent.includes('Не удалось')")
 a.reload();a.wait_for_selector('.row')
 assert a.locator('#tabs small').first.inner_text()=='150'
 # Emulate an older tab clearing the shared stage during import.
 a.evaluate("""()=>{
 const original=write
 let count=0
 write=async(stores,fn)=>{
   await original(stores,fn)
   if(stores.join()==='stage' && ++count===2)await original(['stage'],s=>s.clear())
 }
 }""")
 a.click('#openBackup')
 upload(json.dumps(payload).encode())
 a.wait_for_function("document.querySelector('#issue').textContent.includes('Не удалось')")
 a.reload();a.wait_for_selector('.row')
 assert a.locator('#tabs small').first.inner_text()=='150'
 title='Ёлки "1" } ], \\'
 payload['items'][0]['name']=title
 a.click('#openBackup');upload(json.dumps(payload).encode())
 a.wait_for_selector('#backup',state='hidden')
 assert a.locator('.card span').first.inner_text()==title
 a.click('#openBackup')
 with a.expect_download() as dl:a.click('#download')
 data=Path(dl.value.path()).read_bytes()
 assert json.loads(data)==payload
 a.click('#openBackup');upload(data)
 a.wait_for_selector('#backup',state='hidden')
 a.reload();a.wait_for_selector('.row')
 assert a.locator('#tabs small').first.inner_text()=='150'
 print('150/150 preserved, concurrent tab, rollback and both formats OK')
