// All balances are whole yuan. W is a display / data-entry unit, never a second ledger.
export const W = 10000
export const JOBS = [
  ['客服', 6000,10000,5,1000,1000,0,0,1500,0,600,100, [0,0,20000,20000]],
  ['护士', 5000,10000,4,1000,1000,0,0,1000,0,600,100, [0,0,20000,20000]],
  ['产品经理', 10000,10000,4,2000,2000,200,0,4000,0,1200,100, [0,0,40000,20000]],
  ['财务', 12000,10000,4,3000,2000,300,4000,0,800,600,100, [400000,40000,20000,20000]],
  ['HR', 8000,10000,4,2000,1000,100,2000,0,800,300,100, [200000,40000,10000,20000]],
  ['行政秘书', 6000,10000,4,1000,1000,0,0,1800,0,600,100, [0,0,20000,20000]],
  ['中学教师', 8000,10000,4,2000,2000,100,2000,0,1000,300,100, [200000,50000,10000,20000]],
  ['咨询师', 8000,10000,4,2000,2000,100,2000,0,0,300,200, [200000,0,10000,40000]],
  ['销售经理', 11000,5000,3,1000,2000,200,2000,0,1000,1200,200, [200000,50000,40000,40000]],
  ['IT工程师', 22000,5000,3,4000,5000,500,0,6000,3000,1800,300, [0,150000,60000,60000]],
  ['律师', 15000,10000,3,3000,3000,300,4500,0,2000,300,100, [450000,100000,10000,20000]],
  ['医生', 20000,10000,3,3000,6000,500,5000,0,2000,900,100, [500000,100000,30000,20000]]
].map(([name,salary,savings,energy,child,living,tax,home,rent,car,credit,other,debts])=>{
  const payments=[home,car,credit,other]
  const expense=living+tax+rent+payments.reduce((a,b)=>a+b,0)
  return {name,salary,savings,energy,child,living,tax,rent,payments,debts,expense,net:salary-expense}
})
export const DEBTS=['自住房','汽车','信用卡','其他负债']
export const DREAMS=[
  ['畅销书作家',0,120],['灵魂伴侣',100,120],['影响十亿人',20,50],['创办杂志',3000,40],
  ['万人演讲会',500,40],['创办博物馆',500,50],['探索外太空',10000,100],
  ['海边咖啡馆',500,50],['培养孩子',100,100],['共建庄园',1000,30],['自传电影',1000,30],
  ['明星晚餐',500,20],['私人海岛',1000,50],['环球旅行',100,30]
].map(([name,cost,energy],id)=>({name,cost:cost*W,energy,id}))
export const LAYERS={plain:'奋斗海域',rough:'风暴海域',fast:'自由海域'}
const specs={
  give:['慈善','social','可捐总收入的 10%，获得一枚银翅膀。'],
  chance:['机会','invest','选金融、副业、地产或企业，按牌背标价支付考察费。可放弃。'],
  news:['行情／启发','book','停在这里可免费抽取一张行情卡或一张启发卡，两者只能选一。'],
  payday:['发薪日','coin','经过或停下领取月现金流。停下还可以付总收入的 10% 掷一骰补精力。'],
  gate:['遭遇风暴','flag','停在这里进入风暴海域，先抽风暴卡，下次从内侧通道前进，从对侧回到奋斗海域。'],
  marry:['结婚','social','初次婚配并入伴侣收支与精力。再次到访可过纪念日。'],
  child:['生子','life','每次都增加一名孩子，扣 2 精力。每月的抚养费按职业报表计算。'],
  see:['启发','study','抽一张启发卡，有些机会全桌都可参加。'],
  risk:['风暴','flag','抽一张风暴卡，按家庭和资产状况处理。'],
  lose:['失业','work','付月支出，失去工资并免税，精力加 6。下次可选择求职。'],
  grace:['幸运降临','luck','在奋斗海域或风暴海域任选一格并执行，不能选择发薪日或幸运降临。'],
  split:['心碎','social','离婚移除配偶的工资、支出与精力。单身失恋扣 2 精力。'],
  trust:['信托','chest','经过或停下可用自有资金购买。500 万起，每档 100 万，手续费 10%，月收益 1%。'],
  project:['项目','work','可免费抽项目卡，选择是否投资。'],
  vc:['风投','invest','选择 100 万、500 万或 1,000 万投资，停在对面的回报格结算。也可抽项目。'],
  return:['回报','invest','持有风投时掷三骰，点数和乘本金。也可抽项目。'],
  audit:['稽查','ledger','核查报表，每处错误罚 100 万元，不可借款支付。'],
  draw:['领款','coin','经过或停下自动领月现金流，正好停下再抽项目。'],
  fund:['基金','social','首次停下可捐 20 万与 10 精力，得一枚银翅膀。以后路过或停下都可追加。'],
  bust:['破产','door','清空现金与普通资产，保留家庭、保险和信托，回到奋斗海域。'],
  divorce:['离婚','social','已婚者失去现金和伴侣，保留信托。单身不受影响。']
}
function tile(kind){
  if(typeof kind==='number'){
    const d=DREAMS[kind]
    return {kind:'dream',dream:kind,name:d.name,icon:'star',desc:`${d.cost/W} 万元 · ${d.energy} 精力。他人先买时金额翻倍。`}
  }
  const [name,icon,desc]=specs[kind]
  return {kind,name,icon,desc}
}
export const MAP={
  plain:['give','news','payday','gate','marry','news','payday','news','child','gate','payday','news'].flatMap(k=>[tile(k),tile('chance')]),
  rough:['see','risk','see','lose','grace','split','see','risk','see'].map(tile),
  fast:['trust',0,'project',1,'vc',2,'project',3,'audit',4,'project',5,'draw','fund','project',6,
    'bust',7,'project',8,'return',9,'project',10,'divorce',11,'project',12,'draw','fund','project',13].map(tile)
}
export const SPACES=Object.entries(MAP).flatMap(([layer,cells])=>cells.map((t,i)=>({...t,layer,i})))
export function step({layer,pos,entry}) {
  if(layer==='rough'){
    const n=pos+(entry===6?1:-1)
    if(n<0||n>8)return {layer:'plain',pos:entry===6?18:6,exit:true}
    return {layer,pos:n,entry}
  }
  return {layer,pos:(pos+1)%MAP[layer].length}
}
export const money=n=>n.toLocaleString('zh-CN')
export const short=n=>Math.abs(n)>=10000&&n%100===0?money(n/W)+'万':money(n)
export const sum=(xs,fn)=>xs.reduce((v,x)=>v+fn(x),0)
export const assetIncome=(p,a)=>a.kind==='business'&&p.manager?Math.round(a.income*1.5):a.income
export function statement(p){
  const j=JOBS[p.job]
  const salary=p.lost?0:j.salary+p.raise
  const spouse=p.partner&&!p.partner.lost?p.partner.salary:0
  const side=sum(p.assets.filter(a=>a.kind==='side'),a=>a.income)
  const passive=sum(p.assets.filter(a=>a.kind!=='side'),a=>assetIncome(p,a))
  const loan=sum(p.loans,a=>a.principal)
  const interest=sum(p.loans,a=>Math.round(a.principal*a.rate/100))
  const costs=[['本人生活费',j.living],['配偶生活费',p.partner?.expense||0],['子女抚养费',p.children*j.child],['税金',p.lost?0:j.tax],
    ['房租',j.rent+p.rent],...DEBTS.map((d,i)=>[d+'月供',p.debts[i]?j.payments[i]:0]),['银行利息',interest],['保险与其他',p.recurring]]
  const fast=p.layer==='fast'
  const trustIncome=p.trust/100
  const projectIncome=sum(p.projects,a=>a.income)
  const income=fast?p.base+projectIncome+trustIncome:salary+spouse+side+passive
  const expense=fast?interest:sum(costs,c=>c[1])
  const net=income-expense
  const limit=Math.max(0,Math.floor(net/100)*1000)
  return {salary,spouse,side,passive,loan,interest,costs,trustIncome,projectIncome,income,expense,net,limit}
}
export function dreamPrice(g,p,id){
  return DREAMS[id].cost*(g.players.some(q=>q!==p&&q.achieved.includes(id))?2:1)
}
export function entryChecks(p,strict){
  const s=statement(p)
  return [['处于奋斗海域',p.layer==='plain'],['被动收入超过月支出',s.passive>s.expense],
    ...(strict?[['被动收入超过 5,000',s.passive>5000]]:[]),['精力大于 0',p.energy>0],['无银行贷款',!s.loan]]
}
export const eligible=(p,strict)=>!p.out&&entryChecks(p,strict).every(([,ok])=>ok)
export const fastBase=p=>Math.round(statement(p).passive/1000)*100000
export const donated=p=>sum(Object.values(p.funds),v=>v)
export const titles=p=>p.out||p.layer!=='fast'||statement(p).loan?[]:
  [...(p.achieved.includes(p.dream)?['梦想家']:[]),...(donated(p)>1000*W?['慈善家']:[]),...(p.cash>10000*W?['创富家']:[])]
export const diceOptions=p=>[1,...(p.gold||p.layer==='fast'?[2]:[]),...(p.silver?[3]:[]),...(p.gold&&p.silver?[4]:[])]
export const ageAt=(ms,duration)=>Math.min(60,20+5*Math.floor(ms/(duration*60000/8)))
export const fundName=i=>i===13?'港湾基金':'海风基金'
