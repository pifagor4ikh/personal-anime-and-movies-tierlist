import {names,avatarURL,cropPNG} from './avatars.js'
import {ref,onValue,update} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js'

const el = id => document.getElementById(id)
export function profile(db, uid) {
  const target = ref(db,'users/'+uid+'/profile')
  const form = el('profileForm')
  const link = el('profileLink')
  const save = el('saveProfile')
  const msg = el('profileMsg')
  let active = true
  form.reset()
  const file = el('avatarFile')
  const info = el('avatarInfo')
  const gallery = el('avatars')
  const badge = new Image()
  badge.alt = ''
  el('account').setAttribute('aria-label','Профиль')
  el('account').prepend(badge)
  let avatar=0, avatarPng=null, request=0, loaded=false
  function select(index, png=null) {
    request++
    avatar=index
    avatarPng=png
    el('avatarPreview').src = avatarURL({avatar,avatarPng})
    Array.from(gallery.children).forEach((btn,i)=>btn.setAttribute('aria-pressed',String(!png && i===index)))
    info.textContent = 'До 10 МБ · квадратная обрезка по центру'
    save.disabled = !loaded
  }
  gallery.replaceChildren(...names.map((name,i)=>{
    const button=document.createElement('button')
    const img=new Image()
    img.src=avatarURL({avatar:i})
    img.alt=button.title=name
    button.type='button'
    button.onclick=()=>{select(i);msg.textContent=''}
    button.append(img)
    return button
  }))
  select(0)
  el('uploadAvatar').onclick=()=>file.click()
  file.onchange=async()=>{
    const chosen=file.files[0]
    if(!chosen)return
    file.value=''
    const id=++request
    save.disabled=true
    info.textContent='Обработка PNG…'
    try {
      const png=await cropPNG(chosen)
      if(active && id===request) {
        select(avatar,png)
        info.textContent='Проверь обрезку и сохрани профиль.'
      }
    } catch {
      if(active && id===request){
        info.textContent='Выбери корректный PNG до 10 МБ и 25 мегапикселей.'
        save.disabled=!loaded
      }
    }
  }
  link.hidden = save.disabled = true
  link.href = new URL('./profile.html?id='+encodeURIComponent(uid),location.href)
  msg.textContent = ''
  const share = el('shareTools')
  const publish = el('publishList')
  const manual = el('manualCopy')
  share.hidden = manual.hidden = true
  const discover = el('discover')
  publish.onchange = () => {
    discover.disabled = !publish.checked
    if (discover.disabled) discover.checked = false
  }
  el('visible').onchange = () => {
    publish.disabled = !el('visible').checked
    if (publish.disabled) publish.checked = false
    publish.onchange()
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text)
      if(!active)return
      if(el('accountPanel').open)msg.textContent = 'Скопировано.'
      else window.notify('Ссылка на тир-лист скопирована')
    } catch {
      if(!active)return
      if(share.hidden)return
      if(!el('accountPanel').open)el('accountPanel').showModal()
      manual.hidden = false
      manual.value = text
      manual.focus()
      manual.select()
      manual.scrollIntoView({block:'nearest'})
      msg.textContent = 'Скопируй выделенный текст.'
    }
  }
  let shortURL, preparing
  async function prepareLink() {
    if (preparing || shortURL) return
    preparing = true
    try {
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(uid)))
      const code = Array.from(digest.slice(0,10), b => (b%36).toString(36)).join('')
      if (!active || share.hidden) return
      await update(ref(db), {['linkOwners/'+uid]:code, ['links/'+code]:uid})
      if (active) shortURL = 'https://pmtier.web.app/' + code
    } catch { /* The full profile URL remains available. */ }
    finally { preparing = false }
  }
  el('copyLink').onclick = () => copy(shortURL || link.href)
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
    if(!active)return
    const data = snap.val() || {}
    el('nickname').value = data.nickname || ''
    loaded=true
    select(data.avatar ?? 0,data.avatarPng || null)
    badge.src=avatarURL(data)
    el('visible').checked = !!data.visible
    link.hidden = !data.visible
    publish.disabled = !data.visible
    publish.checked = !!data.shared && !!data.visible
    discover.disabled = !publish.checked
    discover.checked = publish.checked && !!data.searchable
    share.hidden = !publish.checked
    if (publish.checked) prepareLink()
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
      const shared = visible && publish.checked
      const searchable = shared && discover.checked
      await update(ref(db), {
        ['users/'+uid+'/profile']: {nickname, avatar, avatarPng, visible, shared, searchable},
        ['nicknames/'+uid]: searchable ? nickname.toLowerCase() : null
      })
      if (active) msg.textContent = visible ? 'Профиль опубликован.' : 'Профиль закрыт.'
    } catch {
      if (active) msg.textContent = 'Не удалось сохранить профиль.'
    } finally {
      if (active) save.disabled = false
    }
  }
  return () => {
    active=false
    request++
    stop()
    avatarPng=null
    badge.remove()
    el('account').removeAttribute('aria-label')
    el('avatarPreview').removeAttribute('src')
    gallery.replaceChildren()
    link.removeAttribute('href')
    link.hidden=manual.hidden=share.hidden=true
    form.reset()
    manual.value=file.value=info.textContent=msg.textContent=''
    form.oninput=form.onsubmit=file.onchange=el('visible').onchange=publish.onchange=null
    for(const id of ['copyLink','copyEmbed','uploadAvatar'])el(id).onclick=null
  }
}
