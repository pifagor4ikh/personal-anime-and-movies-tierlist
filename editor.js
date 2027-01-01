function showPic(p) {
  $('correctKind').hidden = !p || !$('kindField').hidden
  photo = p
  $('picture').hidden = !p
  if (p) $('preview').src = p
  else $('preview').removeAttribute('src')
}
let selectedMedia
let job = 0,
  searchRequest
$('find').insertAdjacentHTML('afterbegin', icon('search'))
function resetSearch() {
  searchRequest?.abort()
  searchRequest = null
  $('results').replaceChildren()
  $('hint').textContent = ''
  $('find').disabled = false
}
let autoSearch = false
$('nameField').oninput = resetSearch
$('correctKind').onclick = () => {
  $('kindField').hidden = false
  $('correctKind').hidden = true
  $('kind').focus()
}
$('kind').onchange = () => {
  resetSearch()
  autoSearch = $('kind').value === 'Без типа'
  $('autoHelp').hidden = !autoSearch
  $('nameField').placeholder =
    $('kind').value === 'Фильм' ? 'Например, Интерстеллар' : 'Например, Атака титанов'
}
$('nameField').onkeydown = (e) => {
  if (e.key === 'Enter') {
    e.preventDefault()
    $('find').click()
  }
}
function clearEditor() {
  job++
  editing = null
  selectedMedia = undefined
  original = photo = ''
  $('form').reset()
  $('preview').removeAttribute('src')
  $('picture').hidden = $('correctKind').hidden = true
  $('error').textContent = ''
  resetSearch()
}
$('editor').onclose = () => {
  if (!$('editor').open) clearEditor()
}
$('find').onclick = async () => {
  resetSearch()
  const name = $('nameField').value.trim(),
    hint = $('hint'),
    results = $('results')
  if (!name) {
    hint.textContent = 'Сначала введи название.'
    $('nameField').focus()
    return
  }
  searchRequest = new AbortController()
  const signal = searchRequest.signal
  const get = async (url, ms) => {
    const r = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(ms)]),
      referrerPolicy: 'no-referrer',
    })
    if (!r.ok) throw Error()
    return r.json()
  }
  $('find').disabled = true
  hint.textContent = 'Ищу постеры…'
  const seen = new Set()
  let filmCount = 0,
    showCount = 0
  const normalizeTitle = (t) =>
    fold(t)
      .normalize('NFKC')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
  const rank = (title, q) =>
    normalizeTitle(title) === normalizeTitle(q)
      ? 0
      : normalizeTitle(title).startsWith(normalizeTitle(q) + ' ')
        ? 1
        : 2
  let success = false
  async function lookup(q, local = false) {
    const data = await get('https://api.tvmaze.com/search/shows?q=' + encodeURIComponent(q), 8500)
    if (signal.aborted) return
    success = true
    for (const { show } of data) {
      if (local && show.name.toLowerCase() !== q.toLowerCase()) continue
      const url = show.image?.medium
      if (!url?.startsWith('https://static.tvmaze.com/') || seen.has(show.id) || showCount >= 10)
        continue
      seen.add(show.id)
      showCount++
      offer(
        url,
        show.name,
        show.premiered?.slice(0, 4),
        show.language === 'Japanese' && show.type === 'Animation' ? 'Аниме' : 'Сериал',
        rank(show.name, q),
        'tv:' + show.id,
      )
    }
  }
  function offer(url, title, year, kind, priority, media) {
    const label = title + (year && !title.includes(year) ? ' · ' + year : '')
    const btn = document.createElement('button'),
      img = document.createElement('img')
    btn.type = 'button'
    img.alt = ''
    img.onerror = () => {
      img.replaceWith('Нет превью')
    }
    img.referrerPolicy = 'no-referrer'
    img.src = url
    btn.title = label
    const badge = document.createElement('small')
    badge.textContent = kind
    btn.dataset.kind = kind
    btn.dataset.title = title
    if (validMedia(media)) btn.dataset.media = media
    btn.style.order = priority
    btn.append(img, badge, btn.title)
    btn.onclick = () =>
      loadPhoto(
        async () => {
          const r = await fetch(url, {
            signal: AbortSignal.timeout(12000),
            referrerPolicy: 'no-referrer',
          })
          if (!r.ok) throw Error()
          return r.blob()
        },
        () => {
          selectedMedia = btn.dataset.media
          const field = $('nameField')
          if (!editing && field.value.trim() === name && title.trim()) {
            field.value = title.trim().slice(0, field.maxLength).replace(/[\uD800-\uDBFF]$/, '')
          }
          if (autoSearch || (!editing && kind === 'Аниме')) $('kind').value = kind
          $('autoHelp').hidden = true
          $('correctKind').hidden = !$('kindField').hidden
          resetSearch()
          hint.textContent = 'Постер выбран · ' + $('kind').value + '. Нажми «Сохранить».'
        },
      )
    results.append(btn)
    hint.textContent = 'Выбери постер для «' + name + '»'
  }

  async function movies() {
    const ru = /[а-яё]/i.test(name)
    const q = name.replace(/^(фильм|movie)\s+/i, '').trim()
    const params = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrsearch: q + (ru ? ' фильм' : ' film'),
      gsrlimit: 16,
      prop: 'pageimages|description|pageprops',
      ppprop: 'wikibase_item',
      piprop: 'original',
      pilicense: 'any',
      format: 'json',
      origin: '*',
    })
    const data = await get('https://' + (ru ? 'ru' : 'en') + '.wikipedia.org/w/api.php?' + params, 10500)
    if (signal.aborted || data.error) return
    success = true
    const norm = (t) =>
      fold(t)
        .replace(/[^a-zа-я0-9]+/g, ' ')
        .trim()
    const words = norm(q)
      .split(' ')
      .filter((x) => x.length > 2 && !/^\d{4}$/.test(x))
    const pages = Object.values(data.query?.pages || {}).sort((a, b) => a.index - b.index)
    for (const x of pages) {
      const { width, height, source: url } = x.original || {}
      if (
        !url?.startsWith('https://upload.wikimedia.org/') ||
        width >= height ||
        width * height > 16000000 ||
        seen.has(url)
      )
        continue
      const info = x.title + ' ' + (x.description || '')
      if (
        !/фильм|кинофильм|\bfilms?\b|\bmovie\b/i.test(info) ||
        /^список |^list of |саундтрек|soundtrack|сериал|многосерийный|film festival|film director/i.test(
          info,
        )
      )
        continue
      const title = norm(x.title)
      if (
        !title.includes(norm(q)) &&
        !(words.length && words.some((w) => title.split(' ').includes(w))) &&
        x.index > 1
      )
        continue
      const year = info.match(/\b(?:18|19|20)\d{2}\b/)?.[0]
      const label = x.title.replace(/\s*\([^)]*(?:фильм|film)[^)]*\)$/i, '')
      seen.add(url)
      offer(url, label, year, 'Фильм', rank(label, q), x.pageprops?.wikibase_item)
      if (++filmCount === 8) break
    }
  }
  async function translated() {
    const q = name
      .replace(/^(аниме|сериал)\s+/i, '')
      .replace(/\s*\((?:аниме|сериал|телесериал|[0-9]{4})\)$/i, '')
      .trim()
    let title
    try {
      const wd = await get(
        'https://www.wikidata.org/w/api.php?action=wbsearchentities&language=ru&uselang=en&search=' +
          encodeURIComponent(q) +
          '&limit=10&format=json&origin=*',
        4500,
      )
      const choices = wd.search.filter(
        (x) =>
          x.label &&
          /television|tv series|sitcom|anime|manga|web series|animated series/i.test(x.description),
      )
      title = choices[0]?.label
      if (title) await lookup(title)
      if (showCount || signal.aborted) return
    } catch {}

    const wiki = await get(
      'https://ru.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=' +
        encodeURIComponent(q) +
        '&gsrlimit=5&prop=langlinks&lllang=en&format=json&origin=*',
      6000,
    )
    const pages = Object.values(wiki.query?.pages || {}).sort((a, b) => a.index - b.index)
    const titles = pages
      .map((x) => x.langlinks?.[0]?.['*']?.replace(/\s*\([^)]*\)$/, ''))
      .filter(Boolean)
    if (titles.length && titles[0] !== title) await lookup(titles[0])
  }
  const jobs = []
  if (autoSearch || $('kind').value === 'Фильм') jobs.push(movies())
  if (autoSearch || $('kind').value !== 'Фильм') {
    if (/[а-яё]/i.test(name)) jobs.push(translated(), lookup(name, true))
    else jobs.push(lookup(name))
  }
  await Promise.allSettled(jobs)
  if (signal.aborted) return
  $('find').disabled = false
  if (!seen.size)
    hint.textContent = success
      ? 'Постеры не найдены. Попробуй английское название или загрузи файл.'
      : 'Поиск недоступен. Проверь интернет или попробуй позже.'
}

let original = ''
async function edit(g, a) {
  if (busy || !ready) return
  const ticket = ++job
  try {
    const loaded = a?.size ? await getPic(a.id) : ''
    if (ticket !== job) return
    original = loaded
  } catch {
    if (ticket === job) notify('Не удалось открыть карточку')
    return
  }
  $('keepDraft').hidden = true
  job++
  editing = a
  selectedMedia = a?.media
  $('form').reset()
  $('save').disabled = false
  $('error').textContent = ''
  $('heading').textContent = a ? 'Изменить карточку' : 'Добавить в тир-лист'
  $('remove').hidden = !a
  $('kindField').hidden = !a
  $('correctKind').hidden = true
  $('nameField').value = a?.name || ''
  $('kind').value = a?.type || 'Без типа'
  $('tier').value = g
  $('kind').onchange()
  showPic(original)
  $('editor').showModal()
}
$('clearPic').onclick = () => {
  job++
  $('save').disabled = false
  selectedMedia = undefined
  showPic('')
  $('poster').value = ''
}
$('poster').onchange = async (e) => {
  const file = e.target.files[0]
  if (!file) return
  loadPhoto(() => file, () => { selectedMedia = undefined; resetSearch() })
}
async function loadPhoto(source, done) {
  const token = ++job
  $('save').disabled = true
  $('error').textContent = ''
  try {
    const img = await createImageBitmap(await source())
    if (token !== job) {
      img.close()
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = 320
    canvas.height = 448
    const scale = Math.max(320 / img.width, 448 / img.height),
      w = img.width * scale,
      h = img.height * scale
    canvas.getContext('2d').drawImage(img, (320 - w) / 2, (448 - h) / 2, w, h)
    img.close()
    showPic(canvas.toDataURL('image/jpeg', 0.86))
    done()
    $('poster').value = ''
  } catch {
    if (token === job) $('error').textContent = 'Не удалось загрузить постер. Попробуй другую картинку.'
  } finally {
    if (token === job) $('save').disabled = false
  }
}
$('form').onsubmit = async (e) => {
  e.preventDefault()
  const name = $('nameField').value.trim()
  if (!name) {
    $('nameField').focus()
    return
  }
  const a = meta(
    {
      id: editing?.id || crypto.randomUUID(),
      name,
      media: selectedMedia,
      type: $('kind').value,
      grade: $('tier').value,
      photo,
    },
    0,
  )
  await change(editing, a, editing && photo === original ? undefined : photo)
}
$('keepDraft').onclick = () => {
  if (busy || $('save').disabled || !$('form').reportValidity() || !$('nameField').value.trim()) return
  editing = null
  $('remove').hidden = $('keepDraft').hidden = true
  $('heading').textContent = 'Новая карточка'
  $('form').requestSubmit()
}
$('remove').onclick = () => {
  if (confirm('Удалить «' + editing.name + '»?')) change(editing)
}
$('openBackup').onclick = () => {
  if (!busy) {
    $('issue').textContent = ''
    $('backup').showModal()
  }
}
