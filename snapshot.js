let captureJob
function clearSnapshot() {
  captureJob = null
  for (const img of $('shotView').children) URL.revokeObjectURL(img.src)
  $('shotView').replaceChildren()
  $('shotTools').replaceChildren()
  $('shotStatus').textContent = ''
}
$('capture').onclose = () => {
  if (!$('capture').open) clearSnapshot()
}
function sheetPlan() {
  const sheets = [[]]
  let lines = 0
  for (const [grade, label, color] of grades) {
    const list = views[grade] || []
    for (let start = 0; start < list.length; ) {
      if (lines === 20) {
        sheets.push([])
        lines = 0
      }
      const cards = list.slice(start, start + (20 - lines) * 11)
      const height = Math.ceil(cards.length / 11)
      sheets.at(-1).push({ grade, label, color, cards, height })
      lines += height
      start += cards.length
    }
  }
  return sheets
}
$('snapshot').onclick = () => {
  if (busy || !ready) return notify('Дождись сохранения списка.')
  if ($('query').value.trim() !== query) render()
  const plan = sheetPlan()
  if (!plan[0].length) return notify('Нет карточек для снимка.')
  const total = plan.flat().reduce((n, group) => n + group.cards.length, 0)
  $('capture').showModal()
  const caption = filter || query ? 'По текущему фильтру' : 'Весь список'
  async function show(index) {
    clearSnapshot()
    const token = (captureJob = {})
    const status = $('shotStatus')
    const tools = $('shotTools')
    const current = () => token === captureJob && $('capture').open
    const base =
      caption +
      ' · ' +
      total +
      ' ' +
      (plan.length > 1 ? ' · Часть ' + (index + 1) + ' из ' + plan.length : '')
    status.textContent = 'Готовим снимок…'
    try {
      const result = await paintSheet(plan[index], index, plan.length, current, (n) => {
        if (current()) status.textContent = 'Готовим снимок… ' + n
      })
      if (!current()) return
      const { blob, width, height, missing } = result
      const name = 'tierlist' + (plan.length > 1 ? '-' + (index + 1) : '') + '.png'
      const file = new File([blob], name, { type: 'image/png' })
      const url = URL.createObjectURL(file)
      const preview = new Image()
      preview.alt = 'Предпросмотр тир-листа'
      preview.src = url
      $('shotView').append(preview)
      $('shotView').scrollTop = 0
      status.textContent =
        base +
        ' · ' +
        width +
        ' × ' +
        height +
        ' px' +
        (missing ? ' · Не загрузилось постеров — ' + missing + '. Остались названия.' : '')
      const save = document.createElement('a')
      save.className = 'primary'
      save.href = url
      save.download = name
      save.textContent = 'Скачать PNG'
      tools.append(save)
      function action(label, fn) {
        const button = document.createElement('button')
        button.textContent = label
        button.onclick = async () => {
          try {
            await fn()
          } catch (e) {
            if (current() && e.name !== 'AbortError')
              status.textContent = 'Браузер заблокировал отправку. Скачай PNG.'
          }
        }
        tools.append(button)
      }
      if (navigator.canShare?.({ files: [file] }))
        action('Отправить', () => navigator.share({ files: [file] }))
      if (navigator.clipboard?.write && window.ClipboardItem)
        action('Копировать', async () => {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
          if (current()) status.textContent = 'Снимок скопирован'
        })
      if (index) action('← Назад', () => show(index - 1))
      if (index + 1 < plan.length) action('Далее →', () => show(index + 1))
    } catch {
      if (current()) status.textContent = 'Не удалось создать снимок. Попробуй выбрать одну категорию.'
    }
  }
  show(0)
}
async function paintSheet(groups, index, parts, current, progress) {
  await document.fonts.ready
  const canvas = document.createElement('canvas')
  const width = (canvas.width = 2160)
  const height = (canvas.height = 348 + groups.reduce((n, g) => n + g.height * 244 + 38, 0))
  const c = canvas.getContext('2d', { alpha: false })
  function rect(x, y, w, h, r, color) {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fillStyle = color
    c.fill()
  }
  function text(value, x, y, size, color, weight = 750, align = 'left') {
    c.fillStyle = color
    c.font = weight + ' ' + size + 'px Manrope, Arial, sans-serif'
    c.textAlign = align
    c.fillText(value, x, y)
  }
  rect(0, 0, width, height, 0, '#101018')
  rect(40, 36, 2080, 260, 32, '#211e39')
  c.save()
  c.clip()
  try {
    for (const layer of document.querySelectorAll('.panorama img')) {
      await layer.decode()
      c.drawImage(layer, 40, -6, 2080, 362)
    }
  } catch {}
  c.restore()
  text('Мой тир-лист', 100, 166, 82, 'white', 800)
  text('Personal Media Tierlist   /   pmtier.web.app', 104, 232, 29, '#e1dafa')
  if (parts > 1) text(index + 1 + ' / ' + parts, width - 100, 248, 32, 'white', 800, 'right')
  let y = 320,
    missing = 0,
    done = 0
  async function drawCard(a, x, top) {
    let img
    if (a.size) {
      try {
        const src = await getPic(a.id)
        if (!src || !src.startsWith('data:image/')) throw Error()
        img = new Image()
        img.src = src
        await img.decode()
      } catch {
        img = null
        missing++
      }
    }
    if (!current()) throw Error()
    c.save()
    rect(x, top, 160, 226, 14, '#413858')
    c.clip()
    if (img) c.drawImage(img, x, top, 160, 226)
    else text(Array.from(a.name)[0].toUpperCase(), x + 80, 114 + top, 70, '#e5dbff', 800, 'center')
    const lines = []
    let line = ''
    c.font = '800 18px Manrope, Arial, sans-serif'
    for (const char of a.name) {
      if (c.measureText(line + char).width > 146) {
        const space = line.lastIndexOf(' ')
        const split = space > 4 ? space : line.length
        lines.push(line.slice(0, split))
        line = line.slice(split).trimStart()
      }
      line += char
    }
    if (line) lines.push(line)
    if (lines.length > 5) {
      lines.length = 5
      lines[4] = Array.from(lines[4]).slice(0, -2).join('') + '…'
    }
    const shade = c.createLinearGradient(0, top + 176 - lines.length * 22, 0, top + 222)
    shade.addColorStop(0, '#09081500')
    shade.addColorStop(0.42, '#090815dd')
    shade.addColorStop(1, '#090815fa')
    rect(x, top, 160, 226, 0, shade)
    lines.forEach((s, i) =>
      text(s.trim(), x + 80, top + 210 - 22 * (lines.length - i - 1), 18, 'white', 800, 'center'),
    )
    c.restore()
    progress(++done)
  }
  try {
    for (const { grade, label, color, cards, height: rows } of groups) {
      const h = rows * 244 + 22
      rect(40, y, 2080, h, 24, '#1c1c28')
      rect(40, y, 160, h, 24, color + '24')
      text(grade, 120, y + h / 2 + 12, 68, color, 800, 'center')
      text(label, 120, y + h / 2 + 52, 21, color, 700, 'center')
      for (let i = 0; i < cards.length; i += 5) {
        if (!current()) throw Error()
        await Promise.all(
          cards
            .slice(i, i + 5)
            .map((a, j) =>
              drawCard(a, 222 + ((i + j) % 11) * 172, y + 20 + Math.floor((i + j) / 11) * 244),
            ),
        )
      }
      y += h + 16
    }
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw Error()
    return { blob, width, height, missing }
  } finally {
    canvas.width = 0
  }
}
