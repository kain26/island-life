import { avatar, sprite } from './sprites.mjs'
import { logo, decoration, banner, die, icon } from './art.mjs'
import { JOBS, DREAMS, TILES, RULES, MAX_ROUNDS, MAX_ENERGY, scoreParts, monthlyNet, isFree, dreamProgress, repayAmount } from './rules.mjs'

const esc = s => String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const num = n => n.toLocaleString('zh-CN')
const signed = n => (n>0?'+':'')+num(n)
const names = ['橘猫','白兔','小熊','青蛙']
const btn = (act,body,cls='',attr='')=>`<button type="button" data-do="${act}" class="${cls}" ${attr}>${body}</button>`
const ib = (act,label,symbol=act,cls='')=>btn(act,icon(symbol,22),'square '+cls,`title="${label}" aria-label="${label}"`)
const tool = (sound,inGame=false)=>`<nav class="tools" aria-label="游戏工具">
  ${ib('sound',sound?'关闭音乐和音效':'开启音乐和音效',sound?'sound':'mute','sound')}
  ${btn('help','游戏规则','square rules-link')}
  ${inGame?ib('leave','离开房间'):''}
</nav>`
const title = (symbol,heading) => `<div class="heading">${sprite(symbol,32)}<h2 id="dialog-title">${heading}</h2>${ib('close','关闭')}</div>`
const useBar = (v,t)=>`<div class="meter"><i style="width:${Math.min(100,Math.max(0,v/t*100))}%"></i></div>`
const mask = (n,size=28) => sprite(n,size)
export const companions=['橘猫','白兔','小熊','青蛙','噜噜','噜妹','小马']
export function home(sound,recent,selected) {
  const menu = (id,img,label,mod='')=>btn(id,`${sprite(img,37)}<span>${label}</span><i></i>`, 'big menu-btn '+mod)
  return `<div class="home">
    <canvas class="harbor" width="1672" height="941" aria-hidden="true"></canvas>
    ${tool(sound)}
    <div class="launch">
       <div class="title-art">${decoration}<h1>${logo}</h1>${banner}</div>
       <div class="actions">
        <div class="pier" role="group" aria-label="选择出海伙伴">
          <output aria-live="polite">${selected==null?'选个伙伴一起出海':companions[selected]+' 已上船！'}</output>
          ${companions.map((name,i)=>btn('companion',avatar(i,52),'mate',`data-i="${i}" style="--order:${i}" aria-label="选择${name}" aria-pressed="${selected===i}" title="${name}"`)).join('')}
        </div>
        ${menu('create','flag','创建房间','gold')}
        ${menu('join','door','加入房间')}
        ${menu('solo','bot','单人练习')}
        ${recent?btn('resume',icon('retry',18)+' 继续上局 · '+esc(recent.code),'resume'):''}
       </div>
    </div>
    <div class="home-info">${icon('users',19)} 2–6 人联机 <i></i> 从 20 岁玩到 60 岁</div>
    <div class="water" aria-hidden="true">${[28,64,37,59,72,38,63,52,32].map((x,i)=>`<i class="flash" style="left:${x}%;top:${i*4+56}%;animation-delay:-${i*.7}s"></i>`).join('')}</div>
  </div>`
}

const jobIcons = ['start','study','work','rest']
const dreamIcons = ['start','life','star','invest']
const pick = (group,index,list,images)=>`<div class="picks" role="group" aria-label="${group==='job'?'职业':'梦想'}">${list.map((item,i)=>btn('pick',mask(images[i],26)+'<span>'+item.name+'</span>',i===index?'picked':'',`data-group="${group}" data-i="${i}" aria-pressed="${i===index}"`)).join('')}</div>`
export function profileView(mode,d,code='') {
  const label = {create:'创建房间',join:'加入房间',solo:'单人练习',update:'修改角色'}[mode]
  const go = {create:'创建好友房',join:'加入好友房',solo:'开始练习',update:'保存修改'}[mode]
  const j = JOBS[d.job]
  return `${title({create:'flag',join:'door',solo:'bot',update:'book'}[mode],label)}
    <form id="player-form">
    ${mode==='join'?`<label class="field">房间号<input autocomplete="off" name="code" inputmode="numeric" placeholder="输入 6 位数字" pattern="[0-9]{6}" maxlength="6" value="${esc(code)}" required></label>`:''}
    <div class="identity">
    <label class="field">昵称<input autocomplete="off" name="name" placeholder="给自己起个名字" maxlength="12" value="${esc(d.name)}" required></label>
    <div class="faces">${names.map((n,i)=>btn('pick',avatar(i,38),d.avatar===i?'picked':'',`aria-label="${n}" title="${n}" data-group="avatar" data-i="${i}" aria-pressed="${d.avatar===i}"`)).join('')}</div></div>
    <h3>选择职业</h3>
    ${pick('job',d.job,JOBS,jobIcons)}
    <div class="setup-hint"><p>${j.desc}</p><div>现金 ${num(j.cash)}　工资 ${num(j.salary)}　月支出 ${num(j.expense)}</div></div>
    <h3>你的梦想 <em>达成 +15 分</em></h3>
    ${pick('dream',d.dream,DREAMS,dreamIcons)}
    <p class="setup-hint">${DREAMS[d.dream].desc}</p>
    <button type="submit" class="big gold wide">${go} ${icon('right')}</button>
    ${mode==='solo'?'<p class="caption">和两位电脑玩家一起，在小岛上过一年。</p>':''}
    </form>`
}
export function lobby({room:r,me},sound,jobs=JOBS,dreams=DREAMS) {
  const count=r.settings?6:4
  const host=r.host===me
  const spot = (s,i)=> s?`<div class="seat">
    <span class="face p${i}">${avatar(s.avatar,46)}</span>
    <div class="seat-info"><strong>${esc(s.name)}${s.id===me?'（我）':''}</strong><small>${jobs[s.job].name} · ${dreams[s.dream].name}</small></div>
    <span class="tag">${!s.online?'离线':s.bot?'电脑':s.id===r.host?'房主':'在线'}</span>
    ${s.id===me?ib('update','修改角色','edit'):host?btn('kick',icon('close'),'square',`title="移除玩家" aria-label="移除玩家" data-id="${s.id}"`):''}
  </div>`:''
  return `<div class="lobby">${tool(sound,true)}
  <section class="paper">
  <div class="heading">${sprite('flag',32)}<h2>${r.solo?'练习准备':'好友房间'}</h2><b>${r.seats.length} / ${count} 人</b></div>
  ${!r.solo?`<div class="invite"><div>${sprite("start",32)}<span>房间号<strong>${r.code}</strong></span></div>${btn('copy',icon('link',17)+'邀请好友','flat','title="复制邀请链接"')}</div>`:''}
  ${r.settings?`<div class="lobby-settings">${r.settings.duration} 分钟 · ${r.settings.strict?"严格门槛":"标准门槛"} · 六十岁结算</div>`:""}<div class="seats">${r.seats.map(spot).join('')}</div>
  ${r.seats.length<count?`<div class="boarding">${icon('users',21)}还有 ${count-r.seats.length} 个空位${host?btn('bot',sprite('bot',23)+'添加电脑','flat'):''}</div>`:''}
  ${host?btn('start',sprite('dice',28)+'开始游戏','big gold wide',r.seats.length<2?'disabled':''):'<p class="waiting">等待房主开始游戏…</p>'}
  <p class="caption">${r.solo?'可修改角色再来一局':host?(r.seats.length<2?'邀请一位好友或添加电脑，就能开局。':'开局后不能加入，等好友到齐再出发。'):'点铅笔可修改自己的角色。'}</p>
  </section></div>`
}
export const helpView = ()=>`${title('book','玩法说明')}<div class="tips">${RULES.map((item,i)=>`<section>${sprite(['dice','work','social','coin','ledger','star','chest'][i],27)}<div><h3>${item.name}</h3><p>${item.desc}</p></div></section>`).join('')}</div>${btn('close','知道了','big gold wide')}`
export function confirmView(heading,content,action,text) {
  return `${title('door',heading)}<p class="confirm">${esc(content)}</p><div class="pair">${btn('close','取消','big')}${btn(action,text,'big gold')}</div>`
}
export const copyView = url=> `${title('flag','邀请好友')}<p class="confirm">复制下方链接发给好友。如果从本机开房，好友需要和你连接同一局域网。</p><input id="invite-url" aria-label="邀请链接" value="${esc(url)}" readonly>`
const pi = p=>`<div class="dream-name">${sprite('star',23)}<b>${DREAMS[p.dream].name}</b><span>${p.dreamDone?'已达成 +15 分':'梦想 +15 分'}</span></div>`
const dreamBars = p=>`<div class="dream">${pi(p)}${dreamProgress(p).map(o=>`<div class="progress"><label>${o.name}<b>${num(o.value)} / ${num(o.target)}</b></label>${useBar(o.value,o.target)}</div>`).join('')}</div>`
const cash = p=>`<div class="cash">${mask('coin',31)}<div><small>现金</small><strong>${num(p.cash)}</strong></div><div><small>月现金流</small><strong class="green">${signed(monthlyNet(p))}</strong></div></div>`
const stats = p=>`<div class="stats">
  <span>${mask('energy',19)}精力 <b>${p.energy}/${MAX_ENERGY}</b></span>
  <span>${mask('study',20)}技能 <b>${p.skill}</b></span>
  <span>${mask('social',19)}人脉 <b>${p.contacts}</b></span>
</div>`
const rows = cells => `<div class="rows">${cells.map(([k,v])=>`<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>`
export function ledgerView(p) {
  return `${title('ledger',esc(p.name)+'的账本')}${cash(p)}${stats(p)}
  <div class="columns"><section><h3>月度收支</h3>
  ${rows([['工资',signed(p.salary)],['被动收入',signed(p.passive)],['生活支出',signed(-p.expense)],['债务费',p.debt?'-100':'0'],['欠款余额',num(p.debt)]])}</section>
  <section><h3>当前得分 · ${p.score}</h3>${rows(scoreParts(p).map(({name,points})=>[name,points+' 分']))}</section></div>
  <section class="assets"><h3>持有项目 <em>${isFree(p)?'已达财务自由':''}</em></h3>
  ${p.assets.length?rows(p.assets.map(a=>[a.name,'每月 +'+num(a.income)])):'<p>还没有项目，可去渔场、商街、果园或海湾投资。</p>'}</section>
  ${dreamBars(p)}`
}
export const logsView = g=> `${title('book','航海日志')}<ol class="logs">${[...g.log].reverse().map(l=>`<li>${esc(l)}</li>`).join('')}</ol>`
export function tileView(g,i) {
  const t=TILES[i]
  const here=g.players.filter(p=>p.pos===i)
  return `${title(t.kind,t.name)}<p class="confirm">${t.desc}。</p>${here.length?`<p>正在这里　${here.map(p=>esc(p.name)).join('、')}</p>`:''}${btn('close','回到棋盘','big gold wide')}`
}
export function eventView(g) {
  const p=g.players[g.turn],e=g.event
  return `${title(e.kind,e.title)}<p class="story">${esc(e.text)}</p>
  <div class="context"><b>${TILES[p.pos].name}</b><span>${sprite('coin',21)} ${num(p.cash)}</span><span>${sprite('energy',20)} ${p.energy} / 10</span></div>
  <div class="choices">${e.choices.map((o,i)=>btn('choose',`<b>${o.label}${o.disabled?'<em> · '+o.disabled+'</em>':''}</b><span>${o.detail}</span>${icon('right')}`,'choice',`data-i="${i}" ${o.disabled?'disabled':''}`)).join('')}</div>
  <p class="caption">选择后自动结算本月，恢复 1 精力。</p>`
}
export function endView({room:r,me}) {
  const g=r.game, players=g.players.toSorted((a,b)=>b.score-a.score)
  const won=g.winners.includes(me)
  return `${title('chest',won?'你赢了！':'年终结算')}
    <div class="winner">${players.filter(p=>g.winners.includes(p.id)).map(p=>avatar(p.avatar,64)).join('')}
      <h3>${players.filter(p=>g.winners.includes(p.id)).map(p=>esc(p.name)).join('、')}${g.winners.length>1?' 并列第一':' 获得第一名'}</h3></div>
    <div class="ranks">${players.map(p=>`<details ${p.id===me?'open':''}>
      <summary>${avatar(p.avatar,28)} <strong>${esc(p.name)}${p.id===me?'（我）':''}</strong> <b>${p.score} 分</b> ${icon('right',18)}</summary>
      <div>${scoreParts(p).map(x=>`<span>${x.name} ${x.points}</span>`).join('')}</div></details>`).join('')}</div>
    ${me===r.host?btn('rematch','再来一局','big gold wide'):'<p class="caption">等待房主发起下一局</p>'}
    ${btn('quit','返回主菜单','flat wide')}`
}

function coord(i) {
  if (i<=6) return [i+1,1]
  if (i<=10) return [7,i-5]
  if (i<=16) return [17-i,5]
  return [1,21-i]
}
const next = (g,extra)=> (g.players[g.turn].pos+g.dice+Number(extra))%TILES.length
function board(g,mine) {
  const canMove=mine&&g.phase==='move'
  const tiles=TILES.map((t,i)=>{
    const [x,y]=coord(i)
    const here=g.players.map((p,j)=>({...p,j})).filter(p=>p.pos===i)
    const show=canMove&&(next(g,false)===i||next(g,true)===i&&g.players[g.turn].energy>0)
    const active=here.some(p=>p.j===g.turn)&&g.phase!=='end'
    const pawns=here.map(p=>`<i class="pawn p${p.j} ${p.j===g.turn?'moving':''}">${avatar(p.avatar,48)}</i>`).join('')
    const label= t.name+(here.length?' · '+here.map(p=>p.name).join('、'):'')
    return btn(show?'move':'tile',`<span class="figures n${here.length}">${pawns||mask(t.kind,42)}</span>
      <b>${t.name}</b>${show?' <span class="dest">'+(next(g,true)===i?'多走 1 格':'正常走')+'</span>':''}`,
      `place ${t.kind}${show?' target':''}${active?' active':''}`,`style="grid-column:${x};grid-row:${y}" data-i="${i}" data-extra="${next(g,true)===i}" aria-label="${esc(label)}" title="${esc(label)} · ${t.desc}"`)
  }).join('')
  return `<div class="board" aria-label="环岛地图">${tiles}${g.phase==='move'?`<div class="rolled">${die(g.dice)}</div>`:''}</div>`
}
function seatStrip(r,me) {
  const g=r.game
  return `<div class="strip">${g.players.map((p,i)=>{
    const seat=r.seats[i]
    const status=seat.bot?'电脑':seat.autoplay?'代管':!seat.online?'离线':JOBS[p.job].name
    return btn('ledger',`<span class="face p${i}">${avatar(p.avatar,44)}</span><div class="who"><strong>${esc(p.name)}${p.id===me?' (我)':''}</strong><small>${status}</small></div><span class="score">${mask('star',19)}${p.score}</span>`,'member '+(i===g.turn&&g.phase!=='end'?'active':''),`data-i="${i}" title="查看${esc(p.name)}的账本"`)
  }).join('')}</div>`
}
function controls(g,mine) {
  const p=g.players[g.turn]
  if (g.phase==='end') return btn('end',mask('chest')+'查看结算','big gold wide')
  if (!mine) {
    const action=g.phase==='roll'?'准备掷骰':g.phase==='move'?'掷出了 '+g.dice+' 点':'正在选择「'+g.event.title+'」'
    return `<div class="onturn">${avatar(p.avatar,44)}<div><strong>${esc(p.name)} 的回合</strong><p>${action}…</p></div></div>`
  }
  if (g.phase==='move') {
    return `<div class="move-options">${[false,true].map(extra=>{
      const t=TILES[next(g,extra)]
      return btn('move',`${mask(t.kind,28)}<div><b>${g.dice+Number(extra)} 格 · ${t.name}</b><small>${extra?(p.energy?'额外消耗 1 精力':'精力不足'):'正常前进'}</small></div>`,'big route '+(extra?'':'gold'),`data-extra="${extra}" ${extra&&p.energy<1?'disabled':''} title="${t.desc}"`)
    }).join('')}</div>`
  }
  if (g.phase==='event') return btn('event',mask(g.event.kind)+g.event.title,'big gold wide')
  return (repayAmount(p)?btn('repay','偿还欠款 '+num(repayAmount(p)),'flat repay'):'')+btn('roll',sprite('dice',34)+'掷骰子','big gold wide roll')
}
export function play({room:r,me},sound) {
  const g=r.game, i=g.players.findIndex(p=>p.id===me), p=g.players[i], mine=g.turn===i
  const head=g.phase==='end'?'年终结算':mine?{roll:'轮到你了',move:'选择目的地',event:'选择行动'}[g.phase]:'其他玩家行动中'
  const stamp=r.solo?'单人练习':'房间 '+r.code
  return `<div class="game-shell">
    <header><div class="brand">${logo}<span>${stamp}</span></div>
    <div class="season"><b>${g.round} 月 <em>/ ${MAX_ROUNDS} 月</em></b><div class="months">${Array.from({length:MAX_ROUNDS},(_,j)=>`<i class="${j<g.round?'filled':''}"></i>`).join('')}</div></div>
    ${tool(sound,true)}</header>
    <div class="game-layout">
      <section class="map-area">${board(g,mine)}${seatStrip(r,me)}</section>
      <aside>
        <section class="paper wallet">
          <div class="topline"><span class="face p${i}">${avatar(p.avatar,42)}</span><div class="who"><strong>${esc(p.name)}</strong><small>${JOBS[p.job].name} · ${p.score} 分</small></div>${btn('ledger',mask('ledger',22)+'账本','flat',`data-i="${i}"`)}</div>
          ${cash(p)}
          <div class="mini-ledger">${rows([['月工资',num(p.salary)],['被动收入',num(p.passive)],['月支出',num(p.expense)],['欠款',num(p.debt)]])}</div>
          ${stats(p)}${dreamBars(p)}
          <div class="turn-controls"><h3>${head}</h3>${controls(g,mine)}</div>
        </section>
        <section class="journal">
          <div>${mask('flag',21)}<b>海风节 ${g.festival} / ${g.festivalTarget}</b>${btn('logs',icon('log',16)+'航海日志','flat')}</div>
          <p>${esc(g.log.at(-1))}</p>
        </section>
      </aside>
    </div>
  </div>`
}

export {esc,btn,ib,tool,title,useBar,rows}
