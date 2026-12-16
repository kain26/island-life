import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { makeServer, localInvite } from '../server.mjs'
import { journeyMs } from '../public/journey.mjs'
import { botAction } from '../game.mjs'

const profile = { name: '海棠', avatar: 1, job: 2, dream: 0 }
const create = { op: 'create', ...profile }
const joinAs = (who, options = {}) => ({ op: 'join', code: who.room.code, ...profile, ...options })
const as = (who, op, rest) => ({ op, code: who.room.code, token: who.token, ...rest })

async function setup(t, { tickMs = 5 } = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'island-server-test-'))
  let now = Date.now()
  let server, base
  async function stop() {
    if (server?.listening) await new Promise(resolve => server.close(resolve))
  }
  async function restart() {
    await stop()
    server = makeServer({ directory, clock: () => now, tickMs })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    base = 'http://127.0.0.1:' + server.address().port
  }
  t.after(async () => {
    await stop()
    rmSync(directory, { recursive: true, force: true })
  })
  await restart()
  const get = (path, options) => fetch(base + path, options)
  const post = body => get('/api', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  })
  async function api(body, status = 200) {
    const res = await post(body)
    const json = await res.json()
    assert.equal(res.status, status, body.op + ' ' + (json.error || ''))
    if (status !== 200) assert.ok(json.error)
    return json
  }
  async function tick(ms) {
    now += ms
    await delay(20)
  }
  return { api, get, post, directory, restart, tick, advance: ms => { now += ms } }
}

test('静态文件与存档隔离，拒绝超长或无效请求', async t => {
  const { api, get, directory } = await setup(t)
  assert.deepEqual(await (await get('/healthz')).json(), { ok: true })
  const page = await get('/?room=123456', { method: 'HEAD' })
  assert.equal(page.status, 200)
  assert.match(page.headers.get('content-type'), /text\/html/)
  assert.equal(await page.text(), '')
  const publicRoot = fileURLToPath(new URL('../public/', import.meta.url))
  const link = join(directory, 'static')
  symlinkSync(publicRoot, link, 'junction')
  assert.throws(() => makeServer({ directory: link }), /public/)
  assert.throws(() => makeServer({ directory: publicRoot }), /public/)
  const rules = await get('/rules.mjs')
  assert.equal(rules.status, 200)
  assert.match(rules.headers.get('content-type'), /javascript/)
  await rules.text()
  assert.equal((await get('/rules.mjs', { headers: { 'If-None-Match': rules.headers.get('etag') } })).status, 304)
  for (const name of ['three.module.min.js','three.core.min.js']) {
    const lib=await get('/engine/'+name,{method:'HEAD'})
    assert.equal(lib.status,200)
    assert.match(lib.headers.get('content-type'),/javascript/)
  }
  assert.equal((await get('/engine/package.json')).status,404)
  const a = await api(create)
  for (const path of ['/server.mjs', '/.data/' + a.room.code + '.json', '/..%2fserver.mjs', '/%zz']) {
    assert.equal((await get(path)).status, 404)
  }
  assert.equal((await get('/api')).status, 405)
  assert.equal((await get('/api', { method: 'POST', body: 'text' })).status, 415)
  await api({ ...create, name: '太'.repeat(10_000) }, 413)
  await api({ ...create, name: '<b>名字</b>' }, 400)
  await api({ ...create, job: '1' }, 400)
  await api({ ...create, avatar: -1 }, 400)
  await api({ ...create, dream: 4 }, 400)
  await api({ ...joinAs(a), code: 'abc' }, 400)
  await api({ ...joinAs(a), code: '000000' }, 404)
})

test('系统休眠后，首个请求不能抢在定时清理之前续期过期房间', async t => {
  const { api, advance, directory, restart } = await setup(t, { tickMs: 60_000 })
  const a = await api(create)
  const b = await api(create)
  await api(create)
  advance(86_400_000)
  await api(as(a, 'state'), 404)
  await api(joinAs(b), 404)
  assert.equal(readdirSync(directory).length, 1)
  await restart()
  assert.deepEqual(readdirSync(directory), [])
})

test('局域网邀请仅向本机直连游戏页面提供一个内网地址', async t => {
  const { get } = await setup(t)
  const res = await get('/local-invite')
  assert.deepEqual(await res.json(), { origin: null })
  assert.equal(res.headers.get('cross-origin-resource-policy'), 'same-origin')
  assert.equal(res.headers.get('cache-control'), 'no-store')
  assert.equal(res.headers.get('access-control-allow-origin'), null)

  const listening = { address: '0.0.0.0', port: 4285 }
  const socket = { localAddress: '127.0.0.1', remoteAddress: '127.0.0.1' }
  const headers = { host: 'localhost:4285', referer: 'http://localhost:4285/?room=123456', 'sec-fetch-site': 'same-origin', 'sec-fetch-dest': 'empty' }
  const req = { method: 'GET', url: '/local-invite', socket, headers }
  const record = address => ({ address, internal: false })
  const fake = {
    utun0: [record('10.8.0.5')], docker0: [record('172.17.0.1')], en2: [record('172.32.0.1')],
    eth0: [record('203.0.113.1'), record('169.254.0.1'), { address: '10.0.0.8', internal: true }]
  }
  assert.equal(localInvite(req, listening, () => fake), null)
  fake.wlan0 = [record('172.16.4.2')]
  assert.equal(localInvite(req, listening, () => fake), 'http://172.16.4.2:4285')
  fake.en1 = [record('10.7.0.1')]
  assert.equal(localInvite(req, listening, () => fake), 'http://10.7.0.1:4285')
  fake.en0 = [record('fe80::1234'), record('192.168.7.3')]
  for (const host of ['localhost:4285', '127.0.0.1:4285', '[::1]:4285']) {
    const origin = 'http://' + host
    assert.equal(localInvite({ ...req, headers: { ...headers, host, origin, referer: origin + '/' } }, listening, () => fake),
      'http://192.168.7.3:4285')
  }
  let lookedUp = false
  const lookup = () => { lookedUp = true; return fake }
  for (const override of [
    { host: 'example.invalid:4285' }, { host: 'localhost:80' }, { origin: 'null' },
    { referer: undefined }, { referer: 'https://example.invalid/' }, { 'sec-fetch-site': 'cross-site' },
    { 'sec-fetch-site': undefined }, { 'sec-fetch-dest': 'iframe' }, { forwarded: 'for=127.0.0.1' },
    { 'x-forwarded-host': 'localhost:4285' }, { 'x-real-ip': '127.0.0.1' }, { via: 'proxy' }
  ]) assert.equal(localInvite({ ...req, headers: { ...headers, ...override } }, listening, lookup), null)
  for (const override of [
    { method: 'POST' }, { url: 'http://localhost:4285/local-invite' },
    { socket: { ...socket, remoteAddress: '192.168.7.5' } }, { socket: { ...socket, localAddress: '192.168.7.3' } }
  ]) assert.equal(localInvite({ ...req, ...override }, listening, lookup), null)
  assert.equal(localInvite(req, { ...listening, address: '127.0.0.1' }, lookup), null)
  assert.equal(lookedUp, false)
})

test('好友房权限、同名、移除、移交房主、房间人数限制及清理', async t => {
  const { api, directory } = await setup(t)
  const a = await api(create)
  assert.match(a.room.code, /^[0-9]{6}$/)
  assert.equal(a.room.host, a.me)
  await api(as(a, 'start'), 400)
  const b = await api(joinAs(a))
  assert.equal(b.room.seats[1].name, '海棠2')
  assert.notEqual(a.token, b.token)
  assert.ok(!JSON.stringify(b).includes(a.token))
  await api(as(a, 'state', { token: 'x'.repeat(43) }), 401)
  for (const op of ['bot', 'kick', 'start', 'rematch']) await api(as(b, op, { id: a.me }), 403)
  await api(as(a, 'kick', { id: a.me }), 400)
  const changed = await api(as(b, 'update', { ...profile, name: '阿贝', job: 1 }))
  assert.equal(changed.room.seats[1].job, 1)
  const c = await api(joinAs(a))
  const full = await api(as(a, 'bot'))
  assert.equal(full.room.seats.length, 4)
  assert.equal(full.room.seats[3].bot, true)
  await api(joinAs(a), 409)
  await api(as(a, 'bot'), 409)
  await api(as(a, 'kick', { id: c.me }))
  await api(as(c, 'state'), 401)
  await api(as(a, 'leave'))
  const next = await api(as(b, 'state'))
  assert.equal(next.room.host, b.me)
  assert.equal(next.room.seats.length, 2)
  assert.deepEqual(await api(as(b, 'leave')), { ok: true })
  await api(as(a, 'state'), 404)
  assert.deepEqual(readdirSync(directory), [])
})

test('只有当前玩家能行动，并发重复点击只成交一次，重启后恢复原盘', async t => {
  const { api, post, restart, directory } = await setup(t)
  const a = await api(create)
  const b = await api(joinAs(a))
  const { room } = await api(as(a, 'start'))
  assert.equal(room.game.phase, 'roll')
  assert.ok(!JSON.stringify(room).match(/"hash"|"token"|lastSeen/))
  await api(joinAs(a), 409)
  await api(as(a, 'kick', { id: b.me }), 409)
  await api(as(a, 'update', profile), 409)
  await api(as(a, 'rematch'), 409)
  const roll = { action: { type: 'roll' }, rev: room.rev }
  await api(as(b, 'act', roll), 403)
  await api(as(a, 'act', { ...roll, action: { type: 'choose', index: 0 } }), 400)
  const races = await Promise.all([post(as(a, 'act', roll)), post(as(a, 'act', roll))])
  assert.deepEqual(races.map(r => r.status).sort(), [200, 409])
  const moved = await api(as(b, 'state'))
  assert.equal(moved.room.rev, room.rev + 1)
  assert.equal(moved.room.game.phase, 'move')
  const disk = readFileSync(join(directory, room.code + '.json'), 'utf8')
  assert.ok(!disk.includes(a.token) && !disk.includes(b.token))
  await restart()
  const restored = await api(as(a, 'state'))
  assert.equal(restored.me, a.me)
  assert.deepEqual(restored.room.game, moved.room.game)
  await api(as(a, 'leave'))
  const continued = await api(as(b, 'state'))
  assert.equal(continued.room.host, b.me)
  assert.ok(continued.room.game.players[0].bot)
  await api(as(a, 'state'), 401)
})

test('断线后有宽限期，电脑临时接管，重连收回控制，房间超时关闭', async t => {
  const { api, tick, advance, directory } = await setup(t)
  const a = await api(create)
  const b = await api(joinAs(a))
  await api(as(a, 'start'))
  await tick(9_000)
  const grace = await api(as(b, 'state'))
  assert.equal(grace.room.seats[0].online, false)
  assert.equal(grace.room.seats[0].autoplay, false)
  assert.equal(grace.room.host, a.me)
  advance(20_000)
  await api(as(b, 'state'))
  await tick(1_500)
  const watched = await api(as(b, 'state'))
  assert.equal(watched.room.host, b.me)
  assert.equal(watched.room.game.phase, 'move')
  assert.equal(watched.room.seats[0].autoplay, true)
  const back = await api(as(a, 'state'))
  assert.equal(back.room.seats[0].autoplay, false)
  assert.equal(back.room.seats[0].online, true)
  await tick(2_000)
  assert.equal((await api(as(a, 'state'))).room.game.phase, 'move')
  await tick(86_400_001)
  await api(as(b, 'state'), 404)
  assert.equal(readdirSync(directory).length, 0)
})

test('单人练习自动加两位电脑，所有人离线时暂停', async t => {
  const { api, tick } = await setup(t)
  let a = await api({ ...create, solo: true })
  assert.equal(a.room.solo, true)
  assert.equal(a.room.seats.filter(s => s.bot).length, 2)
  await api(joinAs(a), 409)
  while (a.room.game.turn === 0) {
    a = await api(as(a, 'act', { rev: a.room.rev, action: botAction(a.room.game) }))
  }
  await tick(801)
  const first = await api(as(a, 'state'))
  assert.equal(first.room.game.phase, 'move')
  await tick(32_000)
  const resumed = await api(as(a, 'state'))
  assert.deepEqual(resumed.room.game, first.room.game)
  await tick(799)
  assert.deepEqual((await api(as(a, 'state'))).room.game, first.room.game)
  await tick(2)
  assert.equal((await api(as(a, 'state'))).room.game.phase, 'event')
})

test('四个独立身份通过 HTTP 完整玩完一局，终局同步后回大厅', async t => {
  const { api, advance } = await setup(t)
  const host = await api(create)
  const people = [host]
  for (let i = 1; i < 4; i++) people.push(await api(joinAs(host, { avatar: i, job: i, dream: i })))
  let { room } = await api(as(host, 'start'))
  for (let n = 0; n < 300 && room.game.phase !== 'end'; n++) {
    advance(100)
    const actor = people.find(p => p.me === room.game.players[room.game.turn].id)
    const next = await api(as(actor, 'act', { rev: room.rev, action: botAction(room.game) }))
    assert.equal(next.room.rev, room.rev + 1)
    room = next.room
  }
  assert.equal(room.game.phase, 'end')
  assert.equal(room.game.round, 12)
  assert.ok(room.game.winners.length > 0)
  for (const who of people) assert.deepEqual((await api(as(who, 'state'))).room, room)
  const leaving = people[2]
  await api(as(leaving, 'leave'))
  const finished = await api(as(host, 'state'))
  assert.equal(finished.room.game.players.length, 4)
  assert.equal(finished.room.seats[2].bot, true)
  await api(as(leaving, 'state'), 401)
  const lobby = await api(as(host, 'rematch'))
  assert.equal(lobby.room.game, null)
  assert.deepEqual(lobby.room.seats.map(s => s.id), people.filter(p => p !== leaving).map(p => p.me))
  const replacement = await api(joinAs(host))
  assert.equal(replacement.room.seats.length, 4)
  assert.notEqual(replacement.me, leaving.me)
  assert.equal((await api(as(host, 'start'))).room.game.round, 1)
})

test('三海域推演可坐六人，先领款再首发，时钟到 60 岁后冻结，重开保留设定',async t=>{
  const {api,advance,restart}=await setup(t)
  const host=await api({...create,mode:'life',duration:105,strict:true,job:11,dream:13})
  const group=[host]
  for(let i=1;i<6;i++)group.push(await api(joinAs(host,{avatar:i,job:i,dream:i})))
  await api(joinAs(host),409)
  let {room:r}=await api(as(host,'start'))
  assert.equal(r.game.players.length,6)
  assert.ok(!('decks' in r.game))
  const who=()=>group[r.game.turn]
  const pick=async(key,amount)=>{
    r=(await api(as(who(),'act',{rev:r.rev,action:{type:'pick',key,amount}}))).room
  }
  for(let i=0;i<6;i++){
    assert.equal(r.game.event.kind,'pay')
    await pick('skip')
  }
  assert.equal(r.game.first,r.game.turn)
  const action={type:'pick',key:'dice1'}
  const request=as(who(),'act',{rev:r.rev,action})
  const roller=who().me
  r=(await api(request)).room
  await api(request,409)
  assert.ok(r.game.path.length>=1)
  assert.equal(r.game.departure.id,roller)
  assert.equal(r.game.departure.pos,0)
  assert.equal(r.game.motionMs,journeyMs(r.game.path.length))
  advance(r.game.motionMs-1)
  const locked=await api(as(who(),'act',{rev:r.rev,action}),409)
  assert.match(locked.error,/移动结束/)
  await restart()
  const restored=await api(as(host,'state'))
  assert.deepEqual(restored.room.game.path,r.game.path)
  advance(105*60000)
  r=(await api(as(host,'state'))).room
  assert.equal(r.game.age,60)
  assert.equal(r.game.phase,'end')
  await api(as(host,'act',{rev:r.rev,action}),409)
  const lobby=await api(as(host,'rematch'))
  assert.deepEqual(lobby.room.settings,{duration:105,strict:true})
})

test('小马可以由玩家选择，也能在练习局同行，头像数不限制座位数',async t=>{
  const {api}=await setup(t)
  const start=avatar=>api({...create,mode:'life',duration:90,strict:false,solo:true,avatar})
  for(const avatar of [6,0]){
    const {room}=await start(avatar)
    const ids=room.game.players.map(p=>p.avatar)
    assert.equal(ids[0],avatar)
    assert.ok(ids.includes(6))
    assert.equal(new Set(ids).size,3)
    assert.ok(room.game.players.every(p=>p.pos===0&&p.layer==='plain'))
  }
})

test('落格语音优先提供同名 MP3，否则使用已有 WAV', async t => {
  const {get} = await setup(t)
  const clip = await get('/voice/chance')
  const mp3 = await get('/voice/chance.mp3')
  const preferred = mp3.ok ? mp3 : await get('/voice/chance.wav')
  assert.equal(clip.status, 200)
  assert.equal(clip.headers.get('content-type'), mp3.ok ? 'audio/mpeg' : 'audio/wav')
  assert.deepEqual(await clip.arrayBuffer(), await preferred.arrayBuffer())
})

test('聊天不使游戏版本失效，语音信令只返回给目标玩家',async t=>{
  const {api}=await setup(t)
  const a=await api({...create,mode:'life'}),b=await api(joinAs(a,{name:'乙'})),c=await api(joinAs(a,{name:'丙'}))
  const said=await api(as(b,'chat',{text:'我出 500'}))
  assert.equal(said.messages[0].name,'乙')
  assert.equal((await api(as(a,'state'))).room.rev,c.room.rev)
  await api(as(b,'chat',{text:'刷屏'}),400)
  await api(as(a,'voice',{session:'first-session'}))
  await api(as(b,'voice',{session:'second-session'}))
  await api(as(a,'signal',{session:'first-session',target:'second-session',to:b.me,type:'offer',sdp:'example'}))
  assert.deepEqual((await api(as(c,'state'))).social.signals,{})
  assert.equal((await api(as(b,'state',{session:'second-session'}))).social.signals[a.me].sdp,'example')
  await api({...as(c,'voice'),token:'x'.repeat(43)},401)
  await api(as(b,'voice',{session:'second-session',quit:true}))
  assert.equal((await api(as(a,'state'))).social.peers.length,1)
})
