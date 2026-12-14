import {logo,die,icon} from './art.mjs'
import {avatar,sprite} from './sprites.mjs'
import {esc,btn,tool,title,useBar,rows,lobby as waiting} from './views.mjs'
import {JOBS,DREAMS,LAYERS,MAP,SPACES,DEBTS,statement,entryChecks,titles,money,short,assetIncome,donated,W,fundName} from './life-rules.mjs'

export const lobby=(room,sound)=>waiting(room,sound,JOBS,DREAMS)
const names=['橘猫','白兔','小熊','青蛙','企鹅','小鸭','小马']
const sel=(k,v)=>k===v?' selected':''
const selection=(options,k)=>options.map((o,i)=>`<option value="${i}"${sel(k,i)}>${o.name}</option>`).join('')
export function preview(job,dream){
  const j=JOBS[job],d=DREAMS[dream]
  return `<div class="career-summary">
    <p>${sprite('coin',22)}存款 <b>${money(j.savings)}</b> ${sprite('energy',20)}精力 <b>${j.energy}</b></p>
    ${rows([['月薪',money(j.salary)],['月支出',money(j.expense)],['月现金流',money(j.net)],['每孩月支出',money(j.child)]])}
  </div><div class="target-summary">${sprite('star',22)}<b>${d.name}</b><span>${money(d.cost/W)} 万元 · ${d.energy} 精力</span></div>`
}
export function setup(mode,d,code=''){
  const heading={join:'加入房间',create:'创建房间',solo:'单人练习',update:'修改角色'}[mode]
  const button={join:'加入好友房',create:'创建好友房',solo:'开始练习',update:'保存角色'}[mode]
  return `${title(mode==='join'?'door':mode==='solo'?'bot':'flag',heading)}
  <form id="player-form" class="life-form">
    <div class="identity"><label class="field">昵称<input name="name" maxlength="12" autocomplete="off" value="${esc(d.name)}" required></label>
      ${mode==='join'?`<label class="field">房间号<input name="code" placeholder="6 位数字" value="${esc(code)}" autocomplete="off" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required></label>`:''}</div>
    <div class="faces">${names.map((n,i)=>btn('face',avatar(i,43),d.avatar===i?'picked':'',`data-i="${i}" title="${n}" aria-pressed="${d.avatar===i}" aria-label="${n}"`)).join('')}</div>
    <div class="selects"><label>选择职业 ${btn('drawJob',icon('retry',14)+'随机','flat')}<select name="job">${selection(JOBS,d.job)}</select></label>
      <label>选择梦想<select name="dream">${selection(DREAMS,d.dream)}</select></label></div>
    <div id="start-preview">${preview(d.job,d.dream)}</div>
    ${['solo','create'].includes(mode)?`<div class="selects"><label>推演时长<select name="duration">${[90,105,120].map(n=>`<option value="${n}">${n} 分钟</option>`).join('')}</select></label><label>顺流条件<select name="strict"><option value="0">标准门槛</option><option value="1">追加 5,000 门槛</option></select></label></div><p class="hint" id="gate-help">在平流层，被动收入超过支出、没有银行贷款且精力为正时可进入顺流。</p>`:''}
    <button type="submit" class="big gold wide">${button} ${icon('right')}</button>
    ${mode==='solo'?'<p class="caption">与两位电脑玩家一同出发，20 岁开始，60 岁结算。</p>':''}
  </form>`
}
function xy(t){
  if(t.layer==='rough')return [[5,3],[4,3],[4,4],[4,5],[5,5],[6,5],[6,6],[6,7],[5,7]][t.i]
  const fast=t.layer==='fast',d=fast?8:6,left=fast?1:2
  const k=(t.i+(fast?4:21))%(4*d)
  if(k<d)return [left+k,left]
  if(k<2*d)return [left+d,left+k-d]
  if(k<3*d)return [left+3*d-k,left+d]
  return [left,left+4*d-k]
}
function occupied(p,t){
  if(p.out)return false
  if(p.layer==='rough'&&(p.pos===-1||p.pos===9))return t.layer==='plain'&&p.entry===t.i
  return t.layer===p.layer&&t.i===p.pos
}
const tiny={marry:'婚姻',news:'行情',gate:'逆流',payday:'结算',vc:'风投',give:'慈善',draw:'领款'}
const dreamTag=['作家','伴侣','影响力','杂志','演讲','博物馆','太空','咖啡馆','育儿','庄园','电影','晚餐','海岛','旅行']
function board(g,self){
  const tiles=SPACES.map((t,index)=>{
    const [x,y]=xy(t),own=t.dream===self.dream
    const here=g.players.map((p,i)=>occupied(p,t)?`<span class="pin p${i} ${g.turn===i?'active':''}">${avatar(p.avatar,38)}</span>`:'').filter(Boolean)
    const name=t.kind==='dream'?dreamTag[t.dream]:tiny[t.kind]||t.name
    const label=LAYERS[t.layer]+' · '+t.name+(own?' · 你的梦想':'')
    return btn('space',`<span class="cell-art ${here.length>=3?'crowd':''}">${here.join('')||sprite(t.icon,30)}</span><b>${name}</b>${own?'<i></i>':''}`,
      'space '+t.layer+' s-'+t.kind+(own?' marked':'')+(occupied(self,t)?' self':'')+(occupied(g.players[g.turn],t)?' current':''),
      `title="${label}" aria-label="${label}" data-cell="${t.layer}${t.i}" data-i="${index}" style="grid-column:${x};grid-row:${y}"`)
  }).join('')
  return `<section class="chart"><div class="sea-board" aria-label="三层棋盘">${tiles}
    <div class="dice-cloud">${g.dice.map(die).join('')}</div>
    </div><div class="chart-key"><span>平流层</span><span>逆流层</span><span>顺流层</span><span>我的梦想</span></div></section>`
}
export function tile(g,i){
  const t=SPACES[i],here=g.players.filter(p=>occupied(p,t))
  return `${title(t.icon,t.name)}<div class="context">${LAYERS[t.layer]} · 第 ${t.i+1} 格</div><p class="story">${t.desc}</p>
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
      return btn('ledger',`${face(p,i)}<div class="who"><strong>${esc(p.name)}</strong><small>${JOBS[p.job].name} · ${LAYERS[p.layer].slice(0,2)}</small></div><em>${mark}</em>`,'crew-seat '+(turn?'chosen':''),`data-i="${i}"`)
    }).join('')}</div>
    <div class="trail"><div>${btn('logs',sprite('book',22)+'航海日志 '+icon('right',16),'flat')}</div>${g.log.slice(-3).reverse().map(s=>`<p>${esc(s)}</p>`).join('')}</div>
  </section>`
}
const signed=n=>(n>0?'+':'')+short(n)
function balances(p){
  const s=statement(p)
  return `<div class="cash">${sprite('coin',28)}<div><small>现金</small><strong>${short(p.cash)}</strong></div><div><small>月现金流</small><strong class="${s.net>=0?'green':'red'}">${signed(s.net)}</strong></div></div>`
}
function moves(g,p){
  const e=g.event,q=g.players[g.turn]
  if(!e)return btn('end','查看人生结算','big gold wide')
  if(g.turn!==g.players.indexOf(p)){
    return `<div class="onturn">${avatar(q.avatar,38)}<div><b>${esc(q.name)} 的回合</b><p>${g.phase==='roll'?'准备行动':esc(e.title)}</p></div></div>`
  }
  if(g.phase==='event')return btn('decide',sprite(e.kind==='pay'?'coin':'book',26)+esc(e.title),'big gold wide')
  return `<div class="turn-picks">${e.choices.map(a=>btn('lifePick',(a.key.startsWith('dice')?sprite('dice',26):'')+esc(a.label),a.key==='dice1'?'big gold':'small-pick',`data-key="${a.key}" title="${esc(a.detail)}" ${a.disabled?'disabled':''}`)).join('')}</div><p class="rest-note">${esc(e.choices.find(o=>o.key==='rest').detail)}</p>`
}
function wallet(r,me){
  const g=r.game,i=g.players.findIndex(p=>p.id===me),p=g.players[i],s=statement(p),d=DREAMS[p.dream],fast=p.layer==='fast'
  const total=fast?p.cash:s.passive,goal=fast?d.cost:Math.max(g.strict?5000:0,s.expense)
  const offers=g.offers.filter(o=>o.to===me||o.from===me)
  return `<aside class="paper life-wallet">
    <div class="turn-box">
      <div class="subhead">${g.phase==='end'?'推演结束':g.turn===i?'轮到你了':'等待行动'}<span>${g.dice.length?'上次掷出 '+g.dice.join(' + '):'首发骰 '+g.firstRoll}</span></div>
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
      <div class="progress"><label>${fast?'梦想资金':'顺流门槛'}<b>${short(total)} ${fast?'/':' / 需超过'} ${short(goal)}</b></label>${useBar(total,Math.max(1,goal))}</div>
      <div class="dream-name">${sprite('star',20)}<b>${d.name}</b><span>${p.achieved.includes(p.dream)?'已实现':(d.cost/W)+' 万 · '+d.energy+' 精力'}</span></div>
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
  return `<label class="units" for="${id}"><input type="number" inputmode="numeric" id="${id}" min="${f.min}" max="${f.max}" step="${f.step}" ${c.disabled?'disabled':''} ${f.claim?'placeholder="请输入月现金流" autofocus':'value="'+f.min+'"'} required>${f.unit}</label>`
}
export function event(g){
  const e=g.event,p=g.players[g.turn]
  return `${title(e.kind==='pay'?'coin':e.kind==='dream'?'star':'book',esc(e.title))}
   ${e.category?`<div class="card-kind">${e.category} · ${e.sample?'示例牌':'海岛补充牌'}</div>`:''}
   <p class="story">${esc(e.text)}</p>
   <div class="context"><b>${LAYERS[p.layer]}</b><span>${sprite('coin',20)} ${short(p.cash)}</span><span>${sprite('energy',20)} ${p.energy}</span></div>
   <div class="choices ${e.kind==='grace'?'grace-grid':''}">${e.choices.map(c=>{
     const label=`<b>${esc(c.label)}${c.disabled?'<em> · '+esc(c.disabled)+'</em>':''}</b>${c.detail?'<span>'+esc(c.detail)+'</span>':''}${icon('right',17)}`
     const b=btn('lifePick',label,'choice',`data-key="${c.key}" ${c.disabled?'disabled':''}`)
     return c.input&&!c.disabled?`<div class="entry-choice">${amountField(c)}${b}</div>`:b
   }).join('')}</div>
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
       ...p.stocks.map(a=>['K01 持仓',`${money(a.qty)} 股 · 每股 ${a.price} 元`]),
       ...p.projects.map(a=>[a.name,`投入 ${short(a.cost)} · 月入 ${short(a.income)}`]),
       ['信托本金',p.trust],['信托每月派息',s.trustIncome],['风投待回报',p.venture],
       ...Object.entries(p.funds).map(([k,v])=>[fundName(Number(k)),v]),
       ['累计慈善',donated(p)]])}
    ${cells('负债',[...p.debts.map((v,i)=>[DEBTS[i],v]).filter(([,v])=>v),...p.assets.filter(a=>a.mortgage).map(a=>[a.name+'抵押',a.mortgage]),['银行借款',s.loan],['每月利息',s.interest]])}
    ${p.perks.length?`<section><h3>经历与权益</h3><p>${[...new Set(p.perks.map(c=>c.name))].join('、')}</p></section>`:''}
    ${fast?cells('顺流目标',[['选择的梦想',DREAMS[p.dream].name],['已实现',p.achieved.map(d=>DREAMS[d].name).join('、')||'暂无'],['当前称号',titles(p).join('、')||'暂无']]):cells('顺流审核',entryChecks(p,g.strict).map(([t,v])=>[t,v?'已满足':'未满足']))}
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
export function help(){
  const tips=[
    ['dice','从 20 岁走到 60 岁','开局选职业和梦想，掷骰数座位定首发。先依次输入月现金流领款，之后轮流掷骰顺时针走。每五年响三声，60 岁统一结算。'],
    ['coin','平流层 · 收支','经过或停在结算日时，输入总收入减总支出，三次错误或放弃会错过领款。负现金流必须支付。正好停下才能花总收入的 10% 掷一骰补精力。'],
    ['work','机会与借贷','金融和副业考察费 100 元，企业和地产 500 元。行情或觉察免费。银行以千元借还，额度为月现金流的十倍，月息 10%。点财务管理可借还或退出副业。'],
    ['energy','精力和翅膀','精力低于 −2 出局。休息一轮恢复 2 点，前两次免费，以后付月支出。捐总收入 10% 可获银翅膀，一次掷三骰。金翅膀使移动多一骰，可叠加。'],
    ['social','家庭与逆流','婚配后合并收支，生子扣 2 精力并增加抚养费。停进逆流入口就抽牌，从另一端返回。求职花 2 精力且跳过移动，掷到 4 以上并能交回 6 点才复职。'],
    ['start','如何进入顺流','位于平流层，被动收入严格超过支出，精力为正，且无银行借款。严格房间还要求被动收入超过 5,000。申请后被动收入取整到千位再乘 100，立即领一次。'],
    ['chest','顺流层 · 资产','可选一骰或两骰。经过领款格自动收钱，停下再抽项目。信托 500 万起，手续费 10%，月收益 1%。破产回平流时保留家庭、保险与信托。'],
    ['star','三种称号','终局在顺流且无银行贷款。停在自选梦想使用自有资金和精力完成，获得梦想家。慈善累计超过 1,000 万获得慈善家，现金超过 1 亿获得创富家。可兼得。']
  ]
  return title('book','玩法说明')+`<div class="tips">${tips.map(([img,t,s])=>`<section>${sprite(img,27)}<div><h3>${t}</h3><p>${s}</p></div></section>`).join('')}</div>`+btn('close','知道了','big gold wide')
}
