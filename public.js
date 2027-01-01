import {config,sdk} from './config.js'

const el = id => document.getElementById(id)
const header = document.querySelector('header')
const params = new URLSearchParams(location.search)
const uid = params.get('id')
const embed = params.get('embed') === '1'
if (embed) {
  el('home').target = '_blank'
  el('home').rel = 'noopener noreferrer'
  el('home').textContent = 'Personal Media Tierlist ↗'
}
let stopList, version = 0
function clearList() {
  el('compareLink').hidden = true
  version++
  stopList?.()
  stopList = null
  el('list').replaceChildren()
}
function unavailable() {
  clearList()
  header.hidden = true
  el('message').textContent = 'Профиль закрыт или недоступен.'
}
async function load() {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid || '')) return unavailable()
  const {initializeApp} = await import(sdk+'firebase-app.js')
  const {getDatabase,onValue,ref,get} = await import(sdk+'firebase-database.js')
  const db = getDatabase(initializeApp(config))
  onValue(ref(db,'users/'+uid+'/profile'), snap => {
    const p = snap.val()
    if (!p?.visible) return unavailable()
    header.hidden = false
    document.querySelector('h1').textContent = p.nickname
    el('face').textContent = ['🍿','🎬','🐈','🚀','🌙','🐼','🦊','🎮'][p.avatar] || '🍿'
    if (!p.shared) {
      clearList()
      el('message').textContent = 'Пользователь не опубликовал тир-лист.'
      return
    }
    if (stopList) return
    const base = 'users/'+uid+'/'
    const readPhoto = async id => (await get(ref(db,base+'pics/'+id))).val()
    stopList = onValue(ref(db,base+'cards'), result => {
      const rows = Object.entries(result.val() || {}).map(([id,a])=>({...a,id}))
      showList(rows.sort((a,b)=>a.pos-b.pos),readPhoto)
    }, () => {
      clearList()
      el('message').textContent = 'Список закрыт или недоступен.'
    })
  }, unavailable)
}
load().catch(unavailable)

function showList(rows, readPhoto) {
  const turn = ++version
  el('compareLink').href = './?compare='+encodeURIComponent(uid)
  el('compareLink').hidden = embed || !rows.length
  const root = el('list')
  root.replaceChildren()
  el('message').textContent = rows.length ? 'Оценок — '+rows.length : 'Пока нет оценок.'
  const colors = {S:'#ff898b',A:'#ffb67c',B:'#ffdf83',C:'#9de5ae',D:'#8dc9ff',F:'#c3a6fa'}
  for (const [grade,color] of Object.entries(colors)) {
    const group = rows.filter(a=>a.grade===grade)
    if (!group.length) continue
    const section = document.createElement('section')
    section.className = 'rank'
    const badge = document.createElement('b')
    badge.textContent = grade
    badge.style.background = color
    const strip = document.createElement('div')
    strip.className = 'strip'
    const more = document.createElement('button')
    let cursor = 0
    function append() {
      more.remove()
      for (const a of group.slice(cursor,cursor+12)) {
        const card = document.createElement('figure')
        const face = document.createElement('strong')
        face.textContent = Array.from(a.name)[0]
        const title = document.createElement('figcaption')
        title.textContent = a.name
        card.title = a.type
        card.append(face,title)
        strip.append(card)
        cursor++
        if (a.size) readPhoto(a.id).then(src=>{
          if (!src?.startsWith('data:image/jpeg;base64,') || turn!==version) return
          const img = new Image()
          img.alt = ''
          img.src = src
          face.replaceWith(img)
        }).catch(()=>{})
      }
      if (cursor<group.length) {
        more.textContent = 'Ещё · '+(group.length-cursor)
        strip.append(more)
      }
    }
    more.onclick = append
    append()
    section.append(badge,strip)
    root.append(section)
  }
}
