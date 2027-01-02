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
  shot: 'M3 6h4l2-3h6l2 3h4v14H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  compare: 'M3 19V9m6 10V4m6 15v-7m6 7V7',
  share: 'M8 11l8-5M8 13l8 5M8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  plus: 'M12 4v16M4 12h16',
  close: 'M5 5l14 14M19 5L5 19',
  search: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6',
  backup: 'M4 14v6h16v-6M12 3v12m-5-5 5 5 5-5',
  check: 'M3 12l6 6L21 6',
}
function icon(k) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[k] +
    '"/></svg>'
  )
}
for (let [id, k] of [
  ['create', 'plus'],
  ['shareBoard','share'],
  ['snapshot','shot'],
  ['compare','compare'],
  ['searchBox', 'search'],
  ['openBackup', 'backup'],
])
  $(id).insertAdjacentHTML('afterbegin', icon(k))
document.querySelectorAll('.close').forEach((b) => {
  b.innerHTML = icon('close')
  b.onclick = () => b.closest('dialog').close()
})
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

const validMedia = (id) => typeof id === 'string' && /^(tv:|Q)[1-9][0-9]{0,14}$/.test(id)
function meta(a, pos) {
  return {
    id: a.id,
    ...(validMedia(a.media) ? {media:a.media} : {}),
    name: a.name,
    grade: a.grade,
    type: a.type,
    pos,
    size: bytes(a.photo),
    key: fold(a.name),
  }
}
const guestPic = (id) => request(db.transaction('pics').objectStore('pics').get(id))
const views = {},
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
    b.setAttribute('aria-pressed',String(i===filter))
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
function indexList(list, focus) {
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
  render()
}
function matches(a) {
  return !filter || a.type === types[filter]
}
function render() {
  query = fold($('query').value.trim())
  stats()
  for (const [g] of grades) refresh(g)
}
function refresh(g) {
  const list = byGrade[g]
  views[g] = filter || query ? list.filter((a) => matches(a) && a.key.includes(query)) : list
  draw(g)
}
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
// Keep the full scroll height while mounting just the nearby rows of large tiers.
const virtualThreshold = 180
function draw(g) {
  const { lane, count } = rows[g]
  const list = views[g]
  if (count.textContent !== String(list.length)) count.textContent = list.length
  let start = 0, end = list.length
  if (list.length > virtualThreshold) {
    const mobile = matchMedia('(max-width: 760px)').matches
    const width = mobile ? 68 : 82, gap = mobile ? 6 : 8
    const stride = (mobile ? 98 : 114) + gap
    const columns = Math.max(1, Math.floor((lane.clientWidth - (mobile ? 16 : 28) + gap) / (width + gap)))
    const top = lane.getBoundingClientRect().top
    const lastRow = Math.floor((list.length - 1) / columns)
    const first = Math.max(0, Math.min(lastRow, Math.floor(-top / stride) - 5))
    const after = Math.max(first + 1, Math.ceil((innerHeight - top) / stride) + 5)
    start = first * columns
    end = Math.min(list.length, after * columns)
    const pad = mobile ? 8 : 10
    lane.style.paddingBlock = (pad + first * stride) + 'px ' +
      (pad + Math.max(0, lastRow + 1 - after) * stride) + 'px'
  } else if (lane.style.paddingBlock) lane.style.paddingBlock = ''
  const visible = list.slice(start, end)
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
    bindGestures(b, a)
  }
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
    row.dataset.grade = g
    row.style.setProperty('--c', c)
    row.innerHTML =
      '<div class="grade"><b>' +
      g +
      '</b><span>' +
      label +
      '</span></div><div class="group"><div class="lane"></div></div><span class="count"></span>'
    const count = row.lastChild
    const rail = document.createElement('div')
    rail.className = 'rail'
    const add = document.createElement('button')
    add.className = 'add'
    add.title = 'Добавить в ' + g
    add.setAttribute('aria-label', add.title)
    add.innerHTML = icon('plus')
    add.onclick = () => edit(g)
    rail.append(count,add)
    row.append(rail)
    rows[g] = { lane: row.querySelector('.lane'), count }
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
      dropCard(e.target)
    }
    $('board').append(row)
  }
}
let scrollJob
function updateWindow() {
  if (scrollJob) return
  scrollJob = requestAnimationFrame(() => {
    scrollJob = null
    for (const [g] of grades) if (views[g]?.length > virtualThreshold) draw(g)
  })
}
addEventListener('scroll', updateWindow, { passive: true })
addEventListener('resize', updateWindow)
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
    if (current && ['name', 'type', 'grade', 'pos', 'size', 'media'].every((k) => current[k] === old[k]))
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
    render()
    return
  }
  stats()
  if (old && old.grade !== a?.grade) refresh(old.grade)
  if (a) refresh(a.grade)
}
function clean() {
  document.querySelectorAll('.over,.before').forEach((el) => el.classList.remove('over', 'before'))
}
$('query').oninput = () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(render, 120)
}
$('create').onclick = () => edit('S')

function setupMotion() {
  const scene = document.querySelector('.panorama')
  const button = $('motion')
  const media = matchMedia('(prefers-reduced-motion: reduce)')
  let paused = media.matches
  try { paused ||= localStorage.getItem('pause-scenery') === 'yes' } catch {}
  function update(initial) {
    scene.classList.toggle('still', paused && initial)
    scene.classList.toggle('paused', paused)
    button.title = paused ? 'Включить движение фона' : 'Остановить фон'
    button.setAttribute('aria-label', button.title)
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor"><path d="' +
      (paused ? 'M5 3l12 7-12 7z' : 'M5 3h3v14H5zM12 3h3v14h-3z') + '"/></svg>'
  }
  update(true)
  button.onclick = () => {
    paused = !paused
    update(false)
    try { localStorage.setItem('pause-scenery', paused ? 'yes' : 'no') } catch {}
  }
  media.onchange = () => { if (media.matches) { paused = true; update(true) } }
}
setupMotion()
