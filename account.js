import {config,sdk} from './config.js'
const el = id => document.getElementById(id)
const panel = el('accountPanel')
const button = el('account')
button.hidden = false
const share = el('shareBoard')
const hint = el('shareHint')
panel.addEventListener('close', () => { hint.hidden = true })
button.onclick = () => panel.showModal()
share.onclick = () => {
  if (!el('member').hidden && !el('shareTools').hidden && el('copyLink').onclick) {
    el('copyLink').click()
    return
  }
  hint.textContent = el('member').hidden
    ? 'Чтобы поделиться, войди через Google. Для гостевых карточек выбери «Скопировать гостевой список» после входа.'
    : 'Включи «Публичный профиль» и «Показывать мой тир-лист», затем сохрани профиль. Поиск по нику включать не обязательно.'
  hint.hidden = false
  panel.showModal()
  panel.scrollTop = 0
}
el('login').disabled = true
el('identity').textContent = 'Подключение к Google…'

async function connect() {
  const [{initializeApp}, api] = await Promise.all([
    import(sdk + 'firebase-app.js'), import(sdk + 'firebase-auth.js')
  ])
  const app = initializeApp(config)
  const auth = api.getAuth(app)
  try {
    await api.setPersistence(auth, api.browserLocalPersistence)
  } catch {
    // Keep Firebase's available storage if local storage is blocked.
    el('loginNote').textContent = 'Браузер ограничил хранение данных. При следующем посещении может понадобиться вход.'
  }
  async function run(control, action) {
    control.disabled = true
    el('accountError').textContent = ''
    try {
      await action()
      panel.close()
    } catch (e) {
      el('accountError').textContent = e.code === 'auth/popup-blocked'
        ? 'Разреши всплывающие окна для входа.'
        : 'Не удалось завершить действие. Проверь интернет и попробуй снова.'
    } finally {
      control.disabled = false
    }
  }
  el('login').onclick = () => run(el('login'), () =>
    api.signInWithPopup(auth, new api.GoogleAuthProvider()))
  el('logout').onclick = () => run(el('logout'), () => api.signOut(auth))
  const {setupCompare} = await import('./comparison.js?v=110')
  const compare = setupCompare(app)
  const {switchList} = await import('./cloud.js?v=110')
  api.onAuthStateChanged(auth, user => {
    switchList(app, user).then(()=>compare(user)).catch(() => {
      el('accountError').textContent = 'Облако недоступно. Выйди, чтобы вернуться к гостевому списку.'
    })
    share.hidden = false
    hint.hidden = true
    button.textContent = user ? 'Профиль' : 'Войти'
    el('identity').textContent = user
      ? user.displayName || 'Аккаунт Google'
      : 'Можно продолжить без входа. Гостевой список остаётся в этом браузере.'
    el('login').hidden = !!user
    el('login').disabled = false
    el('member').hidden = !user
    el('accountError').textContent = ''
  })
}

connect().catch(() => {
  el('identity').textContent = 'Google сейчас недоступен. Гостевой режим работает без входа.'
})
