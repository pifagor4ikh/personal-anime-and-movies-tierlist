function lock(value) {
  if (cloud && !value) cloud.paint()
  busy = value
  $('backup')
    .querySelectorAll('button')
    .forEach((b) => (b.disabled = value))
  $('backup').oncancel = (e) => {
    if (busy) e.preventDefault()
  }
}
const header = '{"format":"kadr1","items":[\n'
$('download').onclick = async () => {
  lock(true)
  try {
    const parts = [header]
    for (let i = 0; i < items.length; i += 64) {
      $('issue').textContent = 'Подготовка копии… ' + i + ' / ' + items.length
      const batch = items.slice(i, i + 64),
        store = cloud ? null : db.transaction('pics').objectStore('pics')
      const lines = await Promise.all(
        batch.map(async ({ name, grade, type, id, size, media }, j) => {
          const photo = !size
            ? ''
            : (cloud ? await cloud.picture(id) : await request(store.get(id))) || ''
          return (i + j ? ',' : '') + JSON.stringify({ name, grade, type, photo, media }) + '\n'
        }),
      )
      parts.push(new Blob(lines))
    }
    parts.push(']}')
    const link = document.createElement('a')
    link.download = 'Personal-Media-Tierlist-' + new Date().toISOString().slice(0, 10) + '.json'
    link.href = URL.createObjectURL(new Blob(parts, { type: 'application/json' }))
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 60000)
    $('backup').close()
  } catch {
    $('issue').textContent = 'Не удалось создать копию.'
  } finally {
    lock(false)
  }
}
$('upload').onclick = () => $('restore').click()
// Both backup versions contain a JSON array of flat records. Parse one record
// at a time, including compact legacy files that have no line breaks.
async function* records(file) {
  const reader = file
    .stream()
    .pipeThrough(new TextDecoderStream('utf-8', { fatal: true }))
    .getReader()
  let buffer = '',
    phase = 'header',
    offset = 0,
    quoted = false,
    escaped = false,
    reversed = false
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += value
      while (buffer) {
        if (phase === 'header') {
          const end = buffer.indexOf('[')
          if (end < 0) {
            if (buffer.length > 4096) throw Error()
            break
          }
          const start = buffer.slice(0, end + 1)
          reversed = /^\s*\{\s*"items"\s*:\s*\[$/.test(start)
          if (!reversed && !/^\s*\{\s*"format"\s*:\s*"kadr1"\s*,\s*"items"\s*:\s*\[$/.test(start))
            throw Error()
          buffer = buffer.slice(end + 1)
          phase = 'first'
        }
        if (phase === 'end') {
          if (buffer.length > 4096) throw Error()
          break
        }
        if (phase !== 'record') {
          buffer = buffer.trimStart()
          if (!buffer) break
          if (phase !== 'next' && buffer[0] === ']') {
            phase = 'end'
            buffer = buffer.slice(1)
            continue
          }
          if (phase === 'comma') {
            if (buffer[0] !== ',') throw Error()
            phase = 'next'
            buffer = buffer.slice(1)
            continue
          }
          if (buffer[0] !== '{') throw Error()
          phase = 'record'
          offset = 1
        }
        for (; offset < buffer.length; offset++) {
          if (offset > 1000000) throw Error()
          const ch = buffer[offset]
          if (escaped) {
            escaped = false
            continue
          }
          if (quoted && ch === '\\') {
            escaped = true
            continue
          }
          if (ch === '"') {
            quoted = !quoted
            continue
          }
          if (!quoted && ch === '}') {
            const row = JSON.parse(buffer.slice(0, offset + 1))
            buffer = buffer.slice(offset + 1)
            phase = 'comma'
            yield row
            break
          }
        }
        if (phase === 'record') break
      }
    }
    const tail = reversed ? /^\s*,\s*"format"\s*:\s*"kadr1"\s*\}\s*$/ : /^\s*\}\s*$/
    if (phase !== 'end' || !tail.test(buffer)) throw Error()
  } finally {
    await reader.cancel()
  }
}

async function restoreGuest(file) {
  const token = crypto.randomUUID()
  const list = []
  let batch = [],
    batchSize = 0
  async function flush() {
    $('issue').textContent = 'Проверка копии… ' + list.length
    await write(['stage'], (stage) => batch.forEach((row) => stage.add(row)))
    batch = []
    batchSize = 0
  }
  try {
    await write(['stage'], (stage) => stage.clear())
    for await (const { name, type, grade, photo, media } of records(file)) {
      if (
        typeof name !== 'string' ||
        !name.trim() ||
        name.length > 512 ||
        (media !== undefined && !validMedia(media)) ||
        ![...types.slice(1), 'Без типа'].includes(type) ||
        !grades.some((x) => x[0] === grade) ||
        typeof photo !== 'string' ||
        photo.length > 800000 ||
        (photo && !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo))
      )
        throw Error()
      const a = meta({ name, type, grade, photo, media, id: crypto.randomUUID() }, (list.length + 1) * 1024)
      list.push(a)
      batch.push({ a, photo, token })
      batchSize += photo.length
      if (batch.length >= 128 || batchSize >= 2000000) await flush()
    }
    if (batch.length) await flush()
    if (cloud) throw Error()
    $('issue').textContent = 'Сохранение…'
    // Clear and replace inside one transaction. Abort restores the old list
    // even when a legacy tab cleared staging or a write ran out of space.
    await write(['stage', 'cards', 'pics'], (stage, cards, pics) => {
      const count = stage.count()
      count.onsuccess = () => {
        if (count.result !== list.length) {
          stage.transaction.abort()
          return
        }
        cards.clear()
        pics.clear()
        let copied = 0
        function copy(range) {
          const rows = stage.getAll(range, 8)
          rows.onsuccess = () => {
            for (const row of rows.result) {
              if (row.token !== token || row.a.id !== list[copied++]?.id) {
                stage.transaction.abort()
                return
              }
              cards.add(row.a)
              if (row.photo) pics.add(row.photo, row.a.id)
            }
            if (copied === list.length) stage.clear()
            else if (rows.result.length) copy(IDBKeyRange.lowerBound(rows.result.at(-1).a.pos, true))
            else stage.transaction.abort()
          }
        }
        copy()
      }
    })
  } catch (e) {
    await write(['stage'], (stage) => stage.clear()).catch(() => {})
    throw e
  }
  filter = 0
  $('query').value = ''
  clearUndos()
  indexList(list)
  $('backup').close()
  saved()
}
$('restore').onchange = async (e) => {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file || busy || cloud) return
  if (items.length && !confirm('Заменить текущий список (' + items.length + ') данными из копии?'))
    return
  lock(true)
  try {
    await withGuestLock(() => restoreGuest(file))
  } catch (err) {
    $('issue').textContent =
      err?.message === 'locked'
        ? 'Список меняется в другой вкладке. Повтори попытку.'
        : 'Не удалось восстановить копию. Проверь файл и свободное место.'
  } finally {
    lock(false)
  }
}
