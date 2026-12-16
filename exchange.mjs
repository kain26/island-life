const symbol=lot=>lot.symbol||'K01'
export const specialMinimum=code=>code==='X02'?1000:code==='FX'?5000:0
export function options(c,p,add){
  if(c.effect==='read'){
    add('ok','阅读完成','待复核，仅展示，不调整账本')
    return true
  }
  if(c.effect==='special'){
    const ipo=c.code==='X02',fx=c.code==='FX'
    const disabled=ipo||fx?p.cash<specialMinimum(c.code)?'现金不足':fx&&p.energy<=-2?'精力不足':'':p.insurance?'已有保险':''
    add('special',ipo?'认购并掷骰':fx?'交易并掷骰':'投保','',disabled,ipo?{min:100,max:Math.min(1000,Math.floor(p.cash/1000)*100),step:100,unit:'股'}:null)
    return true
  }
  if(c.effect!=='market')return false
  if(c.quote||c.code==='M22'){
    p.assets.forEach((a,i)=>{
      const price=c.quote?.[a.layout]??(c.code==='M22'&&a.code==='G01'?50000*(a.units||1):null)
      if(price!=null)add('sale'+i,'卖出 '+a.name,'扣除抵押后 '+(price-a.mortgage)+' 元')
    })
  }else if(c.prices||c.code==='M08'){
    p.stocks.forEach((l,i)=>add('lot'+i,'卖出 '+symbol(l)+' × '+l.qty,'收回 '+l.qty*(c.prices?.[symbol(l)]??3*l.price)+' 元'))
  }else add('apply','执行行情')
  return true
}
export function exchange(c,p,k,n,die,sell){
  if(c.effect==='read')return
  if(c.effect==='special'){
    if(c.code==='B01'){p.insurance=true;p.recurring+=1000;return}
    const roll=die()
    if(c.code==='FX'){p.energy--;p.cash+=(roll===6?50000:0)-5000}
    else p.cash+=n*10*(roll-1)
    return roll
  }
  if(k.startsWith('lot')){
    const [l]=p.stocks.splice(Number(k.slice(3)),1)
    p.cash+=l.qty*(c.prices?.[symbol(l)]??3*l.price)
  }else if(k.startsWith('sale')){
    const a=p.assets[Number(k.slice(4))]
    sell(a,(c.quote?.[a.layout]??50000*(a.units||1))-a.mortgage)
  }else{
    for(const a of [...p.assets]){
      if(c.rent?.[a.layout])a.income+=c.rent[a.layout]
      if(c.code==='M10'&&a.code==='R14')sell(a,100000)
      if(c.code==='M20'&&a.code==='WY01')sell(a,0)
      if(c.code==='M18'&&a.code==='WY01')a.income+=200*a.units
      if(a.code==='Z01'&&['M11','M16'].includes(c.code))a.income+=(c.code==='M11'?100:-100)*a.units
    }
    if(c.code==='M14')for(const l of p.stocks){l.qty/=2;l.price*=2}
    if(c.code==='M24')for(const l of p.loans)l.rate=5
  }
}
export function payout(c,d){
  if(c.code==='L13')return c.cost*d
  if(['L14','L21'].includes(c.code))return d>3?30000000:5000000
  if(c.code==='L09')return d===6?50000000:0
  return d>(c.code==='L11'?4:5)?200000000:0
}
