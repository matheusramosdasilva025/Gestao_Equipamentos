const el = id => document.getElementById(id)

const previewSessionKey = 'school-preview-session'
let previewSession

try {
  previewSession = sessionStorage.getItem(previewSessionKey)
} catch {
  // The preview can still use an in-memory session if browser storage is disabled.
}

function savePreviewSession(value) {
  previewSession = value
  try {
    if (value) sessionStorage.setItem(previewSessionKey, value)
    else sessionStorage.removeItem(previewSessionKey)
  } catch {
    // Keep the session in memory for the current page.
  }
}

export function portalFetch(path, options = {}) {
  const headers = new Headers(options.headers)
  if (previewSession) headers.set('X-School-Session', previewSession)
  return fetch(path, { ...options, headers })
}

async function api(path, method = 'GET', body = {}) {
  const options = method === 'GET' ? {} : {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }
  const response = await portalFetch('/api/' + path, options)
  if (!response.headers.get('Content-Type')?.includes('application/json')) {
    throw new Error('A pré-visualização não respondeu. Abre o portal num separador do navegador e tenta novamente.')
  }
  const data = await response.json()
  if (!response.ok) throw new Error(data.message)
  return data
}

function applySettings(settings) {
  el('cover-name').textContent = settings.name
  el('cover-message').textContent = settings.message
  el('school-name').textContent = settings.name
  el('school-photo').src = settings.photo
  document.title = settings.name + ' · Portal escolar'
  document.documentElement.style.setProperty('--brand-accent', settings.color)
  const channels = settings.color.slice(1).match(/../g).map(channel => {
    const value = Number.parseInt(channel, 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  const luminance = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
  document.documentElement.style.setProperty('--on-accent', luminance > 0.179 ? '#0a0a0a' : 'white')
  const form = el('settings-form')
  for (const field of ['name', 'message', 'color']) form.elements[field].value = settings[field]
}

function fileData(file) {
  if (file.size > 2_000_000) throw new Error('A fotografia deve ter até 2 MB.')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('Não foi possível ler a fotografia.'))
    reader.readAsDataURL(file)
  })
}

function bindSubmit(id, feedback, action) {
  const form = el(id)
  const button = form.querySelector('[type=submit]')
  form.addEventListener('submit', async event => {
    event.preventDefault()
    if (button.disabled) return
    button.disabled = true
    el(feedback).textContent = ''
    try {
      await action(form)
    } catch (error) {
      el(feedback).textContent = error.message || 'Não foi possível concluir o pedido.'
    } finally {
      button.disabled = false
    }
  })
}

function configureAdmin(user) {
  async function loadUsers() {
    const users = await api('admin/users')
    el('user-list').replaceChildren(...users.map(account => {
      const row = document.createElement('li')
      const label = document.createElement('span')
      label.textContent = account.username + ' · ' + account.role
      row.append(label)
      if (account.username !== 'admin' && account.id !== user.id) {
        const remove = document.createElement('button')
        remove.type = 'button'
        remove.textContent = 'Remover'
        remove.setAttribute('aria-label', 'Remover ' + account.username)
        remove.addEventListener('click', async () => {
          if (!window.confirm('Remover o utilizador ' + account.username + '?')) return
          remove.disabled = true
          try {
            await api('admin/users/' + account.id, 'DELETE')
            row.remove()
            el('users-feedback').textContent = 'Utilizador removido.'
          } catch (error) {
            el('users-feedback').textContent = error.message
            remove.disabled = false
          }
        })
        row.append(remove)
      }
      return row
    }))
  }

  const nav = el('admin-nav')
  function openPanel(id) {
    for (const button of nav.querySelectorAll('button')) {
      const current = button.dataset.panel === id
      button.setAttribute('aria-pressed', String(current))
      el(button.dataset.panel).hidden = !current
    }
    if (id === 'admin-panel') {
      loadUsers().catch(error => { el('users-feedback').textContent = error.message })
    }
  }
  nav.hidden = false
  for (const button of nav.querySelectorAll('button')) button.addEventListener('click', () => openPanel(button.dataset.panel))
  openPanel('inventory-panel')

  bindSubmit('settings-form', 'settings-feedback', async form => {
    const { name, message, color } = Object.fromEntries(new FormData(form))
    const photo = form.elements.photo.files[0]
    const update = { name, message, color }
    if (photo) update.photo = await fileData(photo)
    applySettings(await api('admin/settings', 'PUT', update))
    form.elements.photo.value = ''
    el('settings-feedback').textContent = 'Interface atualizada.'
  })
  bindSubmit('user-form', 'users-feedback', async form => {
    await api('admin/users', 'POST', Object.fromEntries(new FormData(form)))
    form.reset()
    el('users-feedback').textContent = 'Utilizador criado.'
    await loadUsers()
  })
}

export async function initialisePortal(onSignIn) {
  const { user, settings } = await api('portal')
  applySettings(settings)
  el('portal-loading').hidden = true

  function showWorkspace(account) {
    el('login-screen').hidden = true
    el('workspace').hidden = false
    el('account-role').textContent = account.username + ' · ' + account.role
    el('logout').addEventListener('click', async () => {
      try {
        await api('logout', 'POST')
        savePreviewSession(undefined)
        window.location.reload()
      } catch (error) {
        window.alert(error.message)
      }
    })
    if (account.role === 'Direção') configureAdmin(account)
    onSignIn(account)
  }

  if (user) {
    showWorkspace(user)
    return
  }

  savePreviewSession(undefined)
  el('login-screen').hidden = false
  bindSubmit('login-form', 'login-error', async form => {
    const { session } = await api('login', 'POST', Object.fromEntries(new FormData(form)))
    const { user: cookieUser } = await api('portal')
    if (cookieUser) {
      form.reset()
      showWorkspace(cookieUser)
      return
    }

    if (session) {
      savePreviewSession(session)
      const { user: previewUser } = await api('portal')
      if (previewUser) {
        form.reset()
        showWorkspace(previewUser)
        return
      }
      savePreviewSession(undefined)
    }
    throw new Error('O navegador não conseguiu manter a sessão. Abre o portal num separador e tenta novamente.')
  })
}
