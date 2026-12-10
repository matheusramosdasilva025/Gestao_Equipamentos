import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { createPortal } from './portal.js'

const demo = process.argv.includes('--demo')
const host = process.env.HOST ?? '127.0.0.1'
const localOnly = ['127.0.0.1', '::1', 'localhost'].includes(host)
const databaseFile = demo && localOnly && !process.env.ADMIN_PASSWORD
  ? './data/equipamentos-demo.db'
  : './data/equipamentos.db'
const database = new DatabaseSync(process.env.INVENTORY_DB ?? new URL(databaseFile, import.meta.url))
database.exec(readFileSync(new URL('./data/schema.sql', import.meta.url), 'utf8'))
const statuses = ['Operacional', 'Em reparação', 'Avariado', 'Abatido']
const insert = database.prepare('INSERT INTO equipment (name, quantity, location, status) VALUES (?, ?, ?, ?)')
const update = database.prepare('UPDATE equipment SET name = ?, quantity = ?, location = ?, status = ? WHERE id = ?')
const list = database.prepare('SELECT * FROM equipment ORDER BY name COLLATE NOCASE, id')

const portal = createPortal(database, { demo, localOnly })

if (demo && !list.get()) {
  insert.run('Projetor multimédia', 1, 'Sala 5', 'Operacional')
  insert.run('Cadeiras de formação', 40, 'Sala 3', 'Operacional')
  insert.run('Cadeira de rodas', 1, 'Receção', 'Em reparação')
  insert.run('Computador portátil', 2, 'Secretaria', 'Operacional')
  insert.run('Impressora de etiquetas', 1, 'Armazém', 'Avariado')
}

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/style.css', ['style.css', 'text/css']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/portal-ui.js', ['portal-ui.js', 'text/javascript']],
].map(([route, [file, type]]) => [route, [readFileSync(new URL('./public/' + file, import.meta.url)), type]]))

function validate(input) {
  const name = typeof input?.name === 'string' ? input.name.trim() : ''
  const location = typeof input?.location === 'string' ? input.location.trim() : ''
  const { quantity, status } = input ?? {}
  const errors = {}
  if (!name || name.length > 120) errors.name = 'Introduz uma designação com até 120 caracteres.'
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 2147483647) {
    errors.quantity = 'Introduz um número inteiro entre 0 e 2 147 483 647.'
  }
  if (!location || location.length > 120) errors.location = 'Introduz uma localização com até 120 caracteres.'
  if (!statuses.includes(status)) errors.status = 'Escolhe um estado da lista.'
  return { errors, values: [name, quantity, location, status] }
}

createServer(async (req, res) => {
  const send = (code, body, type = 'application/json') => {
    res.writeHead(code, { 'Content-Type': type.startsWith('image/') ? type : type + '; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' })
    res.end(type === 'application/json' ? JSON.stringify(body) : body)
  }

  try {
    const { pathname } = new URL(req.url, 'http://localhost')
    const asset = assets.get(pathname)
    if (req.method === 'GET' && asset) return send(200, ...asset)
    if (req.method === 'GET' && pathname === '/school.webp') {
      return send(200, readFileSync(new URL('./public/school.webp', import.meta.url)), 'image/webp')
    }
    if (!pathname.startsWith('/api/')) return send(404, { message: 'Página não encontrada.' })
    const readJson = async (limit = 8192) => {
      if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
        throw Object.assign(new Error('Formato de pedido inválido.'), { status: 415 })
      }
      let body = ''
      for await (const chunk of req.setEncoding('utf8')) {
        body += chunk
        if (body.length > limit) throw Object.assign(new Error('O pedido é demasiado grande.'), { status: 413 })
      }
      try {
        return JSON.parse(body)
      } catch {
        throw Object.assign(new Error('O pedido não contém dados válidos.'), { status: 400 })
      }
    }
    const user = await portal(req, res, pathname, send, readJson)
    if (res.writableEnded) return
    if (req.method === 'GET' && pathname === '/api/equipamentos') return send(200, list.all())

    const isNew = req.method === 'POST' && pathname === '/api/equipamentos'
    const match = pathname.match(/^\/api\/equipamentos\/(\d+)$/)
    const isEdit = req.method === 'PUT' && match
    if (!isNew && !isEdit) return send(404, { message: 'Página ou equipamento não encontrado.' })
    if (user.role === 'Aluno') return send(403, { message: 'O perfil Aluno tem acesso de consulta.' })
    const input = await readJson()
    const { errors, values } = validate(input)
    if (Object.keys(errors).length) return send(422, { errors })
    if (isNew) return send(201, { id: Number(insert.run(...values).lastInsertRowid) })
    const id = Number(match[1])
    if (!Number.isSafeInteger(id) || !update.run(...values, id).changes) {
      return send(404, { message: 'Equipamento não encontrado.' })
    }
    return send(200, { id })
  } catch (error) {
    if (error.status && !res.headersSent) return send(error.status, { message: error.message })
    console.error(error)
    if (!res.headersSent) send(500, { message: 'Não foi possível concluir o pedido. Tenta novamente.' })
  }
}).listen(Number(process.env.PORT ?? 3000), host)
