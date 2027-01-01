const $ = (id) => document.getElementById(id),
  grades = [
    ['S', 'Шедевр', '#ff898b'],
    ['A', 'Отлично', '#ffb67c'],
    ['B', 'Хорошо', '#ffdf83'],
    ['C', 'Нормально', '#9de5ae'],
    ['D', 'Слабо', '#8dc9ff'],
    ['F', 'Провал', '#c3a6fa'],
  ],
  types = ['Все', 'Сериал', 'Аниме', 'Фильм']
const paths = {
  plus: 'M12 4v16M4 12h16',
  close: 'M5 5l14 14M19 5L5 19',
  search: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6',
  backup: 'M4 14v6h16v-6M12 3v12m-5-5 5 5 5-5',
  check: 'M3 12l6 6L21 6',
}
function icon(k) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[k] +
    '"/></svg>'
  )
}
for (let [id, k] of [
  ['create', 'plus'],
  ['searchBox', 'search'],
  ['openBackup', 'backup'],
])
  $(id).insertAdjacentHTML('afterbegin', icon(k))
document.querySelectorAll('.close').forEach((b) => {
  b.innerHTML = icon('close')
  b.onclick = () => b.closest('dialog').close()
})
for (let i = 0; i < 125; i++)
  $('stars').insertAdjacentHTML(
    'beforeend',
    '<circle cx="' +
      (450 + ((i * 97) % 670)) +
      '" cy="' +
      ((i * i * 13) % 107) +
      '" r="' +
      (0.35 + (i % 7) * 0.12) +
      '" opacity=".65"/>',
  )
for (let i = 0; i < 55; i++) {
  let x = i < 25 ? 475 + i * 9 : 986 + (i - 25) * 5,
    s = 0.23 + ((i * 37) % 13) / 18 + Math.max(0, x - 1050) / 80
  $('trees').insertAdjacentHTML(
    'beforeend',
    '<use href="#pine" transform="translate(' +
      x +
      ' ' +
      ((i < 25 ? 110 + (x - 480) * 0.31 : 135 - (x - 986) * 0.32) - s * 54) +
      ') scale(' +
      s +
      ')"/>',
  )
}
grades.forEach(([g, label]) => $('tier').add(new Option(g + ' · ' + label, g)))
let items = [],
  filter = 0,
  editing,
  photo = '',
  drag,
  db,
  timer,
  ready = false
function notify(t) {
  clearTimeout(timer)
  $('notice').hidden = false
  $('notice').textContent = t
  timer = setTimeout(() => ($('notice').hidden = true), 3200)
}
let cloud = null
function saved() {
  if (cloud) return cloud.status()
  $('status').style.color = ''
  $('status').innerHTML = icon('check') + 'Сохранено локально'
}
const bytes = (p) =>
  p ? Math.floor((p.length - 23) * 0.75) - (p.endsWith('==') ? 2 : p.endsWith('=') ? 1 : 0) : 0
const fold = (s) => s.toLowerCase().replaceAll('ё', 'е')
function meta(a, pos) {
  return {
    id: a.id,
    name: a.name,
    grade: a.grade,
    type: a.type,
    pos,
    size: bytes(a.photo),
    key: fold(a.name),
  }
}
const guestPic = (id) => request(db.transaction('pics').objectStore('pics').get(id))
const pages = {},
  views = {},
  rows = {},
  counts = types.map(() => 0),
  byGrade = {}
let total = 0,
  searchTimer,
  query = '',
  busy = false
const getPic = (id) => (cloud ? cloud.picture(id) : guestPic(id))
function measure(a, d) {
  counts[0] += d
  const category = types.indexOf(a.type)
  if (category > 0) counts[category] += d
  total += d * (a.size + new TextEncoder().encode(a.name + a.id + a.type + a.grade).length)
}
function stats() {
  $('usage').textContent =
    'Карточки и постеры ≈ ' +
    (total >= 1048576 ? (total / 1048576).toFixed(1) + ' МБ' : Math.ceil(total / 1024) + ' КБ')
  types.forEach((type, i) => {
    const b = $('tabs').children[i]
    b.querySelector('small').textContent = counts[i]
    b.className = i === filter ? 'active' : ''
  })
}
function byPosition(a, b) {
  return a.pos - b.pos || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
}
function sortedIndex(list, row) {
  let lo = 0,
    hi = list.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (byPosition(list[mid], row) < 0) lo = mid + 1
    else hi = mid
  }
  return lo
}
function insertSorted(list, row) {
  list.splice(sortedIndex(list, row), 0, row)
}
function indexList(list, keep = {}, focus) {
  items = list.sort(byPosition)
  total = 0
  counts.fill(0)
  for (const [g] of grades) byGrade[g] = []
  for (const a of items) {
    measure(a, 1)
    byGrade[a.grade].push(a)
  }
  if (focus && (!matches(focus) || !focus.key.includes(query))) {
    filter = 0
    $('query').value = ''
  }
  render(keep, focus)
}
function matches(a) {
  return !filter || a.type === types[filter]
}
function render(keep = {}, focus) {
  query = fold($('query').value.trim())
  stats()
  for (const [g] of grades) {
    pages[g] = keep[g] || 0
    refresh(g, focus?.grade === g ? focus : null)
  }
}
function refresh(g, focus) {
  const list = byGrade[g]
  views[g] = filter || query ? list.filter((a) => matches(a) && a.key.includes(query)) : list
  if (focus) pages[g] = Math.floor(views[g].indexOf(focus) / limit())
  draw(g)
}
const limit = () => (innerWidth < 600 ? 6 : innerWidth < 950 ? 10 : 18)
const watcher = new IntersectionObserver(
  (entries) => {
    for (const { target: img, isIntersecting } of entries)
      if (isIntersecting) {
        watcher.unobserve(img)
        if (img.isConnected)
          getPic(img.dataset.id)
            .then((p) => {
              if (p && img.isConnected) img.src = p
            })
            .catch(() => notify('Не удалось прочитать постер'))
      }
  },
  { rootMargin: '150px' },
)
function draw(g) {
  const { lane, count, nav, num, last, prev, next } = rows[g],
    list = views[g],
    n = limit(),
    max = Math.max(1, Math.ceil(list.length / n))
  const page = (pages[g] = Math.max(0, Math.min(pages[g] || 0, max - 1)))
  count.textContent = list.length
  nav.hidden = max === 1
  num.value = page + 1
  num.max = max
  last.textContent = 'из ' + max
  prev.disabled = !page
  next.disabled = page === max - 1
  const visible = list.slice(page * n, page * n + n)
  const previousCards = rows[g].visible
  if (
    previousCards &&
    previousCards.length === visible.length &&
    visible.every((a, i) => previousCards[i] === a)
  )
    return
  rows[g].visible = visible
  lane.querySelectorAll('img').forEach((img) => watcher.unobserve(img))
  lane.replaceChildren()
  for (const a of visible) {
    const b = document.createElement('button')
    b.className = 'card'
    b.draggable = true
    b.title = a.name + ' · ' + a.type + ' · ПКМ — удалить'
    b.dataset.id = a.id
    b.style.setProperty(
      '--bg',
      'hsl(' + ([...a.name].reduce((n, l) => n + l.charCodeAt(0), 0) % 360) + ' 45% 48%)',
    )
    const art = document.createElement(a.size ? 'img' : 'strong')
    if (a.size) {
      art.dataset.id = a.id
      art.decoding = 'async'
      art.alt = ''
      art.draggable = false
      watcher.observe(art)
    } else art.textContent = Array.from(a.name)[0].toUpperCase()
    const caption = document.createElement('span')
    caption.textContent = a.name
    b.append(art, caption)
    lane.append(b)
    b.onclick = () => edit(g, a)
    b.oncontextmenu = (e) => {
      if (e.pointerType === 'touch' || e.button !== 2 || drag) return
      e.preventDefault()
      change(a)
    }
    b.ondragstart = (e) => {
      drag = a
      e.dataTransfer.setData('text/plain', a.id)
      e.dataTransfer.effectAllowed = 'move'
    }
    b.ondragend = () => {
      drag = null
      clean()
    }
  }
  const add = document.createElement('button')
  add.className = 'add'
  add.title = 'Добавить в ' + g
  add.innerHTML = icon('plus')
  add.onclick = () => edit(g)
  lane.append(add)
}
function build() {
  types.forEach((type, i) => {
    const b = document.createElement('button')
    b.innerHTML = (i === 1 ? 'Сериалы' : i === 3 ? 'Фильмы' : type) + '<small></small>'
    b.onclick = () => {
      filter = i
      render()
    }
    $('tabs').append(b)
  })
  for (const [g, label, c] of grades) {
    const row = document.createElement('section')
    row.className = 'row'
    row.style.setProperty('--c', c)
    row.innerHTML =
      '<div class="grade"><b>' +
      g +
      '</b><span>' +
      label +
      '</span></div><div class="group"><div class="lane"></div><div class="nav"><button title="Назад">‹</button><input type="number" min="1" aria-label="Страница тира ' +
      g +
      '"><span></span><button title="Вперёд">›</button></div></div><span class="count"></span>'
    const [lane, nav] = row.children[1].children,
      [prev, num, last, next] = nav.children
    rows[g] = { lane, count: row.lastChild, nav, num, last, prev, next }
    function go(i) {
      pages[g] = Math.floor(i)
      draw(g)
      if (row.getBoundingClientRect().top < 0) row.scrollIntoView()
    }
    prev.onclick = () => go(pages[g] - 1)
    next.onclick = () => go(pages[g] + 1)
    num.onchange = () => go(Number(num.value) - 1)
    num.onkeydown = (e) => {
      if (e.key === 'Enter') num.blur()
    }
    row.ondragover = (e) => {
      if (!drag) return
      e.preventDefault()
      clean()
      row.classList.add('over')
      e.target.closest('.card')?.classList.add('before')
    }
    row.ondragleave = (e) => {
      if (!row.contains(e.relatedTarget)) clean()
    }
    row.ondrop = (e) => {
      e.preventDefault()
      clean()
      if (!drag) return
      const id = e.target.closest('.card')?.dataset.id,
        a = drag
      drag = null
      if (id !== a.id) change(a, { ...a, grade: g }, undefined, id || null)
    }
    $('board').append(row)
  }
}
let previous = limit()
addEventListener('resize', () => {
  if (previous !== limit()) {
    for (const [g] of grades) {
      pages[g] = Math.floor((pages[g] * previous) / limit())
      if (views[g]) draw(g)
    }
    previous = limit()
  }
})
const undoTimers = new Map()
function clearUndos() {
  for (const timeout of undoTimers.values()) clearTimeout(timeout)
  undoTimers.clear()
  $('undos').replaceChildren()
}
function offerUndo(card, poster) {
  const toast = document.createElement('div')
  const label = document.createElement('span')
  label.textContent = 'Удалено · ' + card.name
  const undo = document.createElement('button')
  undo.className = 'primary'
  undo.textContent = 'Вернуть'
  toast.append(label, undo)
  $('undos').prepend(toast)
  function dismiss() {
    clearTimeout(undoTimers.get(toast))
    undoTimers.delete(toast)
    toast.remove()
  }
  undo.onclick = () => {
    if (busy || !ready || !undoTimers.has(toast)) return
    dismiss()
    if (items.some((x) => x.id === card.id)) return
    change(null, card, poster, undefined, true)
  }
  undoTimers.set(toast, setTimeout(dismiss, 5000))
}
async function change(old, a, pic, before, restoring = false) {
  if (busy || !ready) return
  if (cloud && old && !items.includes(old)) {
    const current = items.find((x) => x.id === old.id)
    if (current && ['name', 'type', 'grade', 'pos', 'size'].every((k) => current[k] === old[k]))
      old = current
    else {
      if ($('editor').open) {
        $('error').textContent =
          'Эта карточка изменилась или удалена на другом устройстве. Твои правки остались в форме.'
        $('keepDraft').hidden = !a
      } else notify('Карточка изменилась. Повтори перемещение.')
      return
    }
  }
  const driver = cloud
  busy = true
  $('status').textContent = 'Сохранение…'
  const reposition = a && (!old || before !== undefined || a.grade !== old.grade)
  let idx = items.length,
    rebalance = false
  if (restoring) {
    idx = items.findIndex((x) => x.pos >= a.pos)
    if (idx < 0) idx = items.length
  } else if (reposition) {
    if (before) idx = items.findIndex((x) => x.id === before)
    const left = items[idx - 1]?.pos ?? 0,
      right = items[idx]?.pos ?? left + 2048
    a.pos = (left + right) / 2
    if (a.pos === left || a.pos === right) {
      rebalance = true
      a.pos = idx * 1024 + 512
    }
  } else if (a) a.pos = old.pos
  try {
    if (!a && old.size) {
      pic = await getPic(old.id)
      if (driver !== cloud) return
      if (!pic) throw Error('poster')
    }
    if (cloud) {
      await driver.change({ old, a, pic, rebalance })
      if (driver !== cloud) return
      $('editor').close()
      cloud.paint(a?.id)
      if (!a && ready) offerUndo(old, pic)
      return
    }
    await withGuestLock(() =>
      write(pic === undefined && a ? ['cards'] : ['cards', 'pics'], (cards, pics) => {
        if (rebalance) items.forEach((x, i) => cards.put({ ...x, pos: (i + 1) * 1024 }))
        if (a) {
          cards.put(a)
          if (pic !== undefined) {
            if (pic) pics.put(pic, a.id)
            else pics.delete(a.id)
          }
        } else {
          cards.delete(old.id)
          pics.delete(old.id)
        }
      }),
    )
  } catch (err) {
    if (driver !== cloud) return
    if (cloud) {
      cloud.paint()
      const msg = 'Изменение не сохранено в облаке. Проверь подключение и повтори.'
      if ($('editor').open) $('error').textContent = msg
      else notify(msg)
      return
    }
    busy = false
    $('status').textContent = 'Ошибка записи'
    const msg =
      err.message === 'locked'
        ? 'Список меняется в другой вкладке. Повтори сохранение.'
        : 'Изменение не сохранено. Проверь свободное место.'
    if ($('editor').open) $('error').textContent = msg
    else notify(msg)
    return
  }
  if (driver !== cloud) return
  if (!a) offerUndo(old, pic)
  if (rebalance) items.forEach((x, i) => (x.pos = (i + 1) * 1024))
  if (old) {
    const i = items.indexOf(old)
    items.splice(i, 1)
    if (i < idx) idx--
    if (!reposition) idx = i
    const list = byGrade[old.grade]
    list.splice(list.indexOf(old), 1)
    measure(old, -1)
  }
  if (a) {
    items.splice(idx, 0, a)
    measure(a, 1)
    const list = byGrade[a.grade]
    let i = list.length
    while (i && list[i - 1].pos > a.pos) i--
    list.splice(i, 0, a)
  }
  busy = false
  saved()
  if ($('editor').open) $('editor').close()
  if (a && (!matches(a) || !a.key.includes(query))) {
    filter = 0
    $('query').value = ''
    render({}, a)
    return
  }
  stats()
  if (old && old.grade !== a?.grade) refresh(old.grade)
  if (a) refresh(a.grade, a)
}
function clean() {
  document.querySelectorAll('.over,.before').forEach((el) => el.classList.remove('over', 'before'))
}
$('query').oninput = () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(render, 120)
}
$('create').onclick = () => edit('S')
