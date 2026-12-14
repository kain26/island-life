import * as V from './views.mjs'
import { icon } from './art.mjs'
import { sfx, setSound } from './sound.mjs'

const $ = sel=>document.querySelector(sel)
const app=$('#app'), dialog=$('#overlay'), note=$('#toasts')
const key='island.last', profileKey='island.person', activeKey='island.tab'
const read=(store,key)=>{try{return JSON.parse(window[store].getItem(key))}catch{return null}}
function save(store,key,value) {
  try {
    if(value==null) window[store].removeItem(key)
    else window[store].setItem(key,JSON.stringify(value))
  } catch { /* Storage is optional during a live game. */ }
}
let state, credentials, busy=false, polling=false, muted=true, stale=false
let draft, mode, pendingId, pendingTimer, lastModal, lanOrigin
function toast(message,ms=2600) {
  clearTimeout(pendingTimer)
  note.textContent=message
  if(dialog.open) dialog.append(note)
  else document.body.append(note)
  note.classList.add('visible')
  pendingTimer=setTimeout(()=>note.classList.remove('visible'),ms)
}
function close() {
  if(dialog.contains(note)) document.body.append(note)
  note.classList.remove('visible')
  dialog.close()
  lastModal=null
}
function openModal(kind,content) {
  lastModal=kind
  if(dialog.contains(note)) document.body.append(note)
  dialog.className=kind
  dialog.innerHTML=content
  if(!dialog.open) dialog.showModal()
  dialog.scrollTop=0
}
dialog.addEventListener('cancel',ev=>{ev.preventDefault();close()})
dialog.addEventListener('click',e=>{
  if(e.target!==dialog)return
  const rect=dialog.getBoundingClientRect()
  if(e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom)close()
})

const local = ['localhost','127.0.0.1','[::1]'].includes(location.hostname)
if(local) fetch('/local-invite').then(r=>r.json()).then(d=>lanOrigin=d.origin).catch(()=>{})
async function copyInvite() {
  const url= new URL('/',lanOrigin||location.origin)
  url.searchParams.set('room',state.room.code)
  if(local&&!lanOrigin) {
    openModal('copy',V.copyView(url.href))
    toast('本机地址仅限当前设备，请用局域网地址邀请好友。')
    return
  }
  try {
    await navigator.clipboard.writeText(url.href)
    toast(lanOrigin?'已复制邀请链接，发给同一局域网的好友吧':'已复制邀请链接')
  } catch {
    openModal('copy',V.copyView(url.href))
    $('#invite-url').select()
  }
}
function render() {
  document.body.classList.toggle('playing',!!state?.room.game)
  app.innerHTML=!state?V.home(!muted,read('localStorage',key)):state.room.game?V.play(state,!muted):V.lobby(state,!muted)
}
function offline(on) {
  $('#offline').hidden=!on
  stale=on
}
function clearState() {
  const latest=read('localStorage',key)
  if(latest?.token===credentials?.token)save('localStorage',key,null)
  credentials=state=null
  save('sessionStorage',activeKey,null)
  history.replaceState(null,'','/')
  offline(false)
  close()
  render()
}
function sync(next,op) {
  offline(false)
  const prev=state?.room
  if(prev&&next.room.code===prev.code&&next.me===state.me&&next.room.rev<=prev.rev)return
  const old=prev?.game, g=next.room.game
  state=next
  const {room:r,me,token}=next
  credentials={code:r.code,token}
  if(!prev) {
    save('localStorage',key,credentials)
    save('sessionStorage',activeKey,credentials)
    history.replaceState(null,'','/')
  }
  const self=r.seats.find(s=>s.id===me)
  if(!prev||op==='update') {
    const {name,avatar,job,dream}=self
    save('localStorage',profileKey,{name,avatar,job,dream})
  }
  if(!prev || !!g!==!!old || ['update','kick','act'].includes(op))close()
  render()
  if(!g)return
  const mine=g.players[g.turn].id===me
  if(g.phase==='end'&&(old?.phase!=='end'||lastModal==='result')) {
    openModal('result',V.endView(next))
    if(old?.phase!=='end')sfx('end')
  } else if(g.phase==='event'&&mine&&old?.phase!=='event') {
    openModal('event',V.eventView(g))
    sfx('step')
  } else if(g.phase==='move'&&old?.phase!=='move')sfx('roll')
  else if(g.phase==='roll'&&mine&&old?.turn!==g.turn)sfx('turn')
  if(old&&op==='act'&&old.phase==='event'&&g.phase!=='end') {
    const p=g.players[old.turn],before=old.players[old.turn]
    const dream=p.dreamDone&&!before.dreamDone
    toast((dream?'梦想达成 +15 分！ ':'本月结算　')+'现金 '+V.num(p.cash)+'　精力 '+p.energy+'/10')
    sfx(dream?'dream':'coin')
  }
}
async function api(body) {
  const response=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(body),signal:AbortSignal.timeout(8000)})
  const result=await response.json()
  if(!response.ok)throw Object.assign(new Error(result.error),{status:response.status})
  return result
}
function error(err,op) {
  if(credentials&&[401,404].includes(err.status))clearState()
  if(!err.status&&credentials)offline(true)
  else if(op!=='state'||[401,404].includes(err.status))toast(err.status?err.message:'连接失败，请检查网络后重试。')
}
async function send(op,more={}) {
  if(busy)return
  busy=true
  document.body.setAttribute('aria-busy','true')
  try {
    const next=await api({op,...credentials,...more})
    if(op==='leave')clearState()
    else sync(next,op)
  } catch(err) {error(err,op)}
  finally {
    busy=false
    document.body.removeAttribute('aria-busy')
  }
}
async function poll() {
  if(!credentials||busy||polling)return
  const token=credentials.token
  polling=true
  try {
    const next=await api({op:'state',...credentials})
    if(!busy&&token===credentials?.token)sync(next,'state')
  } catch(err) {if(!busy&&token===credentials?.token)error(err,'state')}
  finally {polling=false}
}
// Poll at a slower rate when the page is in the background. Only changed
// revisions cause a redraw, so edits, dialogs and keyboard focus survive.
async function watch(){
  await poll()
  setTimeout(watch,stale?1800:document.hidden?2800:state?.room.game?650:1050)
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()})
window.addEventListener('online',poll)
function setup(type,code='') {
  mode=type
  const person=type==='update'?state.room.seats.find(s=>s.id===state.me):read('localStorage',profileKey)
  draft=person?{name:person.name,avatar:person.avatar,job:person.job,dream:person.dream}:
    {name:'岛民'+Math.floor(100+Math.random()*900),avatar:type==='join'?1:0,job:0,dream:0}
  openModal('setup',V.profileView(type,draft,code))
  if(type==='join'&&!code)$('#player-form [name=code]').focus()
}
function pick(button) {
  const form=$('#player-form'),oldTop=dialog.scrollTop
  draft.name=form.elements.name.value
  const {group,i}=button.dataset
  draft[group]=Number(i)
  openModal('setup',V.profileView(mode,draft,form.elements.code?.value))
  dialog.scrollTop=oldTop
  dialog.querySelector('[data-group="'+group+'"][data-i="'+i+'"]').focus({preventScroll:true})
}
dialog.addEventListener('submit',e=>{
  e.preventDefault()
  if(busy||e.target.id!=='player-form')return
  const data=new FormData(e.target)
  draft.name=data.get('name').trim()
  if(!draft.name)return toast('先给自己起个昵称')
  if(mode==='join')send('join',{...draft,code:data.get('code')})
  else if(mode==='update')send('update',draft)
  else send('create',{...draft,solo:mode==='solo'})
})
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-do]')
  if(!b||b.disabled||busy)return
  const {do:action,i,id,extra}=b.dataset
  const r=state?.room,g=r?.game
  const act=data=>send('act',{rev:r.rev,action:data})
  if(action!=='sound'&&action!=='roll')sfx('click')
  switch(action) {
    case 'create':case 'join':case 'solo':case 'update':return setup(action)
    case 'sound':{
      muted=!muted
      setSound(!muted)
      b.innerHTML=icon(muted?'mute':'sound',22)
      b.title=muted?'开启声音':'关闭声音'
      b.setAttribute('aria-label',b.title)
      return
    }
    case 'resume': credentials=read('localStorage',key);return poll()
    case 'pick':return pick(b)
    case 'close':return close()
    case 'copy':return copyInvite()
    case 'help':return openModal('help',V.helpView())
    case 'bot':case 'start':case 'rematch':return send(action)
    case 'kick':
      pendingId=id
      return openModal('confirm-dialog',V.confirmView('移除玩家','要请 '+r.seats.find(s=>s.id===id).name+' 离开房间吗？','remove','移除'))
    case 'remove':return send('kick',{id:pendingId})
    case 'leave':return openModal('confirm-dialog',V.confirmView('离开房间',r.seats.filter(s=>!s.bot).length===1?
      '你是最后一位真人玩家。离开会解散房间，无法继续本局。':
      g&&g.phase!=='end'?'离开后，电脑将接手你的角色，本局无法再加入。':'确定离开这个房间吗？','quit','离开'))
    case 'quit':return send('leave')
    case 'roll':case 'repay':return act({type:action})
    case 'move':return act({type:'move',extra:extra==='true'})
    case 'choose':return act({type:'choose',index:Number(i)})
    case 'event':return openModal('event',V.eventView(g))
    case 'tile':return openModal('tile',V.tileView(g,Number(i)))
    case 'logs':return openModal('logs',V.logsView(g))
    case 'ledger':return openModal('ledger',V.ledgerView(g.players[Number(i)]))
    case 'end':return openModal('result',V.endView(state))
  }
})

const invitation=new URL(location.href).searchParams.get('room')
const current=read('sessionStorage',activeKey)
render()
if(invitation&&/^[0-9]{6}$/.test(invitation)) {
  history.replaceState(null,'','/')
  setup('join',invitation)
} else if(current)credentials=current
watch()
