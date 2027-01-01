import {getDatabase, ref, get, update, onValue} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js'

import {profile} from './profile.js'

const ui = window.tierApp
const el = id => document.getElementById(id)
let current, generation = 0

export async function switchList(app, user) {
  const turn = ++generation
  if (!current && !user) return
  current?.dispose()
  current = null
  await ui.localReady
  if (turn !== generation) return
  ui.busy = false
  if (!user) {
    ui.mount(null)
    const guest = await ui.guest()
    if (turn === generation) ui.show(guest)
    return
  }
  const db = getDatabase(app)
  const base = 'users/' + user.uid
  const path = key => ref(db, base + '/' + key)
  let online = false, snapshot = null, failed = false
  const copy = el('copyGuest')
  const stops = []
  function status() {
    if (turn !== generation) return
    const text = failed ? 'Ошибка доступа к облаку' : !online ? 'Нет связи с облаком'
      : !snapshot ? 'Загрузка облака…' : ui.busy ? 'Синхронизация…' : 'Сохранено в облаке'
    el('status').textContent = el('syncState').textContent = text
    copy.disabled = !online || failed || !snapshot || ui.busy
  }
  function paint(id) {
    if (turn !== generation) return
    ui.busy = false
    if (!snapshot) return status()
    const rows = Object.entries(snapshot).map(([id,a]) => ({
      ...a, id, key:a.name.toLowerCase().replaceAll('ё','е')
    }))
    ui.show(rows, rows.find(a=>a.id===id))
  }
  const driver = {
    status, paint,
    dispose: () => stops.forEach(stop => stop()),
    async picture(id) {
      const result = await get(path('pics/' + id))
      if (turn !== generation) throw Error()
      return result.val()
    },
    async change({old,a,pic,rebalance}) {
      if (!online || failed) throw Error()
      status()
      const changes = {}
      if (rebalance) {
        Object.entries(snapshot).sort((a,b)=>a[1].pos-b[1].pos)
          .forEach(([id],i)=>{if(id!==old?.id)changes['cards/'+id+'/pos']=(i+1)*1024})
      }
      const id = a?.id || old.id
      changes['cards/'+id] = a ? fields(a) : null
      if (!a || pic!==undefined) changes['pics/'+id] = pic || null
      await update(ref(db,base), changes)
    }
  }
  current = driver
  stops.push(profile(db, user.uid))
  ui.mount(driver)
  status()
  stops.push(onValue(ref(db,'.info/connected'), s => {online = s.val()===true; status()}))
  stops.push(onValue(path('cards'), s => {
    snapshot = s.val() || {}
    if (!ui.busy) paint()
  }, () => {failed = true; status()}))
  copy.onclick = async () => {
    if (!confirm('Добавить гостевые карточки и постеры в этот аккаунт? Копия на устройстве останется. Существующие карточки с тем же ID пропускаются.')) return
    ui.busy = true
    status()
    el('logout').disabled = true
    try {
      const list = (await ui.guest()).filter(x => !snapshot[x.id])
      for (let i=0;i<list.length;i+=12) {
        const batch = {}
        for (const a of list.slice(i,i+12)) {
          batch['cards/'+a.id] = fields(a)
          if (a.size) batch['pics/'+a.id] = await ui.guestPic(a.id)
        }
        if (turn!==generation || !online) throw Error()
        await update(ref(db,base),batch)
      }
      el('accountError').textContent = 'Добавлено карточек — ' + list.length
    } catch {
      el('accountError').textContent = 'Копирование прервалось. Повтори, чтобы добавить оставшиеся карточки.'
    } finally {
      el('logout').disabled = false
      paint()
    }
  }
}

function fields({name,type,grade,pos,size}) {
  return {name,type,grade,pos,size}
}
