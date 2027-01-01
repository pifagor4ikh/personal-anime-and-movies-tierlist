let press, ghost, scrollFrame, actionCard
function clearActions() {
  actionCard = null
  $('actionTitle').textContent = ''
  $('moveGrades').replaceChildren()
}
$('actions').onclose = clearActions
$('deleteCard').onclick = () => {
  const card = actionCard
  $('actions').close()
  if (card) change(card)
}
$('moveCard').onclick = () => {
  $('moveGrades').hidden = false
  $('moveCard').hidden = true
}
function showActions(card) {
  actionCard = card
  $('actionTitle').textContent = card.name
  $('moveCard').hidden = false
  $('moveGrades').hidden = true
  $('moveGrades').replaceChildren()
  for (const [grade, label, color] of grades) {
    const b = document.createElement('button')
    b.style.background = color
    b.textContent = grade
    b.setAttribute('aria-label', grade + ' · ' + label)
    b.disabled = grade === card.grade
    b.onclick = () => {
      $('actions').close()
      change(card, { ...card, grade })
    }
    $('moveGrades').append(b)
  }
  $('actions').showModal()
}
function cancelGesture() {
  if (press) {
    clearTimeout(press.timer)
    press.button.draggable = true
    press.button.classList.remove('held')
    press = null
  }
  drag = null
  cancelAnimationFrame(scrollFrame)
  ghost?.remove()
  ghost = null
  $('edges').hidden = true
  clean()
}
function dropCard(target) {
  const card = drag
  cancelGesture()
  if (!card || !target || !items.includes(card)) return
  if (target.closest('.trash')) return change(card)
  const grade = target.closest('.row')?.dataset.grade
  const id = target.closest('.card')?.dataset.id
  if (grade && id !== card.id) change(card, { ...card, grade }, undefined, id || null)
}
for (const zone of document.querySelectorAll('.trash')) {
  zone.innerHTML = icon('close') + '<span>Удалить</span>'
  zone.ondragover = (e) => {
    if (!drag) return
    e.preventDefault()
    clean()
    zone.classList.add('over')
  }
  zone.ondragleave = clean
  zone.ondrop = (e) => {
    e.preventDefault()
    dropCard(zone)
  }
}
function highlightTouch() {
  clean()
  const target = document.elementFromPoint(press.x, press.y)
  target?.closest('.trash, .row')?.classList.add('over')
  target?.closest('.card')?.classList.add('before')
}
function scrollTouch() {
  if (!press || !ghost) return
  const speed = press.y < 60 ? -9 : press.y > innerHeight - 60 ? 9 : 0
  if (speed) {
    window.scrollBy(0, speed)
    highlightTouch()
    scrollFrame = requestAnimationFrame(scrollTouch)
  }
}
function bindGestures(button, card) {
  let lastTouch = -Infinity
  button.onmousedown = (e) => {
    if (e.button === 0 && !busy && ready && !press && !e.sourceCapabilities?.firesTouchEvents)
      $('edges').hidden = false
  }
  button.oncontextmenu = (e) => {
    e.preventDefault()
    if (e.pointerType === 'touch' || performance.now() - lastTouch < 800 || e.button !== 2 || drag)
      return
    change(card)
  }
  button.ondragstart = (e) => {
    if (press || busy || !ready) return e.preventDefault()
    drag = card
    $('edges').hidden = false
    e.dataTransfer.setData('text/plain', card.id)
    e.dataTransfer.effectAllowed = 'move'
  }
  button.ondragend = cancelGesture
  button.addEventListener(
    'touchstart',
    (e) => {
      lastTouch = performance.now()
      if (e.touches.length !== 1 || busy || !ready) return cancelGesture()
      cancelGesture()
      const { clientX: startX, clientY: startY } = e.touches[0]
      button.draggable = false
      press = { button, startX, startY }
      press.timer = setTimeout(() => {
        if (!button.isConnected || busy || !items.includes(card)) return cancelGesture()
        drag = card
        button.classList.add('held')
        $('edges').hidden = false
      }, 450)
    },
    { passive: true },
  )
  button.addEventListener(
    'touchmove',
    (e) => {
      if (press?.button !== button) return
      if (e.touches.length !== 1 || !e.cancelable) return cancelGesture()
      const { clientX: x, clientY: y } = e.touches[0]
      if (drag) e.preventDefault()
      if (!ghost && Math.hypot(x - press.startX, y - press.startY) < 10) return
      if (!drag) return cancelGesture()
      if (!ghost) {
        ghost = button.cloneNode(true)
        ghost.className = 'card ghost'
        ghost.disabled = true
        ghost.setAttribute('aria-hidden', 'true')
        document.body.append(ghost)
      }
      press.x = x
      press.y = y
      ghost.style.left = x + 'px'
      ghost.style.top = y + 'px'
      highlightTouch()
      cancelAnimationFrame(scrollFrame)
      scrollTouch()
    },
    { passive: false },
  )
  button.addEventListener(
    'touchend',
    (e) => {
      if (press?.button !== button) return
      if (!drag) return cancelGesture()
      e.preventDefault()
      const { clientX: x, clientY: y } = e.changedTouches[0]
      if (ghost) dropCard(document.elementFromPoint(x, y))
      else {
        cancelGesture()
        if (items.includes(card)) showActions(card)
      }
    },
    { passive: false },
  )
  button.ontouchcancel = cancelGesture
}
window.addEventListener('mouseup', () => {
  if (!drag && !press) $('edges').hidden = true
})
window.addEventListener('blur', cancelGesture)
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && (press || drag)) cancelGesture()
})
