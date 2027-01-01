import {config,sdk} from './config.js'

const el = id => document.getElementById(id)
const header = document.querySelector('header')
const params = new URLSearchParams(location.search)
const uid = params.get('id')
function unavailable() {
  header.hidden = true
  el('message').textContent = 'Профиль закрыт или недоступен.'
}
async function load() {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid || '')) return unavailable()
  const {initializeApp} = await import(sdk+'firebase-app.js')
  const {getDatabase,onValue,ref} = await import(sdk+'firebase-database.js')
  const db = getDatabase(initializeApp(config))
  onValue(ref(db,'users/'+uid+'/profile'), snap => {
    const p = snap.val()
    if (!p?.visible) return unavailable()
    header.hidden = false
    document.querySelector('h1').textContent = p.nickname
    el('face').textContent = ['🍿','🎬','🐈','🚀','🌙','🐼','🦊','🎮'][p.avatar] || '🍿'
    el('message').textContent = 'Пользователь не опубликовал тир-лист.'
  }, unavailable)
}
load().catch(unavailable)
