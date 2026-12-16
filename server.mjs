import { createServer } from 'node:http'
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { realpath, stat } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { networkInterfaces } from 'node:os'
import { isIPv4 } from 'node:net'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { roomEngine, ApiError, need, rateLimiter, codeOK, TTL } from './rooms.mjs'
import { elapsedAt } from './life.mjs'
const PUBLIC = realpathSync(fileURLToPath(new URL('./public/', import.meta.url))) + sep
const DATA = fileURLToPath(new URL('./.data/', import.meta.url))
const MIME = {
  '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.json': 'application/json'
}
function makeRooms(dir, clock, botDelay) {
  const rooms = new Map()
  const file = code => join(dir, code + '.json')
  function remove(code) {
    rmSync(file(code), { force: true })
    rooms.delete(code)
  }
  function save(room) {
    const target = file(room.code)
    room.saved = clock()
    writeFileSync(target + '.tmp', JSON.stringify(room), { mode: 0o600 })
    renameSync(target + '.tmp', target)
    rooms.set(room.code, room)
  }
  for (const name of readdirSync(dir)) {
    if (!/^[0-9]{6}\.json$/.test(name)) continue
    try {
      const r = JSON.parse(readFileSync(join(dir, name), 'utf8'))
      if (r.format !== 1 || r.code + '.json' !== name || !codeOK(r.code)) continue
      if (clock() - r.touched >= TTL) {
        remove(r.code)
        continue
      }
      // Allow a fresh grace period while the browsers reconnect after a restart.
      for (const s of r.seats) if (!s.bot) Object.assign(s, { online: false, autoplay: false, lastSeen: clock() })
      if(r.game?.version===2&&r.game.phase!=='end'){
        r.game.elapsed=elapsedAt(r.game,r.saved)
        r.game.anchor=null
      }
      r.lastMove = clock()
      rooms.set(r.code, r)
    } catch {
      console.warn('无法恢复存档，已保留原文件', name)
    }
  }
  return roomEngine({ rooms, save, remove, exists:code=>existsSync(file(code)) },clock,botDelay)
}

async function readBody(req) {
  need(/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || ''), '需要 JSON 请求', 415)
  need(!['cross-site', 'same-site'].includes(req.headers['sec-fetch-site']), '请在本网站内操作', 403)
  const limit = 8192
  need(!(Number(req.headers['content-length']) > limit), '请求过大', 413)
  const chunks = []
  let bytes = 0
  for await (const chunk of req) {
    bytes += chunk.length
    need(bytes <= limit, '请求过大', 413)
    chunks.push(chunk)
  }
  let input
  try { input = JSON.parse(Buffer.concat(chunks).toString()) } catch {}
  need(input && typeof input.op === 'string', '请求格式错误')
  return input
}
function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(data))
}

// Only a direct fetch from the local game page may discover one candidate LAN address.
const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
const forwarded = /^(?:forwarded|via|client-ip|true-client-ip|cf-|cdn-|proxy-|x-(?:forwarded|real-|original-|proxy|client-|envoy-|cluster-|remote-))/i
const adapterTypes = [/^en0$/i, /^en1$/i, /^(?:wl[\w.-]*|wi-?fi|无线局域网)(?: \d+)?$/i,
  /^(?:en\d+|eth\d+|en[opxs]\w+|ethernet|以太网)(?: \d+)?$/i]
const privateAddress = /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/
export function localInvite(req, listening, interfaces = networkInterfaces) {
  const { socket, headers } = req
  if (req.method !== 'GET' || req.url !== '/local-invite' || listening?.address !== '0.0.0.0') return null
  if (!loopback.has(socket.remoteAddress) || !loopback.has(socket.localAddress)) return null
  if (Object.keys(headers).some(key => forwarded.test(key)) || headers['sec-fetch-site'] !== 'same-origin') return null
  if (headers['sec-fetch-dest'] && headers['sec-fetch-dest'] !== 'empty') return null
  const port = listening.port
  const host = headers.host?.toLowerCase()
  if (!['localhost', '127.0.0.1', '[::1]'].some(name => host === name + ':' + port || (port === 80 && host === name))) return null
  try {
    const origin = new URL('http://' + host).origin
    if (headers.origin && headers.origin !== origin) return null
    if (!headers.referer || new URL(headers.referer).origin !== origin) return null
    const adapters = Object.entries(interfaces())
    for (const type of adapterTypes) {
      for (const [name, records] of adapters) {
        if (!type.test(name)) continue
        const ip = records?.find(({ internal, address }) => !internal && isIPv4(address) && privateAddress.test(address))
        if (ip) return 'http://' + ip.address + ':' + port
      }
    }
  } catch {
    // Missing metadata or unavailable network information disables the suggestion.
  }
  return null
}

async function serve(req, res, path) {
  need(req.method === 'GET' || req.method === 'HEAD', '请求方法无效', 405)
  let file, info
  try {
    const name = path === '/' ? 'index.html' : decodeURIComponent(path)
    // Only the two browser modules, never a general node_modules route.
    if (name === '/engine/three.module.min.js' || name === '/engine/three.core.min.js') {
      file = fileURLToPath(new URL('./node_modules/three/build/' + name.slice(8), import.meta.url))
      info = await stat(file)
    } else {
      let requested = join(PUBLIC, name)
      if (/^\/voice\/[a-z]+$/.test(name)) {
        requested += existsSync(requested + '.mp3') ? '.mp3' : '.wav'
      }
      file = await realpath(requested)
      if (file.startsWith(PUBLIC) && MIME[extname(file)]) info = await stat(file)
    }
  } catch {}
  need(info?.isFile(), '找不到文件', 404)
  const tag = '"' + info.size + '-' + info.mtimeMs + '"'
  res.setHeader('ETag', tag)
  res.setHeader('Cache-Control', 'no-cache')
  if (req.headers['if-none-match'] === tag) {
    res.writeHead(304)
    return res.end()
  }
  res.writeHead(200, { 'Content-Type': MIME[extname(file)], 'Content-Length': info.size })
  if (req.method === 'HEAD') return res.end()
  await pipeline(createReadStream(file), res)
}

function storageDirectory(path) {
  function validate(dir) {
    if ((dir + sep).startsWith(PUBLIC)) throw new Error('请将存档目录设置在 public 之外')
    return dir
  }
  const requested = validate(resolve(path))
  mkdirSync(requested, { recursive: true, mode: 0o700 })
  return validate(realpathSync(requested))
}

export function makeServer({ directory = process.env.DATA_DIR || DATA, clock = Date.now, botDelay = 800, tickMs = 100 } = {}) {
  const dir = storageDirectory(directory)
  const rooms = makeRooms(dir, clock, botDelay)
  const rate = rateLimiter(clock)
  const server = createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'same-origin')
    try {
      const { pathname } = new URL(req.url, 'http://localhost')
      if (pathname === '/healthz') return json(res, 200, { ok: true })
      if (pathname === '/local-invite') {
        res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
        return json(res, 200, { origin: localInvite(req, server.address()) })
      }
      if (pathname === '/api') {
        need(req.method === 'POST', '请使用 POST', 405)
        const body = await readBody(req)
        rate(req.socket.remoteAddress, body.op === 'create' || body.op === 'join')
        return json(res, 200, rooms.request(body))
      }
      await serve(req, res, pathname)
    } catch (e) {
      if (res.headersSent || res.destroyed) return
      if (!(e instanceof ApiError)) console.error('请求失败', e.message)
      json(res, e.status || 500, { error: e.status ? e.message : '服务器暂时无法处理，请稍后再试' })
    }
  })
  const timer = setInterval(rooms.tick, tickMs)
  timer.unref()
  server.on('close', () => clearInterval(timer))
  return server
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4173)
  const host = process.env.HOST || '0.0.0.0'
  const server = makeServer()
  server.listen(port, host, () => console.log('小岛人生已启动  http://' + (host === '0.0.0.0' ? 'localhost' : host) + ':' + server.address().port))
}
