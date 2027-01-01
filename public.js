import { avatarURL } from './avatars.js'
import { config, sdk } from './config.js'

const el = (id) => document.getElementById(id)
const header = document.querySelector('header')
const params = new URLSearchParams(location.search)
const uid = params.get('id')
const embed = params.get('embed') === '1'
if (embed) {
  el('home').target = '_blank'
  el('home').rel = 'noopener noreferrer'
  el('home').textContent = 'Personal Media Tierlist ↗'
}
let stopList
function clearList() {
  el('compareLink').hidden = true
  stopList?.()
  stopList = null
  el('list').replaceChildren()
}
function unavailable() {
  clearList()
  header.hidden = true
  document.querySelector('h1').textContent = ''
  el('face').removeAttribute('src')
  el('message').textContent = 'Профиль закрыт или недоступен.'
}
async function load() {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid || '')) return unavailable()
  const { initializeApp } = await import(sdk + 'firebase-app.js')
  const { getDatabase, onValue, ref, get, onChildAdded, onChildChanged, onChildRemoved } = await import(
    sdk + 'firebase-database.js'
  )
  const db = getDatabase(initializeApp(config))
  onValue(
    ref(db, 'users/' + uid + '/profile'),
    (snap) => {
      const p = snap.val()
      if (!p?.visible) return unavailable()
      header.hidden = false
      document.querySelector('h1').textContent = p.nickname
      el('face').src = avatarURL(p)
      if (!p.shared) {
        clearList()
        el('message').textContent = 'Пользователь не опубликовал тир-лист.'
        return
      }
      if (stopList) return
      const base = 'users/' + uid + '/'
      const readPhoto = async (id) => (await get(ref(db, base + 'pics/' + id))).val()
      const cards = ref(db, base + 'cards')
      const rows = new Map()
      const groups = new Map()
      const dirty = new Set()
      const root = el('list')
      for (const grade of Object.keys(colors)) {
        const section = document.createElement('section')
        section.hidden = true
        root.append(section)
        groups.set(grade, { section, items: new Map() })
      }
      function change(snap, removed = false) {
        const id = snap.key
        const old = rows.get(id)
        if (old) {
          groups.get(old.grade).items.delete(id)
          dirty.add(old.grade)
          rows.delete(id)
        }
        if (!removed) {
          const row = { ...snap.val(), id }
          if (!groups.has(row.grade)) return
          groups.get(row.grade).items.set(id, row)
          dirty.add(row.grade)
          rows.set(id, row)
        }
      }
      function redraw() {
        el('compareLink').href = './?compare=' + encodeURIComponent(uid)
        el('compareLink').hidden = embed || !rows.size
        el('message').textContent = rows.size ? 'Оценок — ' + rows.size : 'Пока нет оценок.'
        for (const grade of dirty) {
          const { section, items } = groups.get(grade)
          drawSection(
            section,
            grade,
            [...items.values()].sort((a, b) => a.pos - b.pos),
            readPhoto,
          )
        }
        dirty.clear()
      }
      function denied() {
        clearList()
        el('message').textContent = 'Список закрыт или недоступен.'
      }
      const stops = [
        onChildAdded(cards, (s) => change(s), denied),
        onChildChanged(cards, (s) => change(s), denied),
        onChildRemoved(cards, (s) => change(s, true), denied),
        onValue(cards, redraw, denied),
      ]
      stopList = () => stops.forEach((stop) => stop())
    },
    unavailable,
  )
}
load().catch(unavailable)

const colors = { S: '#ff898b', A: '#ffb67c', B: '#ffdf83', C: '#9de5ae', D: '#8dc9ff', F: '#c3a6fa' }
function drawSection(section, grade, group, readPhoto) {
  const color = colors[grade]
  const scroll = section.querySelector('.strip')?.scrollLeft || 0
  const count = Math.max(12, section.querySelectorAll('figure').length)
  section.replaceChildren()
  section.hidden = !group.length
  if (!group.length) return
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
    for (const a of group.slice(cursor, cursor + (cursor ? 12 : count))) {
      const card = document.createElement('figure')
      const face = document.createElement('strong')
      face.textContent = Array.from(a.name)[0]
      const title = document.createElement('figcaption')
      title.textContent = a.name
      card.title = a.type
      card.append(face, title)
      strip.append(card)
      cursor++
      if (a.size)
        readPhoto(a.id)
          .then((src) => {
            if (!src?.startsWith('data:image/jpeg;base64,') || !face.isConnected) return
            const img = new Image()
            img.alt = ''
            img.src = src
            face.replaceWith(img)
          })
          .catch(() => {})
    }
    if (cursor < group.length) {
      more.textContent = 'Ещё · ' + (group.length - cursor)
      strip.append(more)
    }
  }
  more.onclick = append
  append()
  section.append(badge, strip)
  strip.scrollLeft = scroll
}
