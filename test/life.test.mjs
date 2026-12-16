import test from 'node:test'
import assert from 'node:assert/strict'
import {createLife,actLife,lifeBot,decision,lifeView,clockLife,offerReply} from '../life.mjs'
import {eligible,statement,titles,W,MAP,DREAMS,diceOptions,JOBS,roomTile,dreamPrice} from '../public/life-rules.mjs'
import {catalog} from '../cards.mjs'
const seats=Array.from({length:6},(_,i)=>({name:'甲乙丙丁戊己'[i],id:String(i),job:i,avatar:i,dream:i}))
const pick=(g,key,amount,roll=1)=>actLife(g,{type:'pick',key,amount},()=>roll)
const move=(g,roll=1)=>pick(g,'dice1',undefined,roll)
const init=()=>createLife(seats.slice(0,2),{},0,()=>1)
function table(){
  const g=init()
  pick(g,'claim',2800)
  pick(g,'claim',2300)
  return g
}
function event(g,kind,attrs={}){
  Object.assign(g,{phase:'event',event:{kind,who:0,...attrs},turn:0,mover:0,todo:[],tried:false})
}
test('首发、三次核对失败、初始存款和月度领取相互独立',()=>{
  const g=init()
  for(let i=0;i<3;i++)pick(g,'claim',6000)
  assert.equal(g.players[0].cash,10000)
  pick(g,'claim',2300)
  assert.equal(g.players[1].cash,12300)
  assert.equal(g.turn,0)
  move(g,5)
  pick(g,'claim',2800)
  assert.equal(g.event.kind,'reveal')
  pick(g,'side')
  assert.equal(g.event.kind,'card')
  assert.equal(g.players[0].cash,12700)
})
test('经过与停留有别。银金翅膀叠加，补充始终只有一骰',()=>{
  const g=table(),p=g.players[0]
  p.gold=true;p.silver=1
  assert.deepEqual(diceOptions(p),[1,2,3,4])
  pick(g,'dice4',undefined,1);pick(g,'reveal')
  assert.equal(p.silver,0)
  pick(g,'claim',2800)
  pick(g,'recharge',undefined,6)
  assert.equal(p.cash,14800)
  assert.equal(p.energy,11)
})
test('负债阈值、还款与按千取整。账户原有债务不阻挡自由海域',()=>{
  const g=table(),p=g.players[0]
  p.assets.push({kind:'business',income:3200})
  assert.ok(!eligible(p,false))
  p.assets[0].income=3400
  assert.ok(eligible(p,false)&&!eligible(p,true))
  actLife(g,{type:'money',cmd:'borrow',amount:10000})
  assert.equal(statement(p).interest,1000)
  assert.throws(()=>actLife(g,{type:'money',cmd:'borrow',amount:1500}))
  assert.ok(!eligible(p,false))
  actLife(g,{type:'money',cmd:'repay',amount:10000})
  p.assets[0].income=6500
  pick(g,'enter')
  assert.equal(p.base,700000)
  assert.equal(p.cash,712800)
  assert.equal(p.layer,'fast')
})
test('风暴海域入口抽风暴卡，反向穿行，幸运降临不能选择发薪日',()=>{
  const g=table(),p=g.players[0]
  g.decks.risk=['R06']
  move(g,6);pick(g,'claim',2800);pick(g,'reveal')
  assert.equal(g.event.id,'R06')
  pick(g,'ok')
  assert.equal(p.pos,-1)
  assert.equal(p.layer,'rough')
  pick(g,'rest')
  move(g,5);pick(g,'reveal')
  assert.equal(g.event.kind,'grace')
  assert.throws(()=>pick(g,'plain4'))
  pick(g,'plain3')
  assert.equal(p.pos,3)
  assert.equal(g.event.kind,'chance')
})
test('失业付款在税金扣减前，求职不移动且须有 6 精力交回',()=>{
  const g=table(),p=g.players[0]
  p.job=2
  event(g,'lose');pick(g,'ok')
  assert.equal(p.cash,5300)
  assert.equal(statement(p).net,-7300)
  pick(g,'rest')
  p.energy=7
  pick(g,'search',undefined,5)
  assert.ok(p.lost)
  assert.equal(p.pos,0)
  pick(g,'rest')
  p.energy=8
  pick(g,'search',undefined,4)
  assert.ok(!p.lost)
  assert.equal(p.energy,0)
})
test('婚配、纪念日与抚养支出。离婚保留孩子',()=>{
  const g=table(),p=g.players[0]
  event(g,'card',{id:'B01'});pick(g,'ok')
  assert.equal(statement(p).net,11800)
  event(g,'marry');pick(g,'marry')
  assert.equal(p.cash,10700)
  event(g,'child');pick(g,'ok')
  event(g,'split');pick(g,'ok')
  assert.equal(p.children,1)
  assert.equal(p.energy,5)
  assert.equal(statement(p).net,1800)
})
test('精力透支恰好两点仍可行动，低于下限出局，末人出局结束',()=>{
  const g=table(),p=g.players[0]
  p.energy=0
  event(g,'child');pick(g,'ok')
  assert.equal(p.energy,-2)
  assert.equal(p.out,false)
  event(g,'split');pick(g,'ok')
  assert.equal(p.out,true)
  g.players[1].energy=-2
  g.players[1].pos=15
  move(g);pick(g,'reveal');pick(g,'ok')
  assert.equal(g.phase,'end')
})
test('副业可随时退出，金融牌归底，交易只按整手',()=>{
  const g=table(),p=g.players[0]
  g.decks.side=['P01']
  move(g);pick(g,'side');pick(g,'buy')
  assert.equal(statement(p).side,3000)
  assert.equal(statement(p).passive,0)
  assert.equal(p.energy,2)
  pick(g,'rest')
  actLife(g,{type:'money',cmd:'drop',index:0})
  assert.equal(p.energy,5)
  assert.deepEqual(g.decks.side,['P01'])
  g.decks.finance=['F01']
  move(g,2);pick(g,'finance')
  assert.throws(()=>pick(g,'buyStock',101))
  pick(g,'buyStock',100)
  assert.equal(p.energy,4)
  assert.equal(g.turn,1)
  pick(g,'skip')
  assert.deepEqual(g.decks.finance,['F01'])
  event(g,'card',{id:'M03'});pick(g,'sellStock',100)
  assert.equal(p.stocks.length,0)
  assert.equal(p.energy,4)
})
test('转售须买方确认并支付两项费用，精力交易不可重放',()=>{
  const g=table(),[p,q]=g.players
  actLife(g,{type:'money',cmd:'offer',energy:2,amount:1000,to:'1'})
  offerReply(g,'1',{id:1,accept:true})
  assert.throws(()=>offerReply(g,'1',{id:1,accept:true}))
  assert.equal(q.energy,6)
  event(g,'card',{id:'C01'})
  pick(g,'trade1',800)
  assert.equal(g.turn,1)
  pick(g,'buy')
  assert.equal(q.cash,4500)
  assert.equal(p.cash,14600)
  assert.equal(statement(q).passive,1200)
})
test('信托隔离、自由海域现金流与回到奋斗海域后的单独派息',()=>{
  const g=table(),p=g.players[0]
  p.layer='fast';p.cash=600*W
  event(g,'trust');pick(g,'trust',500)
  assert.equal(p.cash,50*W)
  assert.equal(statement(p).net,5*W)
  event(g,'bust');pick(g,'ok')
  assert.equal(p.layer,'plain')
  assert.equal(p.trust,500*W)
  event(g,'pay',{tries:0});pick(g,'claim',2800)
  assert.equal(p.cash,52800)
  assert.equal(statement(p).passive,0)
})
test('风投三骰，梦想加倍，慈善和现金称号均以严格大于为准',()=>{
  const g=table(),[p,q]=g.players
  p.layer='fast';p.energy=150;p.cash=1000*W
  event(g,'vc');pick(g,'vc100')
  event(g,'return');pick(g,'return',undefined,5)
  assert.equal(p.cash,2400*W)
  q.achieved=[1];p.dream=1
  event(g,'dream',{pos:3});pick(g,'dream')
  assert.equal(p.cash,2200*W)
  p.funds[13]=1000*W;p.cash=10000*W
  assert.deepEqual(titles(p),['梦想家'])
  p.funds[13]++;p.cash++
  assert.equal(titles(p).length,3)
  assert.notEqual(g.phase,'end')
  clockLife(g,90*60000)
  assert.equal(g.phase,'end')
  assert.deepEqual(g.winners,['0'])
  assert.throws(()=>pick(g,'rest'))
})
test('全牌库与全部格子都可显示、执行、持久化',()=>{
  const jobs=[]
  for(const [layer,tiles] of Object.entries(MAP)){
    tiles.forEach((t,pos)=>jobs.push({layer,pos,kind:t.kind}))
  }
  for(const c of Object.values(catalog))jobs.push({layer:c.deck==='project'?'fast':'plain',pos:0,kind:'card',id:c.id})
  for(const item of jobs){
    const g=table(),p=g.players[0]
    Object.assign(p,{cash:1e9,energy:500,partner:{salary:8000,expense:1000,energy:2},...item,id:'0'})
    if(['gate','risk','see','draw'].includes(item.kind))continue
    event(g,item.kind,{pos:item.pos,id:item.id})
    for(const c of decision(g).choices.filter(c=>!c.disabled)){
      const copy=structuredClone(g)
      pick(copy,c.key,c.input?.min)
      assert.ok(copy.players.every(q=>Number.isFinite(q.cash)&&Number.isFinite(q.energy)))
    }
  }
})
test('2 至 6 名电脑模拟完整时间，客户端看不到未来牌序',()=>{
  for(let n=2;n<=6;n++){
    const g=createLife(seats.slice(0,n),{},0)
    for(let i=0;i<900&&g.phase!=='end';i++){
      clockLife(g,i*6000)
      if(g.phase!=='end')actLife(g,lifeBot(g))
    }
    clockLife(g,5400000)
    assert.equal(g.phase,'end')
    assert.ok(!Object.hasOwn(lifeView(g,5400000),'decks'))
    assert.ok(g.players.every(p=>Number.isFinite(p.cash)&&DREAMS[p.dream]))
  }
})

test('售水机按台数合并入账，转让费只收一次，稽查与房产精力按样牌计算',()=>{
  const g=table(),p=g.players[0],seller=g.players[1]
  p.cash=100000;p.energy=7
  const before=seller.cash
  event(g,'trade',{seller:1,price:1000,id:'C06'})
  assert.throws(()=>pick(g,'buy',4))
  pick(g,'buy',3)
  assert.deepEqual([p.cash,p.energy,statement(p).passive,seller.cash],[9000,-2,9000,before+1000])
  event(g,'audit')
  assert.match(decision(g).text,/0 处差错/)
  event(g,'card',{id:'1-1-1'})
  p.cash=30000;p.energy=3
  pick(g,'buy')
  assert.equal(p.energy,1)
  assert.equal(p.assets.at(-1).mortgage,470000)
})

test('274 张新牌，未点牌不扣款，机会收费一次，绿色格免费二选一',()=>{
  const g=table(),p=g.players[0]
  assert.equal(new Set(Object.values(g.decks).flat()).size,274)
  const first=g.decks.business[0],cash=p.cash
  move(g)
  assert.equal(g.decks.business[0],first)
  assert.equal(p.cash,cash)
  assert.throws(()=>pick(g,'market'))
  pick(g,'business')
  assert.equal(g.event.id,first)
  assert.equal(p.cash,cash-500)
  assert.throws(()=>pick(g,'business'))
  const h=table(),id=h.decks.market[0]
  move(h,2)
  assert.deepEqual(decision(h).choices.map(x=>x.key),['market','see','skip'])
  const other=structuredClone(h),see=other.decks.see[0]
  pick(other,'see')
  assert.equal(other.event.id,see)
  assert.equal(other.decks.market[0],id)
  assert.equal(other.players[0].cash,cash)
  assert.throws(()=>pick(other,'market'))
  assert.equal(h.decks.market[0],id)
  pick(h,'market')
  assert.equal(h.event.id,id)
  assert.equal(h.players[0].cash,cash)
})
test('四个共用格均可选择，风暴海域的眼睛格只抽启发卡，统一考察费仅用于机会',()=>{
  for(const pos of [2,10,14,22]){
    const g=table()
    g.players[0].pos=pos-1
    move(g)
    assert.deepEqual(decision(g).choices.map(c=>c.key),['market','see','skip'])
  }
  const g=table()
  Object.assign(g.players[0],{layer:'rough',entry:6,pos:-1})
  move(g)
  assert.equal(decision(g).deck,'see')
  assert.throws(()=>pick(g,'market'))
  const id=g.decks.see[0]
  pick(g,'reveal')
  assert.equal(g.event.id,id)
  const h=table(),cash=h.players[0].cash
  h.flatFee=true
  move(h)
  pick(h,'business')
  assert.equal(h.players[0].cash,cash-200)
})
test('发薪日放弃免费换人，抽取只扣一次 200 元',()=>{
  const g=table(),p=g.players[0],cash=p.cash
  move(g,4)
  const h=structuredClone(g)
  assert.equal(decision(g).choices[0].detail,'扣 200 元')
  pick(g,'skip')
  assert.equal(g.turn,1)
  assert.equal(g.phase,'roll')
  assert.equal(p.cash,cash)
  assert.equal(g.todo.length,0)
  pick(h,'reveal')
  assert.equal(h.players[0].cash,cash-200)
  assert.equal(h.event.kind,'pay')
  assert.throws(()=>pick(h,'reveal'))
})

test('每个职业都能领款，失业免税、育儿支出和还债月供取自职业报表',()=>{
  for(const j of JOBS){
    const g=createLife([{...seats[0],job:j.id},seats[1]],{},0,()=>1)
    const p=g.players[0]
    assert.equal(statement(p).net,j.net)
    pick(g,'claim',j.net)
    assert.equal(p.cash,j.savings+j.net)
    p.lost=true
    assert.equal(statement(p).net,j.tax-j.expense)
    p.lost=false
    p.children=2
    assert.equal(statement(p).expense,j.expense+2*j.child)
    p.debts.fill(0)
    assert.equal(statement(p).expense,j.living+j.tax+j.rent+2*j.child)
  }
})

test('六人梦想冲突和同选不丢格，存档恢复后落格、报价、购买及称号一致',()=>{
  const ids=[14,14,28,1,15,0]
  const g=JSON.parse(JSON.stringify(createLife(seats.map((s,i)=>({...s,dream:ids[i]})),{},0,()=>1)))
  assert.equal(new Set(g.dreamSlots).size,14)
  for(const id of ids)assert.ok(g.dreamSlots.includes(id))
  for(const s of seats)pick(g,'skip')
  const p=g.players[0],d=DREAMS[14]
  const pos=MAP.fast.findIndex(t=>roomTile(g,t).dream===14)
  Object.assign(p,{pos:pos-1,layer:'fast',energy:d.energy+10,cash:d.cost+200})
  move(g,1)
  assert.equal(decision(g).title,d.name)
  assert.match(decision(g).hint,/300,000 元和 40 精力/)
  pick(g,'reveal')
  assert.equal(decision(g).title,d.name)
  assert.equal(lifeBot(g).key,'dream')
  pick(g,'dream')
  assert.equal(p.cash,0)
  assert.equal(p.energy,10)
  assert.ok(titles(p).includes('梦想家'))
  assert.equal(dreamPrice(g,g.players[1],14),2*d.cost)
  assert.equal(roomTile({},MAP.fast[pos]).dream,MAP.fast[pos].dream)
})
