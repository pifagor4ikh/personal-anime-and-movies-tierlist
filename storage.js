const request = (r) =>
  new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
async function withGuestLock(action, failIfBusy = true) {
  if (!navigator.locks) return action()
  return navigator.locks.request('kadr-guest-write', { ifAvailable: true }, (lock) => {
    if (lock) return action()
    if (failIfBusy) throw Error('locked')
  })
}
function write(stores, fn) {
  return new Promise((ok, no) => {
    const tx = db.transaction(stores, 'readwrite')
    tx.oncomplete = ok
    tx.onabort = () => no(tx.error)
    try {
      fn(...stores.map((k) => tx.objectStore(k)))
    } catch (e) {
      tx.abort()
      no(e)
    }
  })
}
document.querySelector('main').inert = true
$('openBackup').disabled = true
build()
$('status').textContent = 'Загрузка…'
async function start() {
  const req = indexedDB.open('KadrTierList-v1', 2)
  req.onblocked = () => {
    $('status').textContent = 'Закрой другие вкладки тир-листа'
  }
  req.onupgradeneeded = () => {
    const d = req.result,
      tx = req.transaction
    const cards = d.createObjectStore('cards', { keyPath: 'id' }),
      pics = d.createObjectStore('pics')
    d.createObjectStore('stage', { keyPath: 'a.pos' })
    if (d.objectStoreNames.contains('data')) {
      const legacy = tx.objectStore('data'),
        read = legacy.get('list')
      read.onsuccess = () => {
        for (const [i, x] of (read.result || []).entries()) {
          cards.add(meta(x, (i + 1) * 1024))
          if (x.photo) pics.put(x.photo, x.id)
        }
        legacy.delete('list')
      }
    }
  }
  db = await request(req)
  db.onversionchange = () => {
    db.close()
    location.reload()
  }
  if (navigator.locks) await withGuestLock(() => write(['stage'], (s) => s.clear()), false)
  const list = await request(db.transaction('cards').objectStore('cards').getAll())
  indexList(list)
  ready = true
  document.querySelector('main').inert = false
  $('openBackup').disabled = false
  saved()
}
const localReady = start()
localReady.catch((e) => {
  console.error(e)
  $('status').textContent = 'Хранилище недоступно'
  notify('Не удалось открыть список. Проверь настройки хранилища браузера.')
})
window.tierApp = {
  localReady,
  guestPic,
  ratings: () => items,
  picture: getPic,
  isReady: () => ready,
  guest: () => request(db.transaction('cards').objectStore('cards').getAll()),
  mount(driver) {
    cloud = driver
    ready = false
    clearTimeout(searchTimer)
    clearTimeout(timer)
    $('capture').close()
    clearSnapshot()
    clearUndos()
    cancelGesture()
    $('actions').close()
    clearActions()
    $('notice').hidden = true
    $('editor').close()
    clearEditor()
    $('backup').close()
    $('comparison').close()
    $('friendURL').value = ''
    $('pairs').replaceChildren()
    $('score').textContent = ''
    $('issue').textContent = ''
    $('restore').value = ''
    $('status').textContent = 'Загрузка…'
    $('upload').hidden = !!driver
    $('backupHint').textContent = driver
      ? 'Копия содержит облачный список. Для восстановления файла выйди в гостевой режим.'
      : 'Список хранится в этом браузере.'
    $('mode').textContent = driver
      ? 'Облачный список · гостевые карточки остаются на устройстве.'
      : 'Гостевой список хранится в этом браузере.'
    $('query').value = ''
    filter = 0
    indexList([])
    document.querySelector('main').inert = true
    $('openBackup').disabled = true
  },
  show(list, focus) {
    indexList(list, focus)
    ready = true
    document.querySelector('main').inert = false
    $('openBackup').disabled = false
    saved()
  },
  applyChanges(changes, focus) {
    const dirty = new Set()
    for (const { old, row } of changes.values()) {
      if (old) {
        const group = byGrade[old.grade]
        const i = sortedIndex(items, old),
          j = sortedIndex(group, old)
        if (items[i] === old) items.splice(i, 1)
        if (group[j] === old) group.splice(j, 1)
        measure(old, -1)
        dirty.add(old.grade)
      }
      if (row) {
        insertSorted(items, row)
        insertSorted(byGrade[row.grade], row)
        measure(row, 1)
        dirty.add(row.grade)
      }
    }
    if (focus && (!matches(focus) || !focus.key.includes(query))) {
      filter = 0
      $('query').value = ''
      render()
      return
    }
    stats()
    if (focus) dirty.add(focus.grade)
    for (const g of dirty) refresh(g)
  },
  get busy() {
    return busy
  },
  set busy(v) {
    busy = v
  },
}
