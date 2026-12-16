import {spoken} from './guide.mjs'
import {logo,icon} from './art.mjs'
import {avatar,sprite} from './sprites.mjs'
import {esc,btn,tool,title,useBar,rows,companions as names,lobby as waiting} from './views.mjs'
import {JOBS,DREAMS,LAYERS,MAP,SPACES,roomTile,dreamPrice,DEBTS,statement,entryChecks,titles,money,short,assetIncome,donated,W,fundName} from './life-rules.mjs'

export const lobby=(room,sound)=>waiting(room,sound,JOBS,DREAMS)
const sel=(k,v)=>k===v?' selected':''
function selection(options,k){
  const groups=new Map()
  for(const {id,name,group} of options){
    if(!groups.has(group))groups.set(group,[])
    groups.get(group).push(`<option value="${id}"${sel(k,id)}>${name}</option>`)
  }
  return [...groups].map(([name,items])=>`<optgroup label="${name}">${items.join('')}</optgroup>`).join('')
}
export function preview(job,dream){
  const j=JOBS[job],d=DREAMS[dream]
  const debts=j.debts.flatMap((v,i)=>v?[[DEBTS[i],money(v)+' 元 · 月供 '+money(j.payments[i])]]:[])
  return `<div class="career-summary">
    <div class="career-story"><strong>${j.name}</strong> · ${j.story}</div>
    <p>${sprite('coin',22)}存款 <b>${money(j.savings)}</b> ${sprite('energy',20)}精力 <b>${j.energy}</b></p>
    ${rows([['月薪',money(j.salary)],['月支出',money(j.expense)],['月现金流',money(j.net)],['每孩月支出',money(j.child)]])}
    <details class="starter-debts"><summary>查看月支出和负债明细</summary>
      ${rows([['生活费',money(j.living)],['房租',money(j.rent)],['税金',money(j.tax)],['月供合计',money(j.expense-j.tax-j.rent-j.living)]])}
      ${debts.length?rows(debts):'<p>开局没有个人负债。</p>'}
      <small>金额是游戏设定，结清负债后不再支付对应月供。</small>
    </details>
  </div><div class="target-summary">${sprite('star',22)}<b>${d.name}</b><span>${money(d.cost/W)} 万元 · ${d.energy} 精力</span></div>`
}
export function setup(mode,d,code=''){
  const heading={join:'加入房间',create:'创建房间',solo:'单人练习',update:'修改角色'}[mode]
  const button={join:'加入好友房',create:'创建好友房',solo:'开始练习',update:'保存角色'}[mode]
  return `${title(mode==='join'?'door':mode==='solo'?'bot':'flag',heading)}
  <form id="player-form" class="life-form">
    <div class="identity"><div class="field nickname"><label for="nickname">昵称</label><input id="nickname" name="name" maxlength="12" autocomplete="off" value="${esc(d.name)}" required>${btn('drawName',icon('retry',14)+'随机','flat','aria-label="随机生成昵称"')}</div>
      ${mode==='join'?`<label class="field">房间号<input name="code" placeholder="6 位数字" value="${esc(code)}" autocomplete="off" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required></label>`:''}</div>
    <div class="faces">${names.map((n,i)=>btn('face',avatar(i,43),d.avatar===i?'picked':'',`data-i="${i}" title="${n}" aria-pressed="${d.avatar===i}" aria-label="${n}"`)).join('')}</div>
    <div class="selects"><label>选择职业 ${btn('drawJob',icon('retry',14)+'随机','flat')}<select name="job">${selection(JOBS,d.job)}</select></label>
      <label>选择梦想 ${btn('drawDream',icon('retry',14)+'随机','flat')}<select name="dream">${selection(DREAMS,d.dream)}</select></label></div>
    <div id="start-preview">${preview(d.job,d.dream)}</div>
    ${['solo','create'].includes(mode)?`<details class="sailing-settings"><summary>对局设置<small id="settings-preview">90 分钟 · 标准门槛 · 100 / 500 元</small>${icon('right',16)}</summary><div class="selects"><label>推演时长<select name="duration">${[90,105,120].map(n=>`<option value="${n}">${n} 分钟</option>`).join('')}</select></label><label>自由海域条件<select name="strict"><option value="0">标准门槛</option><option value="1">追加 5,000 门槛</option></select></label><label>机会考察费<select name="fee"><option value="standard">100 / 500 元</option><option value="200">统一 200 元</option></select></label></div><p class="hint" id="gate-help">在奋斗海域，被动收入超过支出、没有银行贷款且精力为正时可进入自由海域。</p></details>`:''}
    <button type="submit" class="big gold wide">${button} ${icon('right')}</button>
    ${mode==='solo'?'<p class="caption">与两位电脑玩家一同出发，20 岁开始，60 岁结算。</p>':''}
  </form>`
}
function occupied(p,t){
  if(p.out)return false
  if(p.layer==='rough'&&(p.pos===-1||p.pos===9))return t.layer==='plain'&&p.entry===t.i
  return t.layer===p.layer&&t.i===p.pos
}
const tiny={marry:'婚姻',news:'行情／启发',vc:'风投',give:'慈善',draw:'领款'}
const rings={fast:'外圈',plain:'内圈',rough:'最内圈'}
const targetNumber=(g,p)=>MAP.fast.findIndex(t=>roomTile(g,t).dream===p.dream)+1
function chartKey(g,self){
  const layers=Object.entries(rings).map(([id,ring])=>btn('route',
    `<b>${ring}</b><span>${LAYERS[id]}</span>`,'key-'+id,
    `data-id="${id}" aria-haspopup="dialog" ${id===self.layer?'aria-current="location"':''}`))
  layers.push(btn('route',`<b>★ 我的梦想</b><span>外圈第 ${targetNumber(g,self)} 格</span>`,'key-dream','data-id="dream" aria-haspopup="dialog"'))
  return '<nav class="chart-key" aria-label="海域指南">'+layers.join('')+'</nav>'
}
function board(g,self){
  const tiles=SPACES.map((base,index)=>{
    const t=roomTile(g,base)
    const own=t.dream===self.dream
    const name=t.kind==='dream'?DREAMS[t.dream].tag:tiny[t.kind]||t.name
    const label=rings[t.layer]+' · '+LAYERS[t.layer]+' · 第 '+(t.i+1)+' 格 · '+t.name+(own?' · 你的梦想':'')+(index===0?' · 起点':'')
    const angle=t.i*2*Math.PI/MAP.fast.length
    const marker=own?`<i aria-hidden="true" style="--mx:${(-6.9*Math.sin(angle)).toFixed(2)}cqw;--my:${(6.25*Math.cos(angle)).toFixed(2)}cqw">★ 梦想</i>`:''
    return btn('space',`${sprite(t.icon,28)}<b>${name}</b>${marker}`,
      'space '+t.kind+' '+t.layer+(own?' marked':''),
      `title="${label}" aria-label="${label}" data-cell="${t.layer}${t.i}" data-i="${index}"`)
  }).join('')
  return `<section class="chart"><div class="sea-board" aria-label="三大海域">
    <canvas aria-hidden="true"></canvas>
    <div class="isle-labels">${tiles}<span class="start-sign">起点</span></div>
    <div class="map-tools"><button type="button" class="zoom-view" aria-pressed="false">拉近</button></div>
    <div class="dice-cloud"></div><output class="steps" aria-live="polite" hidden></output>
    </div>${chartKey(g,self)}</section>`
}
export function routeGuide(g,p,id){
  const s=statement(p),d=DREAMS[p.dream],price=dreamPrice(g,p,p.dream)
  const check=(label,ok,value)=>`<li class="${ok?'met':'pending'}"><i aria-label="${ok?'已满足':'未满足'}">${ok?icon('check',15):''}</i>${label}<b>${value}</b></li>`
  const here=p.layer===id
  const heading=(img,text,subtitle)=>title(img,text)+`<div class="route-strip ${id}">${avatar(p.avatar,40)}<div><b>${subtitle}</b><small>${p.out?'已出局':here?'你在这里':'当前位置 · '+LAYERS[p.layer]}</small></div></div>`
  const back=btn('close','回到棋盘','big gold wide')
  const tip=(img,name,text)=>`<section>${sprite(img,27)}<div><h3>${name}</h3><p>${text}</p></div></section>`
  if(id==='plain')return heading('start',LAYERS.plain,'内圈 · 24 格')+'<div class="tips">'+
    tip('coin','发薪日','经过就能结算月现金流。正好停下，还能选择补充精力。')+
    tip('invest','机会格','查看牌背上的考察费。优先留意能增加被动收入的资产，副业收入单独计算。')+
    tip('book','行情与启发','想卖资产选行情，想看看新事件选启发。两种牌免费选一张。')+'</div>'+back
  if(id==='rough')return heading('flag',LAYERS.rough,'最内圈 · 中央通道 9 格')+'<div class="tips">'+
    tip('flag','怎么进入','在奋斗海域正好停在「遭遇风暴」格，下次掷骰就沿中央通道走。路过入口不会进入。')+
    tip('luck','怎么离开','走到对侧出口就能回到奋斗海域，多出的步数继续走。遇到幸运降临，也可以选奋斗海域的非发薪日格。')+'</div>'+back
  if(id==='dream'){
    const done=p.achieved.includes(p.dream)
    return heading('star',d.name,'外圈 · 自由海域 · 第 '+targetNumber(g,p)+' 格')+
      (done?'<p>你已经实现了这个梦想！</p>':`<p>正好停在外圈「★ 梦想」标记的格子，就可以实现梦想。${price>d.cost?'已有玩家实现，所需现金已翻倍。':''}</p>
      <ul class="checklist">${check('现金',p.cash>=price,short(p.cash)+' / '+short(price)+' 元')}${check('精力',p.energy>=d.energy,p.energy+' / '+d.energy)}${check('无银行贷款',!s.loan,short(s.loan)+' 元')}</ul>`)+back
  }
  if(here)return heading('chest',LAYERS.fast,'外圈 · 32 格')+'<div class="tips">'+
    tip('star','实现梦想','停在「★ 梦想」格，支付现金和精力。')+
    tip('social','点亮基金','基金捐赠累计超过 1,000 万元，可争取慈善家称号。')+
    tip('coin','积累现金','现金超过 1 亿元，可争取创富家称号。60 岁结算时要留在自由海域且没有银行贷款。')+'</div>'+back
  const checks=entryChecks(p,g.strict)
  const values=[LAYERS[p.layer],short(s.passive)+' / '+short(s.expense),...(g.strict?[short(s.passive)+' 元']:[]),p.energy+' 点',short(s.loan)+' 元']
  const count=checks.filter(([,ok])=>ok).length
  return heading('chest','驶向外圈 · 自由海域',`已满足 ${count} / ${checks.length} 项`)+
    `<ul class="checklist">${checks.map(([label,ok],i)=>check(label,ok,values[i])).join('')}</ul>
    <p>${p.out||g.phase==='end'?'本次航行已结束。':count===checks.length?'轮到你时，点「申请驶向自由海域」。':p.layer==='rough'?'先从风暴海域返回奋斗海域。':s.passive<=Math.max(s.expense,g.strict?5000:0)?'按当前支出，每月被动收入还需增加 '+money(Math.floor(Math.max(s.expense,g.strict?5000:0)-s.passive)+1)+' 元。副业收入不计入被动收入。':s.loan?'打开财务管理，先还清银行贷款。':'选择休息来恢复精力。'}</p>`+back
}

export function tile(g,i){
  const t=roomTile(g,SPACES[i]),here=g.players.filter(p=>occupied(p,t))
  return `${title(t.icon,t.name)}<div class="context">${rings[t.layer]} · ${LAYERS[t.layer]} · 第 ${t.i+1} 格</div><p class="story">${t.desc}</p>
  ${here.length?'在这里　'+here.map(p=>esc(p.name)).join('、'):''}
  ${btn('close','回到棋盘','big gold wide')}`
}
const face=(p,i)=>`<span class="face p${i}">${avatar(p.avatar,44)}</span>`
function list(r,me){
  const g=r.game
  return `<section class="crew"><h3>${sprite('start',24)}同行岛民 <small>${g.players.length} 人</small></h3>
    <div class="crew-list">${g.players.map((p,i)=>{
      const s=r.seats[i],turn=g.turn===i&&g.phase!=='end'
      const mark=p.out?'出局':s.autoplay?'代管':!s.online?'离线':s.bot?'电脑':p.id===me?'我':''
      return btn('ledger',`${face(p,i)}<div class="who"><strong>${esc(p.name)}</strong><small>${JOBS[p.job].name} · ${LAYERS[p.layer]}</small></div><em>${mark}</em>`,'crew-seat '+(turn?'chosen':''),`data-i="${i}"`)
    }).join('')}</div>
    <div class="trail"><div>${btn('logs',sprite('book',22)+'航海日志 '+icon('right',16),'flat')}</div>${g.log.slice(-3).reverse().map(s=>`<p>${esc(s)}</p>`).join('')}</div>
  </section>`
}
const signed=n=>(n>0?'+':'')+short(n)
function balances(p){
  const s=statement(p)
  return `<div class="cash">${sprite('coin',28)}<div><small>现金</small><strong>${short(p.cash)}</strong></div><div><small>月现金流</small><strong class="${s.net>=0?'green':'red'}">${signed(s.net)}</strong></div></div>`
}
const stacks={
  finance:['金融','coin','#1557a2'],side:['副业','work','#077969'],
  business:['企业','invest','#ad4c14'],house:['地产','door','#8045a2'],
  market:['行情','book','#006e91'],partner:['相亲','social','#bd3865'],
  see:['启发','study','#13734a'],risk:['风暴','flag','#67388c'],
  project:['金色项目','star','#98600d']
}
const hints={
  payday:'抽卡后输入月现金流，放弃会错过本次领款。',
  news:'想卖资产选行情，想体验新事件选启发。',
  chance:'选一类看看机会。看完可以不投资，考察费不退。',
  see:'抽一张启发卡，读完后点确认。',risk:'翻牌看看将遇到什么挑战。',
  project:'先看项目，再决定是否投资。',child:'添一个孩子，消耗 2 点精力，每月增加抚养费。',
  partner:'抽取伴侣，家庭收入和支出会一起变化。',give:'可捐总收入的 10%，换一次掷三骰的机会。',
  grace:'选择想去的格子，发薪日除外。',exit:'从出口回到奋斗海域。'
}
function drawPanel(e){
  const chance=e.deck==='chance',news=e.deck==='news'
  const cards=e.choices.filter(a=>a.key!=='skip').map(a=>{
    const [name,art,color]=stacks[chance||news?a.key:e.deck]||[e.title,'chest','#235b84']
    const price=news?'免费抽取':a.detail
    return btn('lifePick',`<strong>${name}</strong><span>${sprite(art,30)}</span><small>${a.disabled||price}</small>`,'deck-back',
      `data-key="${a.key}" style="--deck:${color}" aria-label="抽取${name}卡 ${price}" ${a.disabled?'disabled':''}`)
  }).join('')
  return `<section class="draw-panel"><h3>${chance?'机会格 · 选一类抽牌':news?'行情／启发 · 二选一':e.title+' · 待抽牌'}</h3>
    <p class="landing-tip" role="status">${esc(e.hint||hints[e.deck]||SPACES.find(t=>t.kind===e.deck)?.desc||'点击牌背查看本格事件。')}</p>
    <div class="draw-rack">${cards}</div>
    <p>${chance?'点击牌背支付考察费，投资另计':news?'免费二选一，点击牌背抽取':'点牌背抽取，放弃不扣费'}</p>
    ${btn('lifePick','放弃抽卡，下一位','flat pass-draw','data-key="skip"')}</section>`
}
function moves(g,p){
  const e=g.event,q=g.players[g.turn]
  if(!e)return btn('end','查看人生结算','big gold wide')
  if(g.autoPass)return `<div class="onturn" role="status">${avatar(q.avatar,38)}<div><b>${esc(q.name)} · ${esc(e.title)}</b><p>现金不足，正在自动放弃…</p></div></div>`
  if(g.turn!==g.players.indexOf(p)){
    return `<div class="onturn">${avatar(q.avatar,38)}<div><b>${esc(q.name)} 的回合</b><p>${g.phase==='roll'?'准备行动':esc(e.title)}</p></div></div>`
  }
  if(e.kind==='reveal')return drawPanel(e)
  if(g.phase==='event')return btn('decide',sprite(e.kind==='pay'?'coin':'book',26)+esc(e.title),'big gold wide')
  return `<p class="roll-tip">点骰子前进，停下后按提示选牌。</p><div class="turn-picks">${e.choices.map(a=>btn('lifePick',(a.key.startsWith('dice')?sprite('dice',26):'')+esc(a.label),a.key==='dice1'?'big gold':'small-pick',`data-key="${a.key}" title="${esc(a.detail)}" ${a.disabled?'disabled':''}`)).join('')}</div><p class="rest-note">${esc(e.choices.find(o=>o.key==='rest').detail)}</p>`
}
function wallet(r,me){
  const g=r.game,i=g.players.findIndex(p=>p.id===me),p=g.players[i],s=statement(p),d=DREAMS[p.dream],fast=p.layer==='fast'
  const total=fast?p.cash:s.passive,goal=fast?dreamPrice(g,p,p.dream):Math.max(g.strict?5000:0,s.expense)
  const offers=g.offers.filter(o=>o.to===me||o.from===me)
  return `<aside class="paper life-wallet">
    <div class="turn-box${g.turn===i&&g.phase!=='end'?' my-turn':''}">
      <div class="subhead"><b>${g.phase==='end'?'推演结束':g.turn===i?'轮到你了':'等待行动'}</b><span>${g.dice.length?'上次掷出 '+g.dice.join(' + '):'首发骰 '+g.firstRoll}</span></div>
      ${moves(g,p)}
      ${offers.length?btn('bank','精力交易 · '+offers.length+' 条邀请','flat wide offer-dot'):''}
    </div>
    <div class="account">
      <div class="topline">${face(p,i)}<div class="who"><strong>${esc(p.name)}</strong><small>${JOBS[p.job].name} · ${LAYERS[p.layer]}${p.out?' · 已出局':''}</small></div>
      ${btn('ledger',sprite('ledger',22)+'账本','flat',`data-i="${i}"`)}</div>
      ${balances(p)}
      <div class="stats"><span>${sprite('energy',19)}精力 <b>${p.energy}</b></span><span>${sprite('social',19)}${p.partner?'已婚':'单身'} · ${p.children} 孩</span><span>金翼 ${+p.gold}　银翼 ${p.silver}</span></div>
    </div>
    <div class="wealth">
      <div class="mini-ledger">${rows([['月收入',short(s.income)],['月支出',short(s.expense)],[fast?'项目月收益':'被动收入',short(fast?s.projectIncome:s.passive)],['银行借款',short(s.loan)]])}</div>
      <button type="button" class="progress goal-button" data-do="route" data-id="${fast?'dream':'fast'}" aria-haspopup="dialog">
        <span>${fast?'梦想资金':'自由海域门槛'}<b>${short(total)} ${fast?'/':' / 需超过'} ${short(goal)}</b>${icon('right',14)}</span>
        ${useBar(total,Math.max(1,fast?goal:goal+1))}
      </button>
      <button type="button" class="dream-name" data-do="route" data-id="dream" aria-haspopup="dialog">${sprite('star',20)}<b>${d.name}</b><span>${p.achieved.includes(p.dream)?'已实现':(dreamPrice(g,p,p.dream)/W)+' 万 · '+d.energy+' 精力'}</span></button>
    </div>
    <div class="life-actions">${btn('bank',sprite('chest',22)+'财务管理','flat')}${btn('logs',sprite('book',20)+'日志','flat')}</div>
  </aside>`
}
export function play({room:r,me},sound){
  const g=r.game,p=g.players.find(p=>p.id===me)
  return `<div class="life-shell"><header>
    <div class="brand">${logo}<span>${r.solo?'单人练习':'房间 '+r.code}</span></div>
    <div class="life-time"><b>${g.age} 岁</b>${useBar(g.age-20,40)}<em>60 岁</em><time id="countdown"></time></div>${tool(sound,true)}
    </header>
    <div class="life-layout">${list(r,me)}${board(g,p)}${wallet(r,me)}</div>
    </div>`
}
function amountField(c){
  const f=c.input
  const id='am-'+c.key
  return `<label class="units" for="${id}"><input type="number" inputmode="numeric" id="${id}" aria-label="${esc(c.label)}（${f.unit}）" min="${f.min}" max="${f.max}" step="${f.step}" ${c.disabled?'disabled':''} ${f.claim?'placeholder="请输入月现金流" autofocus':'value="'+f.min+'"'} required>${f.unit}</label>`
}
function eventActions(e){
  const grid=e.kind==='grace'
  const options=e.choices.filter(c=>!c.disabled&&c.key!=='skip'&&!c.key.startsWith('trade'))
  const heading=grid?'选择目的地':e.choices.length===1?'下一步':'请选择操作'
  const transfers=e.choices.filter(c=>c.key.startsWith('trade'))
  const render=c=>{
    const primary=options.length===1&&options[0]===c
    const kind=c.key==='skip'?'pass':primary?'primary':'alternative'
    const text=c.label==='确认'?'确认并继续':c.label
    const detail=c.detail&&!c.input?.claim&&!transfers.includes(c)?`<span>${esc(c.detail)}</span>`:''
    const label=`<b>${esc(text)}</b>${grid?detail:''}${c.disabled?`<em>${esc(c.disabled)}</em>`:icon(primary?'check':'right',19)}`
    const button=btn('lifePick',label,'choice '+kind,`data-key="${c.key}" ${c.disabled?'disabled':''}`)
    if(grid)return button
    const field=c.input&&!c.disabled?amountField(c):''
    return field||detail?`<div class="entry-choice">${detail}${field}${button}</div>`:button
  }
  const actions=e.choices.map(c=>{
    if(!transfers.includes(c))return render(c)
    if(c!==transfers[0])return ''
    return `<details class="transfer-options"><summary>转给其他玩家</summary>
      <p>填入转让费，再选择接收人。对方另付投资款和精力。</p>
      ${transfers.map(render).join('')}</details>`
  })
  return `<section class="event-actions"><h3>${heading}</h3><div class="choices ${grid?'grace-grid':''}">${actions.join('')}</div></section>`
}
export function event(g){
  const e=g.event,p=g.players[g.turn]
  if(g.autoPass){
    const {minimum,shared}=g.autoPass
    return `${title('coin',esc(e.title))}
      <div class="cash-pass" role="status">
        <b>现金不足，自动放弃</b>
        <p>最低需要 ${money(minimum)} 元，手上有 ${money(p.cash)} 元</p>
        <strong>还差 ${money(minimum-p.cash)} 元</strong>
        <p>不扣投资款 · ${shared?'其他玩家继续选牌':'即将交给下一位'}</p>
      </div>`
  }
  return `${title(e.kind==='pay'?'coin':e.kind==='dream'?'star':'book',esc(e.title))}
   ${e.category?`<div class="card-stripe" style="--deck:${stacks[e.deck]?.[2]||'#176287'}">${sprite(stacks[e.deck]?.[1]||'book',24)} ${e.category} ${e.review?'<b>待核对</b>':''}</div>`:''}
   <p class="story">${esc(e.text)}</p>
   ${e.kind==='pay'?'<p class="landing-tip">在下方填入「总收入 − 总支出」的结果，再点确认领取。</p>':''}
   <div class="context"><b>${rings[p.layer]} · ${LAYERS[p.layer]}</b><span>${sprite('coin',20)} 现金 ${short(p.cash)}</span><span>${sprite('energy',20)} 精力 ${p.energy}</span></div>
   ${eventActions(e)}
   ${!['pay','bust','audit','liquidate'].includes(e.kind)?btn('bank','打开财务管理','flat wide bank-link'):''}`
}
export function ledger(g,i){
  const p=g.players[i],j=JOBS[p.job],s=statement(p),fast=p.layer==='fast'
  const cells=(name,c)=>`<section><h3>${name}</h3>${rows(c.map(([k,v])=>[k,typeof v==='number'?money(v):v]))}</section>`
  const income=fast?[['初始现金流',p.base],['信托月收益',s.trustIncome],['项目月收入',s.projectIncome]]:
    [['本人工资',s.salary],['配偶工资',s.spouse],['副业',s.side],['被动收入',s.passive]]
  return `${title('ledger',esc(p.name)+'的账本')}${balances(p)}
    <p class="sheet-sub">${j.name}　${LAYERS[p.layer]}　${p.lost?'失业':'在职'}　精力 ${p.energy}　已休息 ${p.rests} 次</p>
    <div class="columns">${cells('收入',[...income,['总收入',s.income]])}
    ${cells('开销',[...(fast?[['银行利息',s.interest]]:s.costs.filter(([,v])=>v)),['总支出',s.expense]])}</div>
    ${cells('家庭',[['配偶',p.partner?p.partner.name+(p.partner.lost?'（失业）':''):'未婚'],['孩子',p.children+' 人 · 每人每月 '+money(j.child)]])}
    ${cells('资产和收入',[
       ...p.assets.map(a=>[a.id+' '+a.name,`投入 ${short(a.cost)} · 月入 ${short(assetIncome(p,a))}`]),
       ...p.stocks.map(a=>[(a.symbol||'K01')+' 持仓',`${money(a.qty)} 股 · 每股 ${a.price} 元`]),
       ...p.projects.map(a=>[a.name,`投入 ${short(a.cost)} · 月入 ${short(a.income)}`]),
       ['信托本金',p.trust],['信托每月派息',s.trustIncome],['风投待回报',p.venture],
       ...Object.entries(p.funds).map(([k,v])=>[fundName(Number(k)),v]),
       ['累计慈善',donated(p)]])}
    ${cells('负债',[...p.debts.map((v,i)=>[DEBTS[i],v]).filter(([,v])=>v),...p.assets.filter(a=>a.mortgage).map(a=>[a.name+'抵押',a.mortgage]),['银行借款',s.loan],['每月利息',s.interest]])}
    ${p.perks.length?`<section><h3>经历与权益</h3><p>${[...new Set(p.perks.map(c=>c.name))].join('、')}</p></section>`:''}
    ${fast?cells('自由海域目标',[['选择的梦想',DREAMS[p.dream].name],['已实现',p.achieved.map(d=>DREAMS[d].name).join('、')||'暂无'],['当前称号',titles(p).join('、')||'暂无']]):cells('自由海域审核',entryChecks(p,g.strict).map(([t,v])=>[t,v?'已满足':'未满足']))}
  `
}
const cmd=(key,text,index='')=>btn('money',text,'small-pick',`data-cmd="${key}" data-i="${index}"`)
const field=(name,max)=>`<input id="${name}" aria-label="${name==='borrow'?'借款金额':'还款金额'}" type="number" inputmode="numeric" value="${Math.min(1000,max)}" step="1000" min="1000" max="${max}">`
export function bank({room:r,me}){
  const g=r.game,p=g.players.find(p=>p.id===me),s=statement(p)
  const can=g.phase!=='end'&&!g.opening&&!['pay','audit','bust','liquidate'].includes(g.event?.kind)
  const others=g.players.filter(x=>x!==p&&!x.bot&&!x.out)
  const invited=g.offers.filter(o=>o.to===me||o.from===me).map(o=>{
    const from=g.players.find(x=>x.id===o.from),to=g.players.find(x=>x.id===o.to)
    return `<div class="deal"><p>${esc(from.name)} 向 ${esc(to.name)} ${o.energy>0?'出售':'购买'} ${Math.abs(o.energy)} 精力，合计 ${money(o.price)} 元。</p>
      ${o.to===me&&can?btn('reply','接受','small-pick',`data-id="${o.id}" data-yes="1"`):''}
      ${btn('reply',o.to===me?'拒绝':'撤回','flat',`data-id="${o.id}"`)}</div>`
  }).join('')
  const repay=Math.floor(Math.min(p.cash,s.loan)/1000)*1000
  return `${title('chest','财务管理')}${balances(p)}${invited}
    ${g.turn!==g.players.indexOf(p)||!can?'<p class="story">轮到你且常规结算结束后，可以操作借款、还款和资产。</p>':`
     <section><h3>银行贷款</h3><p class="hint">月息 10%，按千元借还。本次最多借 ${money(s.limit)} 元，当前欠款 ${money(s.loan)} 元。</p>
       ${s.limit?`<div class="bank-row">${field('borrow',s.limit)}${cmd('borrow','借入')}</div>`:''}
       ${repay?`<div class="bank-row">${field('repay',repay)}${cmd('repay','还款')}</div>`:''}</section>
     ${p.layer==='fast'?'':`<section><h3>个人负债与资产</h3>
       ${p.debts.map((v,i)=>!v?'':`<div class="bank-row"><span>${DEBTS[i]} · ${money(v)}</span>${v<=p.cash?cmd('clear','结清',i):'<em>现金不足</em>'}</div>`).join('')}
       ${p.assets.map((a,i)=>['side','finance'].includes(a.kind)?`<div class="bank-row"><span>${a.name}</span>${cmd('drop',a.kind==='side'?'退出并取回 '+a.energy+' 精力':'赎回 '+money(a.cost),i)}</div>`:'').join('')}</section>`}
     ${others.length?`<section><h3>精力交易</h3><p class="hint">对方接受后交换。买入或出售的数量与总价由双方协商。</p>
       <div class="bank-row"><select aria-label="交易对象" id="target">${others.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select><select id="direction" aria-label="交易方向"><option value="1">出售</option><option value="-1">购买</option></select></div>
       <div class="bank-row"><label>精力<input id="energy" min="1" type="number" value="1"></label><label>总价<input id="price" min="0" type="number" value="1000"></label>${cmd('offer','发起')}</div></section>`:''}`}
     ${g.phase==='event'&&g.turn===g.players.indexOf(p)?btn('decide','返回当前事件','big gold wide'):''}`
}
export function result({room:r,me}){
  const g=r.game
  return `${title('chest',g.age===60?'六十岁的人生答卷':'本局结束')}
    <p class="story">${g.winners.length?'本局有 '+g.winners.length+' 位玩家达成目标。':'这一次，没有人获得称号。'}</p>
    ${g.players.map(p=>`<div class="finish-person">${avatar(p.avatar,40)}
    <div><b>${esc(p.name)}　${titles(p).join(' · ')||(p.out?'出局':'未获称号')}</b>
    <p>现金 ${short(p.cash)} · 慈善 ${short(donated(p))} · 完成 ${p.achieved.length} 个梦想</p></div></div>`).join('')}
    ${me===r.host?btn('rematch','再来一局','big gold wide'):'<p>等待房主开新局。</p>'}
    ${btn('quit','返回主菜单','flat wide')}`
}
export function help(settings){
  const tips=[
    ['coin','先领钱','总收入减去总支出，填入结果领钱。例如收入 6,000、支出 3,200，就填 2800。输错三次会错过本次领款。'],
    ['flag','认识三大海域','从内圈的奋斗海域出发，找机会、攒资产。停在「遭遇风暴」格会进入最内圈的风暴海域，沿中央通道前进。从对侧驶出后回到奋斗海域。外圈是实现梦想的自由海域。'],
    ['dice','轮到你就点骰子','看点数，等角色跳完。路过发薪日先结算，停下再看本格提示。'],
    ['book','点牌背，或让下一位玩','单张牌通常扣 200 元，以牌背为准。放弃不扣费，也不会获得本格奖励。'],
    ['work','选机会，增加收入',settings?.flatFee?'本局每次考察扣 200 元。投资另付，看完不买也不退考察费。':'金融、副业考察费各 100 元，地产、企业各 500 元。投资另付，考察费不退。'],
    ['social','绿色格免费二选一','选行情，看有没有人收购你的资产。选启发，看看新事件。风暴海域的眼睛格只抽启发卡。'],
    ['energy','照顾好精力','休息一轮恢复 2 点，前两次免费。低于 −2 点会出局。'],
    ['start','如何进入自由海域','在奋斗海域，让被动收入超过总支出，保持精力大于 0，还清银行贷款。'+(settings?.strict?'本局还需被动收入超过 5,000 元。':'')+'轮到你时点「申请驶向自由海域」。'],
    ['star','60 岁结算','留在自由海域并还清银行贷款。完成自己的梦想、累计慈善超过 1,000 万或现金超过 1 亿，都能获得称号。']
  ]
  return title('book','游戏规则')+btn('voice',spoken?'落格语音 · 开':'落格语音 · 关','flat voice-switch',`aria-pressed="${spoken}"`)+`<div class="tips">${tips.map(([img,t,s],i)=>`<section>${sprite(img,27)}<div><h3>${i+1}. ${t}</h3><p>${s}</p></div></section>`).join('')}</div>`+btn('close','知道了','big gold wide')
}
