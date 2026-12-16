import {specialMinimum,options,exchange,payout} from './exchange.mjs'
import {randomInt} from 'node:crypto'
import {JOBS,DREAMS,LAYERS,MAP,SPACES,placeDreams,roomTile,dreamPrice,statement,short,money,fastBase,eligible,step,ageAt,W,diceOptions,titles,DEBTS,fundName} from './public/life-rules.mjs'
import {catalog,packs,costs,categories} from './cards.mjs'

const requireIt=(ok,msg='这项操作当前不可用')=>{if(!ok)throw new Error(msg)}
const d6=()=>randomInt(1,7)
const signed=n=>(n>0?'+':'')+short(n)
const integer=(v,min,max,by=1)=>Number.isSafeInteger(v)&&v>=min&&v<=max&&v%by===0
const current=g=>g.players[g.turn]
const location=(g,p)=>roomTile(g,MAP[p.layer][p.pos])
const drawFee=(g,k)=>g.flatFee?200:costs[k]
const fee=p=>Math.round(statement(p).income/10)
const sign=v=>v===0?'不变':signed(v)
const shuffle=items=>{
  const a=items.map(c=>c.id)
  for(let i=a.length-1;i>0;i--){
    const j=randomInt(i+1)
    ;[a[i],a[j]]=[a[j],a[i]]
  }
  return a
}
const log=(g,s)=>{
  g.log.push(`${g.age} 岁 · ${s}`)
  if(g.log.length>250)g.log.shift()
}
function player(seat) {
  const j=JOBS[seat.job]
  return {...seat,layer:'plain',pos:0,entry:null,cash:j.savings,energy:j.energy,
    debts:[...j.debts],loans:[],raise:0,rent:0,recurring:0,partner:null,children:0,lost:false,
    silver:0,gold:false,rests:0,skip:0,out:false,assets:[],stocks:[],perks:[],
    base:0,projects:[],funds:{},achieved:[],trust:0,venture:0,
    manager:false,insurance:false,advisor:false,trader:false}
}
export function createLife(seats,settings={},now=Date.now(),die=d6) {
  requireIt(seats.length>=2&&seats.length<=6,'需要 2 至 6 位玩家')
  const duration=settings.duration??90
  requireIt([90,105,120].includes(duration),'时长无效')
  const firstRoll=die(),first=(firstRoll-1)%seats.length
  const g={version:2,players:seats.map(s=>{
    requireIt(JOBS[s.job]&&DREAMS[s.dream],'职业或梦想无效')
    return player(s)
  }),decks:Object.fromEntries(Object.entries(packs).map(([k,v])=>[k,shuffle(v)])),
    flatFee:!!settings.flatFee,strict:!!settings.strict,duration,age:20,anchor:now,elapsed:0,phase:'event',
    first,firstRoll,turn:first,mover:first,round:1,log:[],dice:[],path:[],rollId:0,
    event:null,todo:[],winners:[],offers:[],counter:0,opening:true}
  g.dreamSlots=placeDreams(g.players)
  log(g,`开局掷出 ${firstRoll} 点，${current(g).name} 先行。请依次领取初始月现金流。`)
  for(let i=0;i<seats.length;i++)g.todo.push({kind:'pay',who:(first+i)%seats.length,initial:true,tries:0})
  advance(g)
  return g
}
export function elapsedAt(g,now){
  return Math.min(g.duration*60000,g.elapsed+(g.anchor===null?0:Math.max(0,now-g.anchor)))
}
export function clockLife(g,now,running=true) {
  if(g.phase==='end')return false
  const ms=elapsedAt(g,now)
  const age=ageAt(ms,g.duration)
  if(age===g.age&&running===(g.anchor!==null))return false
  g.elapsed=ms
  g.anchor=running?now:null
  if(age!==g.age){
    g.age=age
    log(g,`五年过去了，大家来到 ${age} 岁。`)
    if(age===60)end(g)
  }
  return true
}
function end(g){
  delete g.autoPass
  g.phase='end'
  g.anchor=null
  g.todo=[]
  g.offers=[]
  g.event=null
  g.winners=g.players.filter(p=>titles(p).length).map(p=>p.id)
  log(g,g.age===60?'六十岁，推演结束。':'所有玩家均已出局，推演结束。')
}
function discard(g,id){
  if(id&&catalog[id]){
    const d=g.decks[catalog[id].deck]
    if(!d.includes(id))d.push(id)
  }
}
function reset(g,p){
  for(const item of [...p.assets,...p.perks,...p.projects])discard(g,item.id)
  const {id,name,job,dream,bot,avatar,children,insurance,trust,partner,rests}=p
  const fast=p.layer==='fast'
  Object.assign(p,player({id,name,job,dream,bot,avatar}),{cash:0,children,insurance,trust,partner,rests,skip:fast?0:1})
  if(partner)p.energy+=partner.energy
  g.offers=g.offers.filter(o=>o.from!==id&&o.to!==id)
  g.todo=g.todo.filter(e=>e.who!==g.turn)
  log(g,p.name+' 破产，回到奋斗海域。家庭、保险与信托保留。'+(fast?'':'停一轮。'))
}
function checkEnergy(g,p){
  while(p.energy< -2){
    const side=p.assets.find(a=>a.kind==='side')
    if(!side)break
    sell(g,p,side)
    log(g,p.name+' 放下副业，收回精力。')
  }
  if(p.energy< -2&&!p.out){
    p.out=true
    g.offers=g.offers.filter(o=>o.from!==p.id&&o.to!==p.id)
    log(g,p.name+' 精力低于 −2，退出推演。')
  }
}
const assetValue=a=>a.kind==='side'?0:Math.floor(a.cost/2)
function sell(g,p,a,value=0){
  requireIt(a&&p.assets.includes(a))
  p.assets.splice(p.assets.indexOf(a),1)
  if(a.kind==='side')p.energy+=a.energy
  p.cash+=value
  if(['house','business','side'].includes(a.kind))discard(g,a.id)
}
function settleDebt(g,p){
  const stocks=p.stocks.reduce((n,a)=>n+a.qty*a.price,0)
  if(p.cash>=0)return
  if(!stocks&&!p.assets.some(assetValue)&&!p.projects.length){reset(g,p);return}
  g.todo.unshift({kind:'liquidate',who:g.turn})
}
function settlePosition(g,p,layer,pos,exit=false){
  const t=MAP[layer][pos]
  if(exit){log(g,p.name+' 从对侧出口回到奋斗海域。');return}
  if(t.kind==='gate'){
    p.layer='rough'
    p.entry=pos
    p.pos=pos===6?-1:9
    draw(g,'risk')
  }else if(t.kind==='news')g.todo.unshift({kind:'reveal',who:g.turn,stop:{layer,pos,who:g.turn}})
  else if(t.kind==='marry'&&!p.partner)draw(g,'partner')
  else if(t.kind==='see'||t.kind==='risk')draw(g,t.kind)
  else if(t.kind==='draw')draw(g,'project')
  else if(t.kind==='lose'&&p.lost)log(g,p.name+' 已在求职中，无需再次结算失业。')
  else if(t.kind==='divorce'&&!p.partner)log(g,p.name+' 未婚，不受离婚格影响。')
  else if(t.kind==='fund'&&p.funds[pos])return
  else if(t.kind!=='trust')g.todo.unshift({kind:t.kind,who:g.turn,pos})
}
function travel(g,p,n){
  g.path=[]
  for(let i=0;i<n;i++){
    const s=step(p)
    Object.assign(p,{layer:s.layer,pos:s.pos})
    g.path.push({layer:s.layer,pos:s.pos})
    const t=location(g,p)
    const who=g.turn
    const beforeLanding=g.todo.length
    if(t.kind==='payday')g.todo.push({kind:'pay',who,tries:0})
    if(t.kind==='draw')g.todo.push({kind:'receive',who})
    if(t.kind==='trust'||(t.kind==='fund'&&p.funds[p.pos]))g.todo.push({kind:t.kind,who,pos:p.pos})
    if(i===n-1){
      log(g,`${p.name} 掷出 ${g.dice.join(' + ')}，抵达${s.exit?'奋斗海域入口':t.name}。`)
      const stop={kind:'land',who,layer:p.layer,pos:p.pos,exit:!!s.exit}
      g.todo.splice(beforeLanding,0,{kind:'reveal',who,stop})
    }
  }
}
function draw(g,deck){
  const id=g.decks[deck].shift()
  if(!id){log(g,categories[deck]+'牌已取完。');return}
  const c=catalog[id]
  const list=[]
  for(let n=0;n<(c.group?g.players.length:1);n++){
    const who=(g.turn+n)%g.players.length
    const p=g.players[who]
    if(p.out||p.layer==='fast'&&deck!=='project')continue
    if(c.effect==='sale'&&!p.assets.some(a=>a.kind===c.kind))continue
    list.push({kind:'card',id,who})
  }
  if(c.group)discard(g,id)
  if(!list.length)log(g,c.name+'，无人持有对应资产。')
  g.todo.unshift(...list)
}
function finishTurn(g) {
  g.turn=g.mover
  if(g.opening){g.opening=false}
  else{
    if(!g.tried&&eligible(current(g),g.strict)){
      g.event={kind:'enter',who:g.turn}
      g.phase='event'
      g.tried=true
      return
    }
    do{
      g.mover=(g.mover+1)%g.players.length
      if(g.mover===g.first)g.round++
      g.turn=g.mover
      const p=current(g)
      if(p.out)continue
      if(p.skip){p.skip--;log(g,p.name+' 休整一轮。');continue}
      break
    }while(true)
  }
  g.tried=false
  g.phase='roll'
  g.event=null
}
function advance(g){
  if(g.players.every(p=>p.out))return end(g)
  while(g.todo.length){
    const e=g.todo.shift()
    g.turn=e.who
    const p=current(g)
    if(p.out){if(e.kind==='card')discard(g,e.id);continue}
    if(e.kind==='deck'){draw(g,e.deck);continue}
    if(e.kind==='land'){settlePosition(g,p,e.layer,e.pos,e.exit);continue}
    if(e.kind==='receive'){
      const amount=statement(p).net
      p.cash+=amount
      log(g,p.name+' 自由海域结算 '+signed(amount))
      settleDebt(g,p)
      continue
    }
    if(e.kind==='pay'&&statement(p).net<=0){
      const s=statement(p)
      p.cash+=s.net+s.trustIncome
      log(g,p.name+' 月结 '+signed(s.net+s.trustIncome))
      settleDebt(g,p)
      continue
    }
    g.event=e
    g.phase='event'
    return
  }
  finishTurn(g)
}
const range=(min,max,step=1,unit='元')=>({min,max,step,unit})
const usable=(p,target)=>target&&!target.out&&target!==p
function remainingShares(p,symbol='K01'){return p.stocks.filter(l=>(l.symbol||'K01')===symbol).reduce((n,a)=>n+a.qty,0)}
function problemCount(p) {
  const s=statement(p)
  return Number(p.debts.some(n=>n<0))+Number(s.net!==s.income-s.expense)+Number(p.assets.some(a=>!catalog[a.id]||!Number.isFinite(a.income)))
}
const receivable=(p,c)=>!['gold','manager','insurance','advisor','trader'].includes(c.effect)||!p[c.effect]
export function decision(g){
  if(g.phase==='end')return null
  const p=current(g),s=statement(p)
  const e=g.event||{kind:'roll'}
  const d={kind:e.kind,title:'轮到你了',text:'选择本轮行动。',choices:[]}
  const show=(title,text)=>Object.assign(d,{title,text})
  const add=(key,label,detail='',disabled='',input=null)=>d.choices.push({key,label,detail,disabled:disabled||'',input})
  const skip=(txt='放弃')=>add('skip',txt)
  const cash=n=>n>p.cash?'现金不足':''
  const spend=(n,en)=>cash(n)||(p.energy-en< -2?'精力不足':'')
  const opt=(k,label,n,en=0,detail='')=>add(k,label,detail||`花费 ${short(n)} 元`,spend(n,en))
  const ack=(msg='确认')=>add('ok',msg)
  switch(e.kind){
    case 'reveal':{
      const t=roomTile(g,MAP[e.stop.layer][e.stop.pos])
      const kind=e.stop.exit?'exit':t.kind
      d.deck=({gate:'risk',marry:p.partner?'marry':'partner',draw:'project'})[kind]||kind
      show(e.stop.exit?'驶出风暴':t.name,'点击牌背抽牌')
      if(kind==='dream')d.hint=`实现梦想需要 ${money(dreamPrice(g,p,t.dream))} 元和 ${DREAMS[t.dream].energy} 精力，抽卡费另计。`
      if(kind==='news'){
        add('market','行情','免费抽一张行情卡')
        add('see','启发','免费抽一张启发卡')
      }else if(kind==='chance'){
        for(const deck of Object.keys(costs)){
          const price=drawFee(g,deck)
          add(deck,categories[deck],'扣 '+price+' 元',g.decks[deck].length?cash(price):'已抽完')
          d.choices.at(-1).fee=price
        }
      }else{
        const price=kind==='exit'?0:200
        add('reveal','点击抽牌',price?'扣 '+price+' 元':'免费',cash(price))
        d.choices.at(-1).fee=price
      }
      skip('放弃抽卡，下一位')
      break
    }
    case 'roll':
      if(eligible(p,g.strict))add('enter','申请驶向自由海域','立即领取 '+short(fastBase(p))+' 元')
      for(const n of diceOptions(p))add('dice'+n,`掷 ${n} 粒骰子`,n>=3?'消耗一枚银翅膀':'按点数前进')
      if(p.lost)add('search','自己求职','扣 2 精力，成功再交回 6 点。本轮不前进。',p.energy<0?'精力不足':'')
      if(p.partner?.lost)add('partnerSearch','伴侣求职','扣 2 精力，成功再交回 6 点。本轮不前进。',p.energy<0?'精力不足':'')
      opt('rest','休息一轮',p.rests<2?0:s.expense,0,(p.rests<2?`剩 ${2-p.rests} 次免费`:'花费 '+short(s.expense)+' 元')+' · 恢复 2 精力')
      break
    case 'pay':
      show(e.initial?'开局领款':'发薪日',`报出月现金流。总收入 ${money(s.income)}，总支出 ${money(s.expense)}。还可尝试 ${3-e.tries} 次。`)
      add('claim','确认领取','填入总收入减总支出的金额。','',{unit:'元',claim:true,min:0,max:1e12,step:1})
      skip('放弃本次领款')
      break
    case 'payday':
      show('补充精力','正好停在发薪日，可用总收入的 10% 恢复精力。')
      opt('recharge','掷一骰补充',fee(p))
      skip('不补充');break
    case 'give':
      show('奋斗海域 · 慈善','捐出总收入的 10%，可获得一枚银翅膀。')
      opt('give','捐款',fee(p));skip();break
    case 'chance':
      show('考察机会','先支付考察费再看牌。放弃购买也不退考察费。')
      for(const [deck,n] of Object.entries(costs))opt(deck,categories[deck],drawFee(g,deck))
      skip('本次不考察');break
    case 'news':
      show('行情与启发','任选一种，免考察费。')
      add('market','查看行情','寻找资产交易机会');add('see','抽启发卡','学习技能或参加活动');skip();break
    case 'child':
      show('家庭添丁',`增加一名孩子，每月支出增加 ${money(JOBS[p.job].child)} 元，扣 2 精力。`)
      ack('更新家庭账本');break
    case 'marry':
      show('结婚纪念日','付总收入的 10%，恢复 2 精力。')
      opt('marry','一起庆祝',fee(p));skip('这次不过');break
    case 'split':case 'divorce':
      show(p.partner?'离婚':'失恋',p.partner?`移除伴侣收支和 ${p.partner.energy} 精力，保留孩子。${e.kind==='divorce'?'手头现金清零。':''}`:'消耗 2 精力。')
      ack();break
    case 'lose':
      show('失业',`支付 ${money(s.expense)} 元，暂停工资和税金，获得 6 精力。下回合可以求职。`);ack();break
    case 'grace':
      show('幸运降临','任选奋斗海域或风暴海域的一处地点，立即执行。不能选发薪日或重复触发幸运降临。')
      for(const t of SPACES.filter(t=>t.layer!=='fast'&&!['payday','grace'].includes(t.kind)))add(t.layer+t.i,t.name,LAYERS[t.layer]+' · '+(t.i+1))
      break
    case 'enter':
      show('可以驶向自由海域了','已满足全部条件。现在进入会立即领取 '+short(fastBase(p))+' 元。')
      add('enter','现在进入');skip('暂留奋斗海域');break
    case 'trust':{
      const max=Math.floor(p.cash/(110*W))*100
      show('资产信托','自有现金投资，手续费 10%，月收益 1%。离婚、破产都保留。')
      add('trust','设立信托','500 万起，每档 100 万',s.loan?'请先还清银行贷款':max<500?'现金不足':'',range(500,max,100,'万元'))
      skip();break
    }
    case 'fund':{
      const more=!!p.funds[e.pos]
      show(fundName(e.pos),more?'追加捐赠，每次消耗 10 精力。':'首次捐 20 万和 10 精力，获得一枚银翅膀。')
      add('fund',more?'追加捐赠':'发起慈善',more?'按万元填写':'20 万元',spend(more?W:20*W,10),more?range(1,Math.floor(p.cash/W),1,'万元'):null)
      skip();break
    }
    case 'dream':{
      const id=roomTile(g,MAP.fast[e.pos]).dream,price=dreamPrice(g,p,id),dream=DREAMS[id]
      show(dream.name,(p.dream===id?'这是你选择的梦想。':'其他梦想也可以实现。')+(price>dream.cost?'已有玩家实现，现金价格翻倍。':''))
      add('dream','实现梦想',`${money(price)} 元 · ${dream.energy} 精力`,p.achieved.includes(id)?'已经实现':s.loan?'请先还清银行贷款':cash(price)||(p.energy<dream.energy?'精力不足':''))
      skip();break
    }
    case 'vc':case 'return':case 'project':
      show(e.kind==='vc'?'风险投资':e.kind==='return'?'风投回报':'项目机会','可以免费抽取一张项目卡，自主决定是否投资。')
      if(e.kind==='vc')for(const n of [100,500,1000])opt('vc'+n,`投资 ${n} 万`,n*W,0,'正好停在对面回报格才能兑现')
      if(e.kind==='return'&&p.venture)add('return','掷三骰兑现','三骰点数总和 × '+short(p.venture)+' 元')
      add('project','抽取项目');skip();break
    case 'audit':
      show('税务稽查',p.advisor?'财务顾问豁免本次罚款。':`系统核对报表，发现 ${problemCount(p)} 处差错，每处罚 100 万。`)
      ack('完成核查');break
    case 'bust':show('破产','清空流动资金和普通资产，保留家庭、保险和信托。');ack('回到奋斗海域');break
    case 'liquidate':
      show('资金不足','还差 '+money(-p.cash)+' 元。按成本的一半变现资产，不足时破产。')
      p.assets.forEach((a,i)=>{if(assetValue(a))add('sell'+i,'变卖'+a.name,'收回 '+short(assetValue(a))+' 元')})
      p.projects.forEach((a,i)=>add('release'+i,'变卖'+a.name,'收回 '+short(assetValue(a))+' 元'))
      if(p.stocks.length)add('liquidStock','变卖全部股票','按买入成本的 50% 收回')
      break
    case 'trade':
      show('机会转让',`${g.players[e.seller].name} 邀请你接手${catalog[e.id].name}，转让费 ${money(e.price)} 元。`)
      purchase(d,p,catalog[e.id],add,e.price);skip('谢绝，退回原玩家');break
    case 'card':{
      const c=catalog[e.id]
      d.deck=c.deck
      d.review=c.review
      d.sample=!!c.sample
      d.category=categories[c.deck]+' · '+(c.code||c.id)
      show(c.name,c.desc||'')
      if(options(c,p,add)){
        if(c.effect==='special'||c.quote||c.prices||['M08','M22'].includes(c.code))skip('放弃')
        break
      }
      if(c.deck==='partner'){
        d.text=`每月工资 ${money(c.salary)} 元，生活支出 ${money(c.expense)} 元，精力 +${c.energy}。`
        ack('登记婚配');break
      }
      if(c.deck==='risk'){ack('处理风暴事件');break}
      if(c.deck==='see'){
        add('learn','获得启发',`费用 ${short(c.cost)} 元 · 精力 ${sign(-c.energy)}`,receivable(p,c)?spend(c.cost,c.energy):'已经拥有')
      }else if(c.effect==='stock'){
        const max=Math.floor(p.cash/(100*c.price))*100,own=remainingShares(p,c.symbol)
        d.text=`每股 ${c.price} 元。持有 ${money(own)} 股，按 100 股的整数倍交易。全桌依次选择。历史价格 ${c.history||'5–30'} 元。`
        add('buyStock','买入','扣 1 精力',spend(100*c.price,1),range(100,max,100,'股'))
        add('sellStock','卖出','不扣精力',own>=100?'':own?'不足 100 股':'没有持股',range(100,own,100,'股'))
      }else if(c.effect==='sale'){
        d.text='市场报价已扣除抵押贷款。'
        p.assets.forEach((a,i)=>{if(a.kind===c.kind)add('sale'+i,'出售'+a.name,'收回 '+short(saleValue(c,a))+' 元')})
      }else{
        purchase(d,p,c,add)
        if(costs[c.deck])g.players.forEach((q,i)=>{
          if(usable(p,q)&&q.layer!=='fast')add('trade'+i,'转给 '+q.name,'协商转让费，买方另付投入和精力。','',range(0,Math.max(0,q.cash)))
        })
      }
      skip('放弃这张牌')
      break
    }
    default:throw new Error('未知事件 '+e.kind)
  }
  return d
}
// Only drawn investments expire. Trade responses and market decisions stay manual.
export function cashPass(g){
  if(g.event?.kind!=='card')return
  const c=catalog[g.event.id],p=current(g)
  if(!costs[c.deck]&&c.deck!=='project')return
  const minimum=c.effect==='stock'?100*c.price:c.effect==='special'?specialMinimum(c.code):c.cost
  if(!(minimum>p.cash))return
  const {choices}=decision(g)
  if(!choices.some(a=>['buy','buyStock','special'].includes(a.key)&&a.disabled==='现金不足'))return
  if(choices.some(a=>a.key==='sellStock'&&!a.disabled))return
  return {minimum,shared:g.todo.some(e=>e.kind==='card'&&e.id===c.id)}
}
function saleValue(c,a){return Math.round((a.cost+a.mortgage)*c.factor)-a.mortgage}
function purchase(d,p,c,add,price=0){
  if(c.unit){
    const max=Math.floor((p.cash-price)/c.cost)
    d.text+=` 每份 ${money(c.cost)} 元，月收入 ${money(c.income)} 元。`
    add('buy','购买',c.code==='G01'?'每份 100 克':'按份购买',max<1?'现金不足':'',range(1,max,1,'份'))
    return
  }
  if(c.units){
    const max=Math.min(c.units,Math.floor((p.cash-price)/c.cost),Math.floor((p.energy+2)/c.energy))
    d.text+=` 每台 ${money(c.cost)} 元，月被动收入 +${money(c.income)} 元，消耗 ${c.energy} 精力。限购 ${c.units} 台。`
    add('buy','确认投资',`每台 ${short(c.cost)} 元`,max>0?'':p.cash<price+c.cost?'现金不足':'精力不足',range(1,max,1,'台'))
    return
  }
  d.text+=` 投入 ${money(c.cost)} 元，${c.deck==='side'?'副业':'被动'}收入每月 +${money(c.income)} 元，精力 ${sign(-c.energy)}。`
  if(c.mortgage)d.text+=` 抵押负债 ${money(c.mortgage)} 元。`
  add('buy','确认投资',`合计 ${money(price+c.cost)} 元`,p.cash<price+c.cost?'现金不足':p.energy-c.energy< -2?'精力不足':'')
}

function applyRisk(g,p,c){
  let applies=true
  switch(c.effect){
    case 'rent': if(!p.debts[0])p.rent+=1000;else applies=false;break
    case 'partner':
      if(p.partner&&!p.partner.lost){p.partner.lost=true;p.energy+=6}else applies=false
      break
    case 'medical': if(!p.insurance)p.cash-=5000;else applies=false;break
    case 'suit':if(p.assets.some(a=>a.kind==='business')){p.cash-=3000;p.energy--}else applies=false;break
    case 'rate': p.loans.forEach(a=>a.rate+=2);applies=p.loans.length>0;break
    case 'repair':p.cash-=2000;break
    case 'family':if(p.children)p.energy-=2;else applies=false;break
    case 'tired':p.energy--;break
  }
  if(!applies){log(g,p.name+' 不受影响。');discard(g,c.id)}
  else p.perks.push({id:c.id,name:c.name})
}
function executeCard(g,p,e,k,n,die){
  const c=catalog[e.id]
  if(k==='skip'){
    if(e.kind==='trade')g.todo.unshift({kind:'card',id:e.id,who:e.seller})
    else discard(g,e.id)
    return
  }
  if(['market','read','special'].includes(c.effect)){
    const roll=exchange(c,p,k,n,die,(a,v)=>sell(g,p,a,v))
    if(roll)log(g,p.name+' 掷出 '+roll+' 点')
    discard(g,c.id)
    return
  }
  if(k.startsWith('trade')){
    g.todo.unshift({kind:'trade',who:Number(k.slice(5)),seller:g.turn,id:e.id,price:n})
  }else if(k==='buy'){
    const price=e.price||0
    if(price)g.players[e.seller].cash+=price
    const units=c.units||c.unit?n:1
    p.cash-=c.cost*units+price
    p.energy-=c.energy*units
    const asset={id:c.id,code:c.code,layout:c.layout,kind:c.deck,cost:c.cost*units,income:c.income*units,energy:c.energy*units,
      mortgage:c.mortgage*units,units,name:c.units||c.unit?c.name+' × '+units:c.name}
    if(c.bet){
      const roll=die(),amount=payout(c,roll)
      log(g,p.name+' 掷出 '+roll+' 点，项目回款 '+money(amount))
      p.cash+=amount
      discard(g,c.id)
    }else if(c.deck==='project')p.projects.push(asset)
    else p.assets.push(asset)
    if(c.deck==='finance')discard(g,c.id)
  }else if(k==='learn'){
    p.cash-=c.cost
    p.energy-=c.energy
    if(c.effect==='raise')p.raise+=4000
    else if(c.effect!=='rest')p[c.effect]=true
    p.perks.push({id:c.id,name:c.name})
  }else if(k==='buyStock'){
    p.stocks.push({symbol:c.symbol||'K01',qty:n,price:c.price})
    p.cash-=n*c.price
    p.energy--
  }else if(k==='sellStock'){
    let qty=n
    while(qty){
      const lot=p.stocks.find(l=>(l.symbol||'K01')===(c.symbol||'K01')),sold=Math.min(lot.qty,qty)
      p.cash+=sold*c.price+(p.trader?Math.max(0,c.price-lot.price)*sold*.2:0)
      qty-=sold
      lot.qty-=sold
      if(!lot.qty)p.stocks.splice(p.stocks.indexOf(lot),1)
    }
  }else if(k.startsWith('sale')){
    const a=p.assets[Number(k.slice(4))]
    sell(g,p,a,saleValue(c,a))
  }else if(c.deck==='partner'){
    p.partner={id:c.id,name:c.name,expense:c.expense,salary:c.salary,energy:c.energy,lost:false}
    p.energy+=c.energy
  }else if(c.deck==='risk')applyRisk(g,p,c)
}
// The same authoritative validation covers bots and human choices. Discard a
// rejected transaction by keeping the previous room snapshot on the server.
export function actLife(g,a,die=d6){
  requireIt(g.phase!=='end'&&a,'对局已结束')
  const p=current(g),s=statement(p)
  if(a.type==='money')return finance(g,p,a,s)
  const e=g.event||{kind:'roll'}
  const k=a.key,n=a.amount
  const choice=decision(g).choices.find(x=>x.key===k)
  requireIt(a.type==='pick'&&choice&&!choice.disabled,choice?.disabled||'当前无法执行，请重新选择')
  if(choice.input){
    const {min,max,step}=choice.input
    requireIt(integer(n,min,max,step),'金额或份数超出范围')
  }
  const before=p.cash,energy=p.energy
  let label=(e.id?catalog[e.id].name+' · ':'')+choice.label
  if(g.autoPass&&k==='skip'){
    label=catalog[e.id].name+' · 现金不足，自动放弃'
    delete g.autoPass
  }
  if(e.kind==='card'||e.kind==='trade')executeCard(g,p,e,k,n,die)
  else if(e.kind==='reveal'){
    const t=roomTile(g,MAP[e.stop.layer][e.stop.pos])
    if(k==='skip'){
      // Passed squares have resolved. Discard pending effects of this landing.
      g.todo=[]
      g.tried=true
    }else{
      p.cash-=choice.fee??0
      if(t.kind==='chance'||t.kind==='news'||t.kind==='project'){
        const deck=t.kind==='project'?'project':k
        label='抽取'+categories[deck]+'牌'
        g.todo.push({kind:'deck',deck,who:g.turn})
      }else g.todo.push(e.stop)
    }
  }
  else if(k==='enter'){
    p.base=fastBase(p)
    p.layer='fast';p.pos=0;p.cash+=statement(p).net
    label='进入自由海域，领取首笔现金流'
    g.todo.unshift({kind:'trust',who:g.turn,pos:0})
  }else if(e.kind==='roll'){
    if(k.startsWith('dice')){
      const count=Number(k.at(-1))
      if(count>=3)p.silver--
      g.dice=Array.from({length:count},()=>die())
      g.rollId++
      g.departure={id:p.id,layer:p.layer,pos:p.pos,entry:p.entry}
      travel(g,p,g.dice.reduce((x,y)=>x+y,0))
      label=''
    }else if(k==='rest'){
      if(p.rests++>=2)p.cash-=s.expense
      p.energy+=2
    }else{
      const roll=die()
      p.energy-=2
      const found=roll>3&&p.energy>=6
      if(found){
        p.energy-=6
        if(k==='search')p.lost=false
        else p.partner.lost=false
      }
      label+=`掷出 ${roll} 点，${found?'复职成功':roll>3?'无法交回 6 精力':'未找到工作'}`
    }
  }else if(e.kind==='pay'){
    if(k==='claim'&&n!==s.net){
      e.tries++
      log(g,p.name+' 报出的月现金流不正确。')
      if(e.tries<3)return
      label='三次未核对成功，本次未领取'
    }else if(k==='claim')p.cash+=s.net
    p.cash+=s.trustIncome
  }else if(k!=='skip'){
    switch(e.kind){
      case 'payday':p.cash-=fee(p);p.energy+=die();break
      case 'give':p.cash-=fee(p);p.silver++;break
      case 'chance':p.cash-=drawFee(g,k);draw(g,k);break
      case 'news':draw(g,k);break
      case 'child':p.energy-=2;p.children++;break
      case 'marry':p.cash-=fee(p);p.energy+=2;break
      case 'split':case 'divorce':
        if(p.partner){
          if(e.kind==='divorce')p.cash=0
          p.energy-=p.partner.energy
          discard(g,p.partner.id)
          p.partner=null
        }else if(e.kind==='split')p.energy-=2
        break
      case 'lose':p.cash-=s.expense;p.lost=true;p.energy+=6;break
      case 'grace':{
        const t=SPACES.find(t=>t.layer+t.i===k)
        p.layer=t.layer;p.pos=t.i
        settlePosition(g,p,t.layer,t.i)
        break
      }
      case 'trust':p.cash-=n*11000;p.trust+=n*W;break
      case 'fund':{
        const amount=p.funds[e.pos]?n*W:20*W
        if(!p.funds[e.pos])p.silver++
        p.funds[e.pos]=(p.funds[e.pos]||0)+amount
        p.cash-=amount;p.energy-=10
        break
      }
      case 'dream':{
        const id=roomTile(g,MAP.fast[e.pos]).dream
        p.cash-=dreamPrice(g,p,id)
        p.energy-=DREAMS[id].energy
        p.achieved.push(id)
        label+=' · '+DREAMS[id].name
        break
      }
      case 'vc':case 'return':case 'project':
        if(k==='project')draw(g,'project')
        else if(k==='return'){
          const rolls=[die(),die(),die()]
          p.cash+=p.venture*rolls.reduce((v,x)=>v+x,0)
          p.venture=0
          label+=' '+rolls.join(' + ')
        }else{
          const amount=Number(k.slice(2))*W
          p.venture+=amount;p.cash-=amount
        }
        break
      case 'audit':{
        const fine=p.advisor?0:problemCount(p)*100*W
        if(fine>p.cash)reset(g,p)
        else p.cash-=fine
        break
      }
      case 'bust':reset(g,p);break
      case 'liquidate':
        if(k==='liquidStock'){
          p.cash+=p.stocks.reduce((r,l)=>r+l.qty*l.price/2,0)
          p.stocks=[]
        }else if(k.startsWith('release')){
          const a=p.projects.splice(Number(k.slice(7)),1)[0]
          p.cash+=assetValue(a)
          discard(g,a.id)
        }else{
          const a=p.assets[Number(k.slice(4))]
          sell(g,p,a,assetValue(a))
        }
        break
    }
  }
  if(label)log(g,p.name+' · '+label+(before!==p.cash?'，现金 '+signed(p.cash-before):'')+(p.energy!==energy?'，精力 '+signed(p.energy-energy):''))
  checkEnergy(g,p)
  if(!p.out)settleDebt(g,p)
  advance(g)
}

function finance(g,p,a,s){
  const n=a.amount
  requireIt(!g.opening&&!['pay','liquidate','audit','bust'].includes(g.event?.kind),'请先完成本次结算')
  if(a.cmd==='borrow'){
    requireIt(integer(n,1000,s.limit,1000),'借款须按千元计，且不超过当前月现金流的 10 倍')
    p.cash+=n
    p.loans.push({principal:n,rate:10})
    log(g,p.name+' 银行借款 '+short(n)+' 元。')
  }else if(a.cmd==='repay'){
    requireIt(integer(n,1000,Math.min(p.cash,s.loan),1000),'请按千元还款，不能超过现金和欠款')
    p.cash-=n
    let left=n
    while(left){
      const loan=p.loans[0],part=Math.min(left,loan.principal)
      left-=part;loan.principal-=part
      if(!loan.principal)p.loans.shift()
    }
    log(g,p.name+' 还清银行本金 '+short(n)+' 元。')
  }else if(a.cmd==='clear'){
    const i=a.index
    requireIt(integer(i,0,3)&&p.debts[i]>0&&p.cash>=p.debts[i]&&p.layer!=='fast','现金不足或无该笔欠款')
    p.cash-=p.debts[i];p.debts[i]=0
    log(g,p.name+' 结清'+DEBTS[i]+'。')
  }else if(a.cmd==='drop'){
    const item=p.assets[a.index]
    requireIt(Number.isInteger(a.index)&&item&&['finance','side'].includes(item.kind)&&p.layer!=='fast')
    sell(g,p,item,item.kind==='finance'?item.cost:0)
    log(g,p.name+' 退出'+item.name+'。')
  }else if(a.cmd==='offer'){
    const to=g.players.find(q=>q.id===a.to)
    requireIt(usable(p,to)&&!to.bot&&integer(n,0,1000000000)&&integer(a.energy,-1000,1000)&&a.energy,'请选择玩家、精力和价格')
    requireIt(!g.offers.some(o=>o.from===p.id),'已有待处理的邀请')
    g.offers.push({id:++g.counter,from:p.id,to:to.id,energy:a.energy,price:n})
    log(g,p.name+' 向 '+to.name+' 发起精力交易。')
  }else throw new Error('未知账本操作')
}
export function offerReply(g,id,action){
  const o=g.offers.find(t=>t.id===action.id)
  requireIt(g.phase!=='end'&&o&&(o.to===id||o.from===id&&!action.accept),'邀请已失效')
  if(action.accept){
    requireIt(!g.opening&&!['pay','liquidate','audit','bust'].includes(g.event?.kind),'请等待当前结算完成')
    const seller=g.players.find(p=>p.id===(o.energy>0?o.from:o.to))
    const buyer=g.players.find(p=>p.id===(o.energy>0?o.to:o.from))
    requireIt(!seller.out&&!buyer.out&&seller.energy>=Math.abs(o.energy)&&buyer.cash>=o.price,'精力或现金不足')
    seller.energy-=Math.abs(o.energy);buyer.energy+=Math.abs(o.energy)
    seller.cash+=o.price;buyer.cash-=o.price
    log(g,`${seller.name} 转给 ${buyer.name} ${Math.abs(o.energy)} 精力，收到 ${short(o.price)} 元。`)
  }
  g.offers=g.offers.filter(t=>t.id!==o.id)
}

// Saved logs contain rendered sentences. Translate only system text, leaving
// the original save, player names and messages intact.
const legacyTerms={
  '平流出口':'奋斗海域入口','进逆流':'遭遇风暴','逆流牌':'风暴卡','逆流卡':'风暴卡',
  '执行逆流':'处理风暴事件','接受觉察':'获得启发','觉察牌':'启发卡',
  '觉察自身力量，走出迷茫':'发现自己的力量，走出迷茫',
  '内在觉察，提升自身力量':'向内探索，提升自身力量',
  '觉察自己的言语与行为':'留意自己的言行',
  '平流层':LAYERS.plain,'逆流层':LAYERS.rough,'顺流层':LAYERS.fast,
  '平流':LAYERS.plain,'逆流':LAYERS.rough,'顺流':LAYERS.fast,
  '觉察':'启发','恩典':'幸运降临','结算日':'发薪日'
}
const oldTerms=new RegExp(Object.keys(legacyTerms).join('|'),'g')
function readableLog(line,players){
  const start=line.indexOf(' · ')+3
  const name=players.find(p=>line.startsWith(p.name+' ',start))?.name
  const offset=name?start+name.length:0
  const text=line.slice(offset)
  if(text.includes(' 发起精力交易。')||text.includes(' 精力，收到 ')||text.includes(' 先行。'))return line
  return line.slice(0,offset)+text.replace(oldTerms,word=>legacyTerms[word])
}

export function lifeView(g,now){
  const {decks,todo,event,anchor,motionUntil=0,...safe}=g
  return {...safe,log:g.log.map(line=>readableLog(line,g.players)),motionMs:g.phase==='end'?0:Math.max(0,motionUntil-now),elapsed:elapsedAt(g,now),event:decision(g)}
}
export function lifeBot(g){
  const p=current(g),s=statement(p)
  const d=decision(g),list=d.choices.filter(c=>!c.disabled)
  const pick=(key,amount)=>({type:'pick',key,amount})
  const keys=list.map(x=>x.key)
  const prefer=(...order)=>order.find(k=>keys.includes(k))
  let k
  if(d.kind==='reveal')k=prefer('reveal','market','side','skip')
  else if(d.kind==='roll'){
    if(s.loan>=1000&&p.cash>=1000)return {type:'money',cmd:'repay',amount:Math.floor(Math.min(s.loan,p.cash)/1000)*1000}
    k=prefer('enter',p.energy<=1?'rest':'',p.energy>=8?'search':'',p.energy>=8?'partnerSearch':'','dice4','dice3','dice2','dice1')
  }else if(d.kind==='pay')return pick('claim',s.net)
  else if(d.kind==='grace')k=p.energy<4?'plain2':'plain1'
  else if(d.kind==='chance')k=p.energy<=1?'finance':p.cash<8000?'side':prefer('business','house','finance')
  else if(d.kind==='news')k='see'
  else if(d.kind==='trust')k='skip'
  else if(d.kind==='card'||d.kind==='trade'){
    const c=catalog[g.event.id]
    if(c.cost&&p.cash<c.cost&&p.cash+s.limit>=c.cost&&c.deck==='business'&&c.energy<p.energy&&d.kind==='card'){
      return {type:'money',cmd:'borrow',amount:Math.ceil((c.cost-p.cash)/1000)*1000}
    }
    k=prefer('ok','apply','sellStock',p.energy>1||c.energy<0?'buy':'',p.energy>=2||c.energy<0?'learn':'','skip')
  }else if(d.kind==='dream') k=p.dream===roomTile(g,MAP.fast[g.event.pos]).dream?prefer('dream','skip'):'skip'
  else k=prefer('apply','return','project','ok','enter','recharge','marry','give','fund')
  const c=list.find(x=>x.key===k)??list[0]
  return pick(c.key,c.input?.min)
}
