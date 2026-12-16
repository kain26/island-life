import {mountHarbor} from './harbor.mjs'
import {social,resetSocial,mountSocial,voiceSession} from './social.mjs'
import {announce,destination,silence,toggleVoice,spoken} from './guide.mjs'
import {mountMap,moveMap} from './voyage.mjs'
import * as L from './life-view.mjs'
import { JOBS, DREAMS } from './life-rules.mjs'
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
let companion, draft, mode, pendingId, pendingTimer, lastModal, lanOrigin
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
  mountSocial()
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
let stopHarbor
function render() {
  stopHarbor?.()
  document.body.classList.toggle('playing',!!state?.room.game)
  const views=state?.room.settings?L:V
  app.innerHTML=!state?V.home(!muted,read('localStorage',key),companion):state.room.game?views.play(state,!muted):views.lobby(state,!muted)
  stopHarbor=state?null:mountHarbor($('.harbor'))
  mountSocial()
  mountMap(state)
  updateClock()
}
function offline(on) {
  $('#offline').hidden=!on
  stale=on
}
function clearState() {
  resetSocial()
  silence()
  const latest=read('localStorage',key)
  if(latest?.token===credentials?.token)save('localStorage',key,null)
  inFlight=null
  credentials=state=null
  save('sessionStorage',activeKey,null)
  history.replaceState(null,'','/')
  offline(false)
  close()
  render()
}
let refreshed=performance.now(), inFlight
function updateClock(){
  const g=state?.room.game,t=$('#countdown')
  if(!t||!g)return
  const remain=Math.max(0,Math.ceil((g.duration*60000-g.elapsed-(g.phase==='end'?0:performance.now()-refreshed))/1000))
  t.textContent=g.phase==='end'?'已结束':Math.floor(remain/60)+'分'+String(remain%60).padStart(2,'0')+'秒'
}
setInterval(updateClock,500)
function updateLife(g,old,mine,op){
  if(g.phase==='end'){
    if(old?.phase!=='end'||lastModal==='result')openModal('result',L.result(state))
    if(old?.phase!=='end')sfx('end')
    return
  }
  if(old&&g.age!==old.age){
    sfx('years')
    toast('五年过去了，现在是 '+g.age+' 岁。')
  }
  const motion=old&&g.rollId!==old.rollId
  const mineBefore=old?.players[old.turn]?.id===state.me
  if((!mine||g.phase!=='event'||g.event.kind==='reveal')&&lastModal==='event')close()
  if(mine&&g.event.kind==='reveal'&&old?.event?.kind!=='reveal'){
    const panel=$('.draw-panel')
    if(panel&&panel.getBoundingClientRect().bottom>innerHeight)panel.scrollIntoView({block:'nearest'})
  }
  if(mine&&!mineBefore)sfx('turn')
  if(old&&mineBefore&&op==='act'&&old.event?.kind==='pay'&&g.event?.kind==='pay'&&mine)toast('金额不符，请用总收入减去总支出。')
  if(mine&&g.phase==='event'&&g.event.kind!=='reveal'&&(!dialog.open||lastModal==='event')&&
    (!old||op==='act'||!mineBefore||!!g.autoPass!==!!old.autoPass||JSON.stringify(g.event)!==JSON.stringify(old.event))){
    openModal('event',L.event(g))
    if(old?.event?.kind==='reveal'||g.event.category){
      dialog.classList.add('turn-card')
      sfx('step')
    }
  }
  if(old&&op==='act'&&old.log.at(-1)!==g.log.at(-1)&&!dialog.open&&!motion){
    toast(g.log.at(-1),2100)
    if(old.event?.kind==='pay')sfx('coin')
    if(old.event?.kind==='dream')sfx('dream')
  }
  if(!mine&&g.offers.some(o=>o.to===state.me&&!old?.offers.some(x=>x.id===o.id)))toast('有一笔精力交易，点财务管理查看。')
}
function sync(next,op,landed=false) {
  offline(false)
  social(next,api)
  const incoming=next.room.game
  if(inFlight){
    if(next.room.rev<inFlight.next.room.rev)return
    if(incoming?.rollId===inFlight.roll&&incoming.phase!=='end'){
      if(next.room.rev>inFlight.next.room.rev){
        inFlight.next=next
        inFlight.started=performance.now()
      }
      return
    }
    inFlight=null
    document.body.classList.remove('in-transit')
  }
  const prev=state?.room
  if(prev&&next.room.code===prev.code&&next.me===state.me&&next.room.rev<=prev.rev)return
  const old=prev?.game, g=next.room.game
  const moving=!landed&&g?.version===2&&g.departure&&g.motionMs>0&&g.rollId!==old?.rollId
  if(moving&&old)return animate(next,op)
  state=next
  refreshed=performance.now()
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
  if(moving)return animate(next,op)
  const mine=g.players[g.turn].id===me
  if(g.version===2)return updateLife(g,old,mine,op)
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
// Keep the departure snapshot visible during the roll. Polling can replace
// the queued result (presence, timer, etc.) without destroying the WebGL scene.
function animate(next,op){
  silence()
  const g=next.room.game
  const task=inFlight={roll:g.rollId,next,started:performance.now()}
  if(lastModal==='event')close()
  document.body.classList.add('in-transit')
  moveMap(g,()=>{
    if(task!==inFlight)return
    inFlight=null
    document.body.classList.remove('in-transit')
    announce(destination(g))
    if(state===next&&task.next===next){
      render()
      updateLife(g,null,g.players[g.turn].id===state.me,op)
    }else {
      task.next.room.game.elapsed+=performance.now()-task.started
      sync(task.next,op,true)
    }
  })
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
    const next=await api({op:'state',...credentials,session:voiceSession()})
    if(!busy&&token===credentials?.token)sync(next,'state')
  } catch(err) {if(!busy&&token===credentials?.token)error(err,'state')}
  finally {polling=false}
}
// Poll at a slower rate when the page is in the background. Only changed
// revisions cause a redraw, so edits, dialogs and keyboard focus survive.
async function watch(){
  await poll()
  setTimeout(watch,stale?1800:document.hidden?2800:state?.room.game?1500:2000)
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()})
window.addEventListener('online',poll)
function randomNickname(previous=''){
  const taken=new Set([previous.trim(),...(state?.room.seats||[]).map(s=>s.name)])
  const names=['追浪','椰香','星星','爱笑','困困','跳跳','奶油','糯米','薄荷','泡泡','晴天','橘子'].flatMap(a=>
    ['团子','船长','海星','小鱼','布丁','丸子','贝贝','果冻','小岛','阿宝','海獭','小熊'].map(b=>a+b))
  const free=names.filter(n=>!taken.has(n))
  return free[Math.floor(Math.random()*free.length)]
}
function setup(type,code='') {
  mode=type
  const person=type==='update'?state.room.seats.find(s=>s.id===state.me):read('localStorage',profileKey)
  draft=person?{name:person.name,avatar:person.avatar,job:person.job,dream:person.dream}:
    {name:randomNickname(),avatar:type==='join'?1:0,job:0,dream:0}
  if(type!=='update'&&companion!=null)draft.avatar=companion
  if(type==='update'&&!state.room.settings)openModal('setup',V.profileView(type,draft,code))
  else openModal('setup',L.setup(type,draft,code))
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
function preview(){
  const f=$('#player-form').elements
  draft.job=Number(f.job.value)
  draft.dream=Number(f.dream.value)
  $('#start-preview').innerHTML=L.preview(draft.job,draft.dream)
  if(f.strict)$('#settings-preview').textContent=f.duration.value+' 分钟 · '+(f.strict.value==='1'?'严格门槛':'标准门槛')+' · '+(f.fee.value==='200'?'统一 200 元':'100 / 500 元')
  if(f.strict)$('#gate-help').textContent=f.strict.value==='1'?'在标准条件上，还要求被动收入超过 5,000 元。':'在奋斗海域，被动收入超过支出、没有银行贷款且精力为正时可进入自由海域。'
}
dialog.addEventListener('change',e=>{if(e.target.closest('.life-form select'))preview()})
dialog.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target.closest('.entry-choice')){
    e.preventDefault()
    e.target.closest('.entry-choice').querySelector('button').click()
  }
})
dialog.addEventListener('submit',e=>{
  e.preventDefault()
  if(busy||e.target.id!=='player-form')return
  const data=new FormData(e.target)
  if(data.has('job'))preview()
  draft.name=data.get('name').trim()
  if(!draft.name)return toast('先给自己起个昵称')
  if(mode==='join')send('join',{...draft,code:data.get('code')})
  else if(mode==='update')send('update',draft)
  else send('create',{...draft,solo:mode==='solo',mode:'life',duration:Number(data.get('duration')),flatFee:data.get('fee')==='200',strict:data.get('strict')==='1'})
})
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-do]')
  if(!b||b.disabled||busy)return
  const {do:action,i,id,extra}=b.dataset
  if(inFlight&&!['sound','voice','help','route','leave','quit','close'].includes(action))return
  const r=state?.room,g=r?.game
  const act=data=>send('act',{rev:r.rev,action:data})
  if(action!=='sound'&&action!=='roll')sfx('click')
  switch(action) {
    case 'companion':
      companion=Number(i)
      for(const mate of b.parentElement.querySelectorAll('.mate'))mate.setAttribute('aria-pressed',String(mate===b))
      b.parentElement.querySelector('output').textContent=V.companions[companion]+' 已上船！'
      return
    case 'create':case 'join':case 'solo':case 'update':return setup(action)
    case 'voice':
      toggleVoice()
      b.textContent=spoken?'落格语音 · 开':'落格语音 · 关'
      b.setAttribute('aria-pressed',String(spoken))
      if(spoken)announce(g?.path?.length?destination(g):'chance')
      return
    case 'sound':{
      muted=!muted
      setSound(!muted)
      b.innerHTML=icon(muted?'mute':'sound',22)
      b.title=muted?'开启音乐和音效':'关闭音乐和音效'
      b.setAttribute('aria-label',b.title)
      return
    }
    case 'resume': credentials=read('localStorage',key);return poll()
    case 'pick':return pick(b)
    case 'close':return close()
    case 'copy':return copyInvite()
    case 'help':return openModal('help',!state||r.settings?L.help(r?.settings):V.helpView())
    case 'face':{
      draft.avatar=Number(i)
      for(const f of dialog.querySelectorAll('[data-do=face]')){
        f.classList.toggle('picked',f===b)
        f.setAttribute('aria-pressed',String(f===b))
      }
      return
    }
    case 'drawName':{
      const input=$('#nickname')
      input.value=draft.name=randomNickname(input.value)
      return
    }
    case 'drawDream':case 'drawJob':{
      const f=$('#player-form').elements
      const field=action==='drawJob'?f.job:f.dream
      const count=action==='drawJob'?JOBS.length:DREAMS.length
      field.value=(Number(field.value)+1+Math.floor(Math.random()*(count-1)))%count
      return preview()
    }
    case 'route':return openModal('route-guide',L.routeGuide(g,g.players.find(p=>p.id===state.me),id))
    case 'space':return openModal('tile',L.tile(g,Number(i)))
    case 'bank':return openModal('bank',L.bank(state))
    case 'decide':return openModal('event',L.event(g))
    case 'lifePick':{
      const key=b.dataset.key
      const input=$('#am-'+key)
      if(input&&!input.reportValidity())return
      return act({type:'pick',key,amount:input?.valueAsNumber})
    }
    case 'money':{
      const cmd=b.dataset.cmd
      if(cmd==='offer')return act({type:'money',cmd,amount:$('#price').valueAsNumber,energy:$('#energy').valueAsNumber*Number($('#direction').value),to:$('#target').value})
      const input=$('#'+cmd)
      if(input&&!input.reportValidity())return
      return act({type:'money',cmd,index:Number(i),amount:input?.valueAsNumber})
    }
    case 'reply':return act({type:'reply',id:Number(id),accept:b.dataset.yes==='1'})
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
    case 'ledger':return openModal('ledger',r.settings?L.ledger(g,Number(i)):V.ledgerView(g.players[Number(i)]))
    case 'end':return openModal('result',r.settings?L.result(state):V.endView(state))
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
