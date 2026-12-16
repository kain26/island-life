import {Call} from './call.mjs'
import {avatar} from './sprites.mjs'
import {esc} from './views.mjs'

const panel=document.createElement('dialog')
panel.className='social-panel'
panel.setAttribute('aria-label','同桌聊天')
panel.innerHTML=`<header><h2>同桌聊天</h2><button data-room="fold" class="square" aria-label="收起聊天">×</button></header>
<div class="voice-row"></div><p class="privacy"></p><p role="status"></p>
<div class="speakers"></div><section role="log"></section>
<form><input aria-label="消息" maxlength="200" autocomplete="off" placeholder="说点什么，和大家商量一下"><button>发送</button></form>`
document.body.append(panel)
const find=s=>panel.querySelector(s)
const report=s=>find('[role=status]').textContent=s
const log=find('section'),input=find('input')
let call,credentials,send,state,managed=false,peers=[],messages=[],read=0
const action=(k,t)=>`<button type="button" data-room="${k}">${t}</button>`
function leave(){
  call?.close()
  call=null
  peers=peers.filter(p=>p.id!==state?.me)
  document.querySelectorAll('.talking').forEach(el=>el.classList.remove('talking'))
  report('')
}
export function resetSocial(){
  leave()
  panel.close()
  credentials=state=null
  messages=[];peers=[];read=0;input.value=''
  log.replaceChildren()
}
export const voiceSession=()=>call?.session
export function mountSocial(){
  if(!credentials)return
  for(const el of document.querySelectorAll('.lobby .invite,.life-wallet .turn-box,#overlay.event .heading')){
    if(el.nextElementSibling?.classList.contains('room-bar'))continue
    el.insertAdjacentHTML('afterend','<div class="room-bar"></div>')
  }
  state.room.seats.forEach((p,i)=>{
    for(const el of document.querySelectorAll(`.crew-seat[data-i="${i}"],.seats .seat:nth-child(${i+1})`))el.dataset.talker=p.id
  })
  draw()
}
export function social(next,api){
  if(!next.social||next.room.solo)return
  if(credentials&&credentials.token!==next.token)resetSocial()
  state=next
  credentials??={code:next.room.code,token:next.token}
  const auth=credentials
  send=body=>api({...body,...auth})
  managed=next.social.managed
  update(next.social)
}
function update(info){
  peers=info.peers
  call?.sync(info)
  if((info.messages.at(-1)?.n||0)>(messages.at(-1)?.n||0)){
    messages=info.messages
    log.replaceChildren()
    for(const m of messages){
      const line=document.createElement('p'),name=document.createElement('b')
      name.textContent=m.id===state.me?'我':m.name
      line.append(name,m.text)
      log.append(line)
    }
    if(panel.open){read=messages.at(-1).n;log.scrollTop=log.scrollHeight}
  }
  draw()
}
function markup(el,html){
  if(el.dataset.value!==html){el.innerHTML=html;el.dataset.value=html}
}
function draw(){
  const n=(messages.at(-1)?.n||0)-read
  const joined=call?.live
  const mic=joined?action('mic',call.mic?'关闭麦克风':'开麦'):action('open',call?'连接中…':'加入语音')
  document.querySelectorAll('.room-bar').forEach(el=>markup(el,mic+action('open','同桌聊天'+(n>0?' · '+n:peers.length?' · '+peers.length+' 人':''))))
  if(!panel.open)return
  markup(find('.voice-row'),joined?mic+action('quit','退出语音'):action('join',call?'连接中…':'加入语音 · 先听'))
  find('.privacy').textContent=joined?(call.mic?'正在发言 · 收起后仍可通话':'麦克风已关闭 · 可以只听'):
    managed?'仅同桌玩家可加入。开麦才请求权限。':'好友直连可能让同桌看到你的网络地址。开麦才请求权限。'
  markup(find('.speakers'),peers.map(p=>{
    const s=state.room.seats.find(q=>q.id===p.id)
    if(!s)return ''
    const mute=joined&&s.id!==state.me?action('mute-'+s.id,call.muted.has(s.id)?'恢复声音':'静音'):''
    return `<div data-talker="${s.id}">${avatar(s.avatar,28)}<strong>${esc(s.name)}</strong><span>${p.mic?'已开麦':'听众'}</span>${mute}</div>`
  }).join(''))
  if(!messages.length)log.textContent='还没有消息，和同桌打个招呼吧！'
}
document.addEventListener('click',async e=>{
  const key=e.target.closest('[data-room]')?.dataset.room
  if(!key||!credentials)return
  call?.ctx.resume().catch(()=>report('请点击恢复声音'))
  if(key==='open'){
    read=messages.at(-1)?.n||0
    panel.showModal()
    draw()
    log.scrollTop=log.scrollHeight
  }
  if(key==='fold')panel.close()
  if(key==='quit')leave()
  if(key==='join'&&!call){
    report('')
    let joining
    try{
      joining=call=new Call(state.me,send,update,report)
      draw()
      await joining.join(managed)
    }catch{
      if(call===joining)leave()
      report('语音未连接，请重试。文字聊天仍可用。')
    }
  }
  if(key==='mic'&&call){
    try{await call.toggle();report('')}
    catch{report('请检查麦克风权限和网络连接。');if(!panel.open)panel.showModal()}
  }
  if(key.startsWith('mute-'))call?.mute(key.slice(5))
  draw()
})
find('form').onsubmit=async e=>{
  e.preventDefault()
  const text=input.value.trim(),auth=credentials
  if(!text)return
  try{
    const data=await send({op:'chat',text,session:voiceSession()})
    if(auth!==credentials)return
    update(data)
    if(input.value.trim()===text)input.value=''
    input.focus()
    report('')
  }catch(err){report(err.status?err.message:'消息没发出去，请重试。')}
}
window.addEventListener('pagehide',leave)
