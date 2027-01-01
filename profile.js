import {ref,onValue,set} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js'

const el = id => document.getElementById(id)
export function profile(db, uid) {
  const target = ref(db,'users/'+uid+'/profile')
  const form = el('profileForm')
  const link = el('profileLink')
  const save = el('saveProfile')
  const msg = el('profileMsg')
  let active = true
  form.reset()
  link.hidden = save.disabled = true
  link.href = new URL('./profile.html?id='+encodeURIComponent(uid),location.href)
  msg.textContent = ''
  const share = el('shareTools')
  const publish = el('publishList')
  const manual = el('manualCopy')
  share.hidden = manual.hidden = true
  el('visible').onchange = () => {
    publish.disabled = !el('visible').checked
    if (publish.disabled) publish.checked = false
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text)
      msg.textContent = 'Скопировано.'
    } catch {
      manual.hidden = false
      manual.value = text
      manual.select()
      msg.textContent = 'Скопируй выделенный текст.'
    }
  }
  el('copyLink').onclick = () => copy(link.href)
  el('copyEmbed').onclick = () => {
    const frame = document.createElement('iframe')
    frame.title = 'Personal Media Tierlist'
    frame.src = link.href + '&embed=1'
    frame.style.cssText = 'width:100%;height:650px;border:0;border-radius:16px'
    frame.loading = 'lazy'
    frame.referrerPolicy = 'no-referrer'
    copy(frame.outerHTML)
  }
  const stop = onValue(target, snap => {
    const data = snap.val() || {}
    el('nickname').value = data.nickname || ''
    el('avatar').selectedIndex = data.avatar ?? 0
    el('visible').checked = !!data.visible
    link.hidden = !data.visible
    publish.disabled = !data.visible
    publish.checked = !!data.shared && !!data.visible
    share.hidden = !publish.checked
    manual.hidden = true
    save.disabled = false
  }, () => {msg.textContent = 'Профиль недоступен.'})
  form.oninput = () => {msg.textContent = ''}
  form.onsubmit = async e => {
    e.preventDefault()
    const nickname = el('nickname').value.trim()
    if (!nickname) {
      msg.textContent = 'Введи ник.'
      return
    }
    const visible = el('visible').checked
    save.disabled = true
    msg.textContent = 'Сохранение…'
    try {
      await set(target, {nickname, avatar:el('avatar').selectedIndex, visible, shared:visible && publish.checked})
      if (active) msg.textContent = visible ? 'Профиль опубликован.' : 'Профиль закрыт.'
    } catch {
      if (active) msg.textContent = 'Не удалось сохранить профиль.'
    } finally {
      if (active) save.disabled = false
    }
  }
  return () => { active = false; stop(); form.reset(); link.hidden = true }
}
