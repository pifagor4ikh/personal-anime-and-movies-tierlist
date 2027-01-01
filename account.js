// Firebase web identifiers are public. Database permissions are enforced by rules.
const sdk = 'https://www.gstatic.com/firebasejs/11.10.0/'
const config = {
  databaseURL: 'https://personal-media-tierlist-default-rtdb.europe-west1.firebasedatabase.app',
  apiKey: 'AIzaSyBty6DLrQtqwKj3NWELgIJ7HRHB1xeAdxY',
  authDomain: 'personal-media-tierlist.firebaseapp.com',
  projectId: 'personal-media-tierlist',
  appId: '1:913116811106:web:97b6e59c020369263a263b'
}

const el = id => document.getElementById(id)
const panel = el('accountPanel')
const button = el('account')
button.hidden = false
button.onclick = () => panel.showModal()
el('login').disabled = true
el('identity').textContent = 'Подключение к Google…'

async function connect() {
  const [{initializeApp}, api] = await Promise.all([
    import(sdk + 'firebase-app.js'), import(sdk + 'firebase-auth.js')
  ])
  const app = initializeApp(config)
  const auth = api.getAuth(app)
  await api.setPersistence(auth, api.browserSessionPersistence)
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
  const {switchList} = await import('./cloud.js')
  api.onAuthStateChanged(auth, user => {
    switchList(app, user).catch(() => {
      el('accountError').textContent = 'Облако недоступно. Выйди, чтобы вернуться к гостевому списку.'
    })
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
