import { createServer } from 'node:http'
import { createHash, randomBytes, randomInt } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { realpath, stat } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { networkInterfaces } from 'node:os'
import { isIPv4 } from 'node:net'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createLife, actLife, lifeBot, lifeView, clockLife, elapsedAt, offerReply } from './life.mjs'
import { JOBS, DREAMS, ageAt } from './public/life-rules.mjs'
import { journeyMs } from './public/journey.mjs'
import { createGame, act, botAction } from './game.mjs'

const PUBLIC = realpathSync(fileURLToPath(new URL('./public/', import.meta.url))) + sep
const DATA = fileURLToPath(new URL('./.data/', import.meta.url))
const MIME = {
  '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.json': 'application/json'
}
const OFFLINE = 8_000
const TAKEOVER = 30_000
const TTL = 86_400_000
const MAX_ROOMS = 256
const codeOK = value => typeof value === 'string' && /^[0-9]{6}$/.test(value)
const digest = token => createHash('sha256').update(token).digest('hex')

class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
function need(ok, message, status = 400) {
  if (!ok) throw new ApiError(status, message)
}

// Only these fields can enter the game and the public player list.
function player({ id, name, avatar, job, dream, bot }) {
  return { id, name, avatar, job, dream, bot }
}
function view({ code, host, solo, rev, seats, game, settings }, id, token, now) {
  const visible = seats.map(seat => ({ ...player(seat), online: seat.online, autoplay: seat.autoplay }))
  return { token, me: id, room: { code, host, solo, rev, seats: visible, settings, game: game?.version===2 ? lifeView(game,now) : game } }
}
function profile(input, seats, life) {
  const name = typeof input.name === 'string' ? input.name.trim().normalize('NFC') : ''
  need(name && Array.from(name).length <= 12 && !/[<>&"'\p{Cc}\p{Bidi_Control}]/u.test(name),
    '请输入 1 至 12 个字的昵称，避开特殊符号')
  const { avatar, job, dream } = input
  need([avatar, job, dream].every((x,i) => Number.isInteger(x) && x >= 0 && x < (life?[7,JOBS.length,DREAMS.length][i]:4)), '请选择头像、职业和梦想')
  let label = name
  for (let n = 2; seats.some(s => s.name === label); n++) {
    label = Array.from(name).slice(0, 12 - String(n).length).join('') + n
  }
  return { name: label, avatar, job, dream }
}
function addSeat(room, input, token, now) {
  need(!room.game, '本局已开始，请等待下一局', 409)
  const count=room.settings?6:4
  need(room.seats.length < count, '房间已满，最多 '+count+' 人', 409)
  if (!token) {
    const pool=room.settings?[6,0,1,2,3,4,5]:[0,1,2,3]
    const avatar = pool.find(i => !room.seats.some(s => s.avatar === i))
    input = { name: ['小满', '阿橙', '海星', '小贝','小葵','浪花','小栗'][avatar], job: randomInt(room.settings?JOBS.length:4), dream: randomInt(room.settings?DREAMS.length:4), avatar }
  }
  const seat = {
    ...profile(input, room.seats,room.settings), id: randomBytes(10).toString('hex'), bot: !token,
    hash: token ? digest(token) : null, lastSeen: now, online: true, autoplay: false
  }
  room.seats.push(seat)
  return seat
}
function start(room, now) {
  need(!room.game, '游戏已经开始', 409)
  need(room.seats.length >= 2, '至少需要 2 位玩家，可添加电脑玩家')
  room.game = room.settings?createLife(room.seats.map(player),room.settings,now):createGame(room.seats.map(player))
  room.lastMove = now
}
function playing(room) {
  return room.game && room.game.phase !== 'end'
}
function current(room) {
  return room.game.players[room.game.turn]
}
function leave(room, seat) {
  const humans = room.seats.filter(s => !s.bot && s !== seat)
  if (!humans.length) return false
  if (room.host === seat.id) room.host = (humans.find(s => s.online) || humans[0]).id
  if (room.game) {
    // Retain the same player id, financial history and turn order for the rest of this game.
    Object.assign(seat, { hash: null, bot: true, online: true, autoplay: false, retired: true })
    room.game.players.find(p => p.id === seat.id).bot = true
  } else {
    room.seats = room.seats.filter(s => s !== seat)
  }
  return true
}

function playLife(g,action,now){
  const previous=g.rollId
  actLife(g,action)
  if(g.rollId!==previous)g.motionUntil=now+journeyMs(g.path.length)
}

function makeRooms(dir, clock, botDelay) {
  const rooms = new Map()
  const file = code => join(dir, code + '.json')
  function remove(code) {
    rmSync(file(code), { force: true })
    rooms.delete(code)
  }
  function findRoom(code, now) {
    need(codeOK(code), '请输入 6 位房间号')
    const room = rooms.get(code)
    // The first request after system sleep can arrive before the next cleanup tick.
    if (room && now - room.touched >= TTL) remove(code)
    need(rooms.has(code), '房间不存在或已过期', 404)
    return room
  }
  function save(room) {
    const target = file(room.code)
    room.saved = clock()
    writeFileSync(target + '.tmp', JSON.stringify(room), { mode: 0o600 })
    renameSync(target + '.tmp', target)
    rooms.set(room.code, room)
  }
  function commit(room) {
    room.rev++
    save(room)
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
      if(r.game?.version===2&&playing(r)){
        r.game.elapsed=elapsedAt(r.game,r.saved)
        r.game.anchor=null
      }
      r.lastMove = clock()
      rooms.set(r.code, r)
    } catch {
      console.warn('无法恢复存档，已保留原文件', name)
    }
  }
  function enter(input, now) {
    const fresh = input.op === 'create'
    let r
    if (fresh) {
      need(rooms.size < MAX_ROOMS, '岛上人太多，请稍后再开房', 503)
      let code
      do { code = String(randomInt(100000, 1000000)) } while (rooms.has(code) || existsSync(file(code)))
      r = { format: 1, code, rev: 0, seats: [], solo: input.solo === true, game: null }
      if(input.mode==='life'){
        const duration=input.duration??90
        need([90,105,120].includes(duration),'请选择有效时长')
        r.settings={duration,strict:input.strict===true,...(input.flatFee===true?{flatFee:true}:{})}
      }
    } else {
      const room = findRoom(input.code, now)
      need(!room.solo, '这是单人练习房间', 409)
      r = structuredClone(room)
    }
    const token = randomBytes(32).toString('base64url')
    const me = addSeat(r, input, token, now)
    if (fresh) {
      r.host = me.id
      if (r.solo) {
        addSeat(r, null, null, now)
        addSeat(r, null, null, now)
        start(r, now)
      }
    }
    r.touched = now
    commit(r)
    return view(r, me.id, token, now)
  }

  // Each request applies in a single synchronous transaction on a private copy.
  function request(input) {
    const { op, code, token } = input
    const now = clock()
    if (op === 'create' || op === 'join') return enter(input, now)
    const room = findRoom(code, now)
    need(typeof token === 'string' && token.length === 43, '请重新加入房间', 401)
    const hash = digest(token)
    const who = room.seats.findIndex(s => !s.bot && s.hash === hash)
    need(who >= 0, '你已离开房间，请重新加入', 401)
    if(room.game?.version===2&&playing(room)&&ageAt(elapsedAt(room.game,now),room.game.duration)!==room.game.age){
      const updated=structuredClone(room)
      clockLife(updated.game,now)
      commit(updated)
      return request(input)
    }
    if (op === 'state' && room.seats[who].online && now - room.saved < 300_000) {
      room.touched = room.seats[who].lastSeen = now
      return view(room, room.seats[who].id, token,now)
    }

    const r = structuredClone(room)
    const me = r.seats[who]
    const returning = !me.online || me.autoplay
    // Resume a paused table with a full step delay so the first returning
    // player gets a chance to see the board before a bot advances it.
    if (returning && playing(r) && !r.seats.some(s => !s.bot && s.online)) r.lastMove = now
    r.touched = me.lastSeen = now
    if(r.game?.version===2&&playing(r)&&r.game.anchor===null)clockLife(r.game,now,true)
    me.online = true
    me.autoplay = false
    if (['bot', 'kick', 'start', 'rematch'].includes(op)) need(r.host === me.id, '仅房主可操作', 403)
    switch (op) {
      case 'state':
        if (returning) r.rev++
        save(r)
        return view(r, me.id, token, now)
      case 'update':
        need(!r.game, '游戏开始后无法更改资料', 409)
        Object.assign(me, profile(input, r.seats.filter(s => s !== me),r.settings))
        break
      case 'bot':
        addSeat(r, null, null, now)
        break
      case 'kick': {
        need(!r.game, '游戏开始后无法移除玩家', 409)
        need(input.id !== me.id, '房主不能移除自己')
        const target = r.seats.find(s => s.id === input.id)
        need(target, '该玩家已经离开', 409)
        r.seats = r.seats.filter(s => s !== target)
        break
      }
      case 'start':
        start(r, now)
        break
      case 'rematch':
        need(r.game?.phase === 'end', '请先完成本局游戏', 409)
        r.game = null
        r.seats = r.seats.filter(s => !s.retired)
        for (const s of r.seats) s.autoplay = false
        break
      case 'act':
        need(playing(r), '当前没有进行中的游戏', 409)
        need(input.rev === r.rev, '棋局已经更新，请重新操作', 409)
        need(now >= (r.game.motionUntil||0), '请等待本次移动结束', 409)
        const reply=r.game.version===2&&input.action?.type==='reply'
        need(reply||current(r).id === me.id, '还没轮到你', 403)
        need(input.action && typeof input.action.type === 'string', '操作无效')
        try {
          if(reply)offerReply(r.game,me.id,input.action)
          else if(r.game.version===2)playLife(r.game,input.action,now)
          else act(r.game, input.action)
        } catch (err) {
          throw new ApiError(400, err.message || '操作无效')
        }
        r.lastMove = now
        break
      case 'leave':
        if (leave(r, me)) commit(r)
        else remove(r.code)
        return { ok: true }
      default: throw new ApiError(400, '未知操作')
    }
    commit(r)
    return view(r, me.id, token, now)
  }

  function tick() {
    const now = clock()
    for (const room of rooms.values()) {
      try {
        if (now - room.touched >= TTL) {
          remove(room.code)
          continue
        }
        let r = room
        const mutable = () => {
          if (r === room) r = structuredClone(room)
          return r
        }
        for (const [i, seat] of room.seats.entries()) {
          if (seat.bot) continue
          const age = now - seat.lastSeen
          const online = seat.online && age < OFFLINE
          const autoplay = Boolean(playing(room) && age >= TAKEOVER)
          if (online !== seat.online || autoplay !== seat.autoplay) {
            Object.assign(mutable().seats[i], { online, autoplay })
          }
        }
        const onlinePlayer = r.seats.find(s => !s.bot && s.online)
        if(r.game?.version===2&&playing(r)){
          const g=r.game
          if(Boolean(onlinePlayer)!==(g.anchor!==null)||ageAt(elapsedAt(g,now),g.duration)!==g.age)
            clockLife(mutable().game,now,!!onlinePlayer)
        }
        if (onlinePlayer) {
          const host = r.seats.find(s => s.id === r.host)
          if (!host.online && now - host.lastSeen >= TAKEOVER) mutable().host = onlinePlayer.id
          if (playing(r) && now - Math.max(r.lastMove, r.game.motionUntil||0) >= botDelay) {
            const seat = r.seats.find(s => s.id === current(r).id)
            if (seat.bot || seat.autoplay) {
              const g = mutable().game
              if(g.version===2)playLife(g,lifeBot(g),now)
              else act(g, botAction(g))
              r.lastMove = now
            }
          }
        }
        if (r !== room) commit(r)
      } catch (err) {
        console.error('房间更新失败', room.code, err.message)
      }
    }
  }
  return { request, tick }
}

function rateLimiter(clock) {
  const buckets = new Map()
  return (ip, entering) => {
    const now = clock()
    if (buckets.size > 2048) {
      for (const [key, b] of buckets) if (now - b.time > 60_000) buckets.delete(key)
    }
    const b = buckets.get(ip) || { time: now, all: 120, enter: 24 }
    const seconds = Math.max(0, now - b.time) / 1000
    b.time = now
    b.all = Math.min(120, b.all + seconds * 30)
    b.enter = Math.min(24, b.enter + seconds)
    buckets.set(ip, b)
    need(b.all >= 1 && (!entering || b.enter >= 1), '操作太频繁，稍后再试', 429)
    b.all--
    if (entering) b.enter--
  }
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
