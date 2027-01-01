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
  const stop = onValue(target, snap => {
    const data = snap.val() || {}
    el('nickname').value = data.nickname || ''
    el('avatar').selectedIndex = data.avatar ?? 0
    el('visible').checked = !!data.visible
    link.hidden = !data.visible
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
      await set(target, {nickname, avatar:el('avatar').selectedIndex, visible})
      if (active) msg.textContent = visible ? 'Профиль опубликован.' : 'Профиль закрыт.'
    } catch {
      if (active) msg.textContent = 'Не удалось сохранить профиль.'
    } finally {
      if (active) save.disabled = false
    }
  }
  return () => { active = false; stop(); form.reset(); link.hidden = true }
}
