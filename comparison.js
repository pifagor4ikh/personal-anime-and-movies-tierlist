import {getDatabase,ref,get} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js'
import {compareRatings} from './ratings.mjs'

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
    const url = new URL(input.value)
    const uid = url.searchParams.get('id')
    if (url.origin !== base.origin || url.pathname !== base.pathname || !valid(uid)) {
      score.textContent = 'Нужна ссылка на профиль с этого сайта.'
      return
    }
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
      if (!profile?.visible || !profile.shared) throw Error()
      const other = Object.values(await read('cards') || {})
      if (turn !== run) return
      const result = compareRatings(window.tierApp.ratings(), other)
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
