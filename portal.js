import { randomBytes, scryptSync, createHash, timingSafeEqual } from 'node:crypto'

const roles = ['Aluno', 'Professor', 'Direção']
const digest = value => createHash('sha256').update(value).digest('hex')

function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return salt + ':' + scryptSync(password, salt, 64).toString('hex')
}

function photoType(photo) {
  if (typeof photo !== 'string' || photo.length > 2_800_000) return false
  const match = photo.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/)
  if (!match) return false
  const bytes = Buffer.from(match[2], 'base64')
  if (bytes.length > 2_000_000) return false
  switch (match[1]) {
    case 'jpeg': return bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
    case 'png': return bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
    case 'webp': return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
  }
}

// Public credential for the local demo. Deployments use ADMIN_PASSWORD.
const demoPassword = 'Atlantico-Lab!7mQ4'

export function createPortal(db, { demo, localOnly }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS portal_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('Aluno', 'Professor', 'Direção')),
      password TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS portal_sessions (
      token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES portal_users(id) ON DELETE CASCADE,
      expires INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS portal_settings (
      id INTEGER PRIMARY KEY CHECK(id = 1), name TEXT NOT NULL, message TEXT NOT NULL,
      color TEXT NOT NULL, photo TEXT NOT NULL
    ) STRICT;
    INSERT OR IGNORE INTO portal_settings VALUES
      (1, 'Escola Atlântico Sul', 'Portal escolar', '#245b96', '/school.webp');
  `)
  const find = db.prepare('SELECT * FROM portal_users WHERE username = ?')
  const insert = db.prepare('INSERT INTO portal_users (username, role, password) VALUES (?, ?, ?)')
  const settings = db.prepare('SELECT name, message, color, photo FROM portal_settings WHERE id = 1')
  const dummy = hashPassword(randomBytes(24).toString('hex'))
  const admin = find.get('admin')
  if (!admin) {
    const password = process.env.ADMIN_PASSWORD ?? (demo && localOnly ? demoPassword : '')
    if (password.length < 8) throw new Error('Define ADMIN_PASSWORD com pelo menos oito caracteres antes do primeiro arranque.')
    if (!localOnly && password === demoPassword) {
      throw new Error('Usa uma palavra-passe própria para uma instalação acessível pela rede.')
    }
    insert.run('admin', 'Direção', hashPassword(password))
  } else if (!localOnly && hashPassword(demoPassword, admin.password.split(':')[0]) === admin.password) {
    throw new Error('A base de demonstração com a palavra-passe fixa só pode ser usada localmente.')
  }
  const sessionByToken = db.prepare(`SELECT u.id, u.username, u.role FROM portal_sessions s
    JOIN portal_users u ON u.id = s.user_id WHERE s.token = ? AND s.expires > ?`)
  const attempts = new Map()
  const previewFallback = process.env.PREVIEW_SESSION_FALLBACK === '1'
  return async (req, res, path, send, readJson) => {
    const cookieToken = req.headers.cookie?.match(/(?:^|;\s*)school_session=([a-f0-9]{64})(?:;|$)/)?.[1]
    const header = req.headers['x-school-session']
    const previewToken = previewFallback && typeof header === 'string' && /^[a-f0-9]{64}$/.test(header)
      ? header
      : undefined
    const token = previewToken ?? cookieToken
    const user = token ? sessionByToken.get(digest(token), Date.now()) : undefined
    const secure = process.env.SECURE_COOKIES === '1' ? '; Secure' : ''
    const setCookie = (value, age) => res.setHeader('Set-Cookie',
      'school_session=' + value + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + age + secure)

    if (req.method === 'GET' && path === '/api/portal') return send(200, { user, settings: settings.get() })
    if (req.method === 'POST' && path === '/api/login') {
      const now = Date.now()
      const key = req.socket.remoteAddress
      for (const [address, entry] of attempts) if (entry.expires <= now) attempts.delete(address)
      const entry = attempts.get(key) ?? { count: 0, expires: now + 60_000 }
      if (entry.count >= 12) return send(429, { message: 'Demasiadas tentativas. Tenta novamente dentro de um minuto.' })
      const input = await readJson()
      const account = typeof input?.username === 'string' ? find.get(input.username.trim().toLowerCase()) : undefined
      const password = typeof input?.password === 'string' && input.password.length <= 128 ? input.password : ''
      const saved = account?.password ?? dummy
      const actual = hashPassword(password, saved.split(':')[0])
      if (!timingSafeEqual(Buffer.from(actual), Buffer.from(saved)) || !account || input.role !== account.role) {
        entry.count++
        attempts.set(key, entry)
        return send(401, { message: 'Utilizador, palavra-passe ou perfil incorreto.' })
      }
      attempts.delete(key)
      if (token) db.prepare('DELETE FROM portal_sessions WHERE token = ?').run(digest(token))
      db.prepare('DELETE FROM portal_sessions WHERE expires <= ?').run(now)
      const session = randomBytes(32).toString('hex')
      db.prepare('INSERT INTO portal_sessions VALUES (?, ?, ?)').run(digest(session), account.id, now + 28_800_000)
      setCookie(session, 28_800)
      return send(200, { session: previewFallback ? session : undefined })
    }
    if (!user) return send(401, { message: 'Inicia sessão para continuar.' })
    if (req.method === 'POST' && path === '/api/logout') {
      await readJson()
      db.prepare('DELETE FROM portal_sessions WHERE token = ?').run(digest(token))
      setCookie('', 0)
      return send(200, {})
    }
    if (path.startsWith('/api/admin/')) {
      if (user.role !== 'Direção') return send(403, { message: 'Esta área é reservada à Direção.' })
      if (req.method === 'GET' && path === '/api/admin/users') {
        return send(200, db.prepare('SELECT id, username, role FROM portal_users ORDER BY username').all())
      }
      if (req.method === 'POST' && path === '/api/admin/users') {
        const input = await readJson()
        const username = typeof input?.username === 'string' ? input.username.trim().toLowerCase() : ''
        if (!/^[a-z0-9._-]{3,40}$/.test(username) || !roles.includes(input?.role) ||
            typeof input?.password !== 'string' || input.password.length < 8 || input.password.length > 128) {
          return send(422, { message: 'Usa um nome de 3 a 40 caracteres (letras, números, ponto, hífen ou sublinhado), um perfil e uma palavra-passe entre 8 e 128 caracteres.' })
        }
        if (find.get(username)) return send(409, { message: 'Já existe um utilizador com esse nome.' })
        insert.run(username, input.role, hashPassword(input.password))
        return send(201, {})
      }
      const target = path.match(/^\/api\/admin\/users\/(\d+)$/)
      if (req.method === 'DELETE' && target) {
        await readJson()
        const id = Number(target[1])
        if (!Number.isSafeInteger(id)) return send(404, { message: 'Utilizador não encontrado.' })
        const account = db.prepare('SELECT username FROM portal_users WHERE id = ?').get(id)
        if (!account) return send(404, { message: 'Utilizador não encontrado.' })
        if (id === user.id || account.username === 'admin') {
          return send(409, { message: 'A tua conta e a conta principal não podem ser removidas por aqui.' })
        }
        db.prepare('DELETE FROM portal_users WHERE id = ?').run(id)
        return send(200, {})
      }
      if (req.method === 'PUT' && path === '/api/admin/settings') {
        const input = await readJson(2_810_000)
        const name = typeof input?.name === 'string' ? input.name.trim() : ''
        const message = typeof input?.message === 'string' ? input.message.trim() : ''
        if (!name || name.length > 80 || message.length > 160 || !/^#[0-9a-f]{6}$/i.test(input?.color) ||
            (input.photo !== undefined && !photoType(input.photo))) {
          return send(422, { message: 'Verifica o nome, o texto, a cor e a fotografia (JPEG, PNG ou WebP, até 2 MB).' })
        }
        db.prepare('UPDATE portal_settings SET name=?, message=?, color=?, photo=? WHERE id=1')
          .run(name, message, input.color, input.photo ?? settings.get().photo)
        return send(200, settings.get())
      }
    }
    return user
  }
}
