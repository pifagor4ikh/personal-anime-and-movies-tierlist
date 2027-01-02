import {getDatabase,ref,get,query,orderByValue,equalTo,limitToFirst} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js'
import {avatarURL} from './avatars.js'
import {compareWithPosters} from './ratings.mjs?v=108'

const el = id => document.getElementById(id)
const valid = id => /^[a-zA-Z0-9_-]{1,128}$/.test(id || '')
const panel = el('comparison')
const score = el('score')
const pairs = el('pairs')
const input = el('friendURL')
const base = new URL('./profile.html',location.href)

export function setupCompare(app) {
  let run = 0, me
  const db = getDatabase(app)
  function clear() {
    run++
    pairs.replaceChildren()
    score.textContent = ''
  }
  panel.onclose = clear
  el('compare').onclick = () => panel.showModal()
  input.oninput = clear
  el('compareForm').onsubmit = async e => {
    e.preventDefault()
    clear()
    const turn = run
    const value = input.value.trim()
    if (!value) {
      score.textContent = 'Введи ник или ссылку друга.'
      return
    }
    if (!/^https?:\/\//i.test(value)) return findFriend(value, turn)
    let url
    try { url = new URL(value) } catch {
      score.textContent = 'Проверь ссылку на профиль.'
      return
    }
    if (url.origin === 'https://pmtier.web.app' && /^\/[a-z0-9]{10}\/?$/.test(url.pathname)) {
      try {
        const id = (await get(ref(db,'links/'+url.pathname.split('/')[1]))).val()
        if (!valid(id)) throw Error()
        if (turn === run) await compare(id, turn)
      } catch {
        if (turn === run) score.textContent = 'Список скрыт или ссылка недоступна.'
      }
      return
    }
    const uid = url.searchParams.get('id')
    if (url.origin !== base.origin || url.pathname !== base.pathname || !valid(uid)) {
      score.textContent = 'Нужна ссылка на профиль с этого сайта.'
      return
    }
    await compare(uid, turn)
  }
  async function findFriend(value, turn) {
    if (value.length > 32) {
      score.textContent = 'Ник может содержать до 32 символов. Проверь ник или вставь ссылку.'
      return
    }
    score.textContent = 'Ищем друга…'
    try {
      const key = value.toLowerCase()
      const results = await get(query(ref(db,'nicknames'), orderByValue(), equalTo(key), limitToFirst(12)))
      if (turn !== run) return
      const ids = Object.keys(results.val() || {}).filter(id => valid(id) && id !== me)
      const profiles = await Promise.all(ids.map(async id => {
        try {
          const data = (await get(ref(db,'users/'+id+'/profile'))).val()
          if (data?.searchable && data.shared && data.visible && data.nickname.toLowerCase() === key)
            return {id,data}
        } catch { /* Publication may have been withdrawn after lookup. */ }
      }))
      if (turn !== run) return
      const found = profiles.filter(Boolean)
      if (!found.length) {
        score.textContent = 'Ник не найден. Проверь написание или попроси друга включить поиск по нику либо прислать ссылку.'
        return
      }
      score.textContent = results.size === 12 ? 'Показаны первые совпадения. Если друга нет, попроси ссылку.' : 'Выбери друга для сравнения.'
      for (const {id,data} of found) {
        const row = document.createElement('div')
        row.className = 'friendMatch'
        const image = new Image()
        image.alt = ''
        image.src = avatarURL(data)
        const link = document.createElement('a')
        link.href = base.href + '?id=' + encodeURIComponent(id)
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
        link.textContent = data.nickname
        link.title = 'Открыть профиль'
        const button = document.createElement('button')
        button.textContent = 'Сравнить'
        button.onclick = () => {
          clear()
          compare(id, run, key)
        }
        row.append(image,link,button)
        pairs.append(row)
      }
    } catch {
      if (turn === run) score.textContent = 'Поиск недоступен. Проверь подключение или вставь ссылку.'
    }
  }
  async function compare(uid, turn, key) {
    if (uid === me) {
      score.textContent = 'Это твой профиль. Вставь ссылку друга.'
      return
    }
    if (!window.tierApp.isReady()) {
      score.textContent = 'Твой список ещё загружается. Повтори через несколько секунд.'
      return
    }
    score.textContent = 'Сравниваем оценки…'
    try {
      const read = async key => (await get(ref(db,'users/'+uid+'/'+key))).val()
      const profile = await read('profile')
      if (turn !== run) return
      if (!profile?.visible || !profile.shared ||
          (key && (!profile.searchable || profile.nickname.toLowerCase() !== key))) throw Error()
      const other = Object.entries(await read('cards') || {}).map(([id,row])=>({...row,id}))
      if (turn !== run) return
      const result = await compareWithPosters(window.tierApp.ratings().slice(), other,
        a => window.tierApp.picture(a.id), b => read('pics/'+b.id), () => turn === run)
      if (turn !== run) return
      display(profile.nickname, result)
    } catch {
      if (turn === run) score.textContent = 'Список скрыт или недоступен. Проверь ссылку и подключение.'
    }
  }
  return user => {
    input.value=''
    me = user?.uid
    clear()
    el('compare').hidden = false
    const url = new URL(location.href)
    const id = url.searchParams.get('compare')
    if (!valid(id) || window.top !== window.self) return
    url.searchParams.delete('compare')
    history.replaceState(null,'',url)
    input.value = base.href + '?id=' + encodeURIComponent(id)
    panel.showModal()
    if (!user) score.textContent = 'Сейчас выбран гостевой список. Для облачного списка сначала войди через Google.'
  }
}

function display(name,{pairs:rows,matches,percent}) {
  if (!rows.length) {
    score.textContent = 'Общих названий без повторов пока нет.'
    return
  }
  score.textContent = name+' · '+percent+'% совпадений оценок ('+matches+' из '+rows.length+')'
  const table = document.createElement('table')
  table.innerHTML = '<thead><tr><th>Название</th><th>Ты</th><th>Друг</th></tr></thead>'
  const body = table.createTBody()
  const more = document.createElement('button')
  more.textContent = 'Показать ещё'
  let count = 0
  function next() {
    for (const row of rows.slice(count,count+50)) {
      const tr = body.insertRow()
      const title = tr.insertCell()
      title.textContent = row.name
      const type = document.createElement('small')
      type.textContent = row.type
      title.append(type)
      tr.insertCell().textContent = row.mine
      tr.insertCell().textContent = row.theirs
      count++
    }
    more.hidden = count >= rows.length
  }
  more.onclick = next
  pairs.append(table,more)
  next()
}
