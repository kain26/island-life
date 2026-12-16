import test from 'node:test'
import assert from 'node:assert/strict'
import {JOBS,MAP,DREAMS,step,ageAt} from '../public/life-rules.mjs'

test('所有职业开局收支和每笔个人负债的月供逐一对账',()=>{
  assert.deepEqual(JOBS.map(j=>j.net),[2800,2300,2500,4200,3700,2500,2500,3400,4400,5400,4800,5500,2700,2600,2500,4000,3200,3900,4000,3600,3400,3600,4200,4400,4500,4700,4000,4700,5200,3800,4400,5300])
  assert.deepEqual(JOBS.map(j=>j.expense),[3200,2700,7500,7800,4300,3500,5500,4600,6600,16600,10200,14500,2500,3200,4000,3200,3000,3700,4000,7400,3400,3200,5300,4800,6000,8300,6500,9800,15800,5200,7600,9700])
  for(const [i,j] of JOBS.entries()){
    assert.deepEqual(j.payments,j.debts.map((v,k)=>v*[.01,.02,.03,.005][k]))
    if(i<12)assert.equal(j.savings,[8,9].includes(i)?5000:10000)
    assert.ok(j.savings>0&&j.energy>0&&j.child>0&&j.story)
  }
})
test('格位顺序、两个反向入口及外圈梦想',()=>{
  assert.deepEqual(Object.values(MAP).map(c=>c.length),[24,9,32])
  assert.equal(MAP.plain.filter(t=>t.kind==='chance').length,12)
  assert.deepEqual(MAP.fast.filter(t=>t.kind==='dream').map(t=>t.dream),DREAMS.slice(0,14).map(d=>d.id))
  for(const entry of [6,18]){
    let s={entry,layer:'rough',pos:entry===6?-1:9}
    for(let n=0;n<9;n++){
      s=step(s)
      assert.equal(s.pos,entry===6?n:8-n)
    }
    assert.deepEqual(step(s),{layer:'plain',pos:24-entry,exit:true})
  }
})
test('每五年报时，三种正式时长均在六十岁结束',()=>{
  for(const duration of [90,105,120]){
    for(let i=0;i<=8;i++)assert.equal(ageAt(duration*7500*i,duration),20+i*5)
  }
})
