import {getDatabase, ref, get, update, onValue, onChildAdded, onChildChanged, onChildRemoved} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js'

import {profile} from './profile.js?v=110'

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
  let online = false, loaded = false, failed = false
  // The same object represents a card until that card changes.
  const cards = new Map()
  const pending = new Map()
  let initial = true
  const copy = el('copyGuest')
  const stops = []
  function status() {
    if (turn !== generation) return
    const text = failed ? 'Ошибка доступа к облаку' : !online ? 'Нет связи с облаком'
      : !loaded ? 'Загрузка облака…' : ui.busy ? 'Синхронизация…' : 'Сохранено в облаке'
    el('status').textContent = el('syncState').textContent = text
    copy.disabled = !online || failed || !loaded || ui.busy
  }
  function paint(id) {
    if (turn !== generation) return
    ui.busy = false
    if (!loaded || failed) return status()
    const focus = cards.get(id)
    if (initial || pending.size > 256) {
      initial = false
      ui.show([...cards.values()],focus)
    } else {
      ui.applyChanges(pending,focus)
    }
    pending.clear()
    status()
  }
  function queue(snap,removed=false) {
    if (turn!==generation) return
    const id=snap.key
    const old=cards.get(id)
    const data=removed ? null : snap.val()
    const row=data && {...data,id,key:data.name.toLowerCase().replaceAll('ё','е')}
    if (row) cards.set(id,row)
    else cards.delete(id)
    if (!initial) pending.set(id,{old:pending.has(id)?pending.get(id).old:old,row})
  }
  const driver = {
    status, paint,
    dispose() {
      stops.splice(0).forEach(stop=>stop())
      cards.clear()
      pending.clear()
      copy.onclick=null
      copy.disabled=true
      el('syncState').textContent=''
      el('logout').disabled=false
    },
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
        ui.ratings().forEach(({id},i)=>{if(id!==old?.id)changes['cards/'+id+'/pos']=(i+1)*1024})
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
  const target=path('cards')
  function denied() {
    if (turn!==generation) return
    failed=true
    cards.clear()
    pending.clear()
    ui.mount(driver)
    status()
  }
  stops.push(onChildAdded(target,s=>queue(s),denied))
  stops.push(onChildChanged(target,s=>queue(s),denied))
  stops.push(onChildRemoved(target,s=>queue(s,true),denied))
  // Child events precede the value event for the same batch. Avoid
  // materializing all metadata on every change.
  stops.push(onValue(target, () => {
    if(failed || turn!==generation)return
    loaded = true
    if (!ui.busy) paint()
  },denied))
  copy.onclick = async () => {
    if (!confirm('Добавить гостевые карточки и постеры в этот аккаунт? Копия на устройстве останется. Существующие карточки с тем же ID пропускаются.')) return
    ui.busy = true
    status()
    el('logout').disabled = true
    try {
      const list = (await ui.guest()).filter(x => !cards.has(x.id))
      for (let i=0;i<list.length;i+=12) {
        const batch = {}
        for (const a of list.slice(i,i+12)) {
          batch['cards/'+a.id] = fields(a)
          if (a.size) batch['pics/'+a.id] = await ui.guestPic(a.id)
        }
        if (turn!==generation || !online) throw Error()
        await update(ref(db,base),batch)
      }
      if(turn===generation)el('accountError').textContent = 'Добавлено карточек — ' + list.length
    } catch {
      if(turn===generation)el('accountError').textContent = 'Копирование прервалось. Повтори, чтобы добавить оставшиеся карточки.'
    } finally {
      if(turn===generation)el('logout').disabled = false
      paint()
    }
  }
}

function fields({name,type,grade,pos,size,media}) {
  return {name,type,grade,pos,size,...(media ? {media} : {})}
}
