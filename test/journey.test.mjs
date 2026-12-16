import test from 'node:test'
import assert from 'node:assert/strict'
import {step} from '../public/life-rules.mjs'
import {journeyMs,TOSS,HOP,square,diceProgress,HOLD,SPIN,diePose,impacts} from '../public/journey.mjs'
import {atTime,journey,lineup,grid,nodes} from '../public/route.mjs'

const player=(pos=0,layer='plain',entry)=>({id:'a',pos,layer,entry})
function roll(departure,n){
  let current=departure
  const path=Array.from({length:n},()=>current=step(current))
  // The server may forward the decision to somebody else in the same revision.
  return journey({departure,path,players:[{...player(),id:'b'},{...current,id:'a'}],turn:0})
}

test('三海域 65 个独立落脚点，六人同格可分别站立',()=>{
  assert.equal(Object.keys(grid).length,65)
  assert.ok(grid.fast0.radius-grid.plain0.radius>15)
  for(const {layer,i} of nodes){
    const group=lineup(Array.from({length:6},()=>player(i,layer)))
    assert.equal(new Set(group.map(p=>p.key)).size,1)
    assert.equal(new Set(group.map(p=>[p.x,p.z].join(','))).size,6)
  }
})

test('五点从同一起点跳五次，每步有腾空和完整着地，途中不换人',()=>{
  const {who,party,stops}=roll(player(),5)
  assert.equal(who,1)
  assert.equal(party[0].key,party[1].key)
  assert.deepEqual(stops.map(s=>s.key),['plain0','plain1','plain2','plain3','plain4','plain5'])
  for(let i=0;i<5;i++){
    const sample=phase=>atTime(stops,TOSS+HOP*(i+phase))
    assert.equal(sample(.08).landed,i)
    assert.ok(sample(.48).lift>.99)
    const end=sample(.92)
    assert.equal(end.landed,i+1)
    assert.equal(end.lift,0)
    assert.deepEqual([end.x,end.z],[stops[i+1].x,stops[i+1].z])
  }
  const end=atTime(stops,journeyMs(5))
  assert.equal(end.landed,5)
  assert.equal(end.focus,0)
})

test('双向风暴海域、过起点、外环和四骰最大点数沿逐格路径播放',()=>{
  for(const [start,expected] of [
    [player(-1,'rough',6),['plain6','rough0','rough1']],
    [player(9,'rough',18),['plain18','rough8','rough7']],
    [player(8,'rough',6),['rough8','plain18','plain19']],
    [player(0,'rough',18),['rough0','plain6','plain7']],
    [player(23),['plain23','plain0','plain1']],
    [player(31,'fast'),['fast31','fast0','fast1']]
  ]){
    assert.equal(square(start),expected[0])
    assert.deepEqual(roll(start,2).stops.map(p=>p.key),expected)
  }
  const {stops}=roll(player(),24)
  const steps=new Set()
  for(let ms=0;ms<journeyMs(24);ms+=60)steps.add(atTime(stops,ms).landed)
  assert.deepEqual([...steps],Array.from({length:25},(_,i)=>i))
  assert.equal(stops.at(-1).key,'plain0')
})

test('骰面定格 1.2 秒，消失后才开始第一跳',()=>{
  const {stops}=roll(player(),4)
  assert.equal(HOLD,1200)
  for(const ms of [SPIN,SPIN+600,SPIN+HOLD]){
    assert.equal(diceProgress(ms),.82)
    assert.equal(atTime(stops,ms).lift,0)
    assert.equal(atTime(stops,ms).x,stops[0].x)
  }
  assert.equal(diceProgress(TOSS),1)
  assert.ok(atTime(stops,TOSS+HOP/2).lift>.9)
})

test('两次弹跳后滚到圆心，定格时不移动或提前跟随角色',()=>{
  const {stops}=roll(player(),4)
  const heights=[220,560,760].map(t=>diePose(t,0,1).lift)
  assert.ok(heights[0]>heights[1]&&heights[1]>heights[2]&&heights[2]>0)
  for(const t of impacts)assert.ok(Math.abs(diePose(t,0,1).lift)<1e-6)
  assert.equal(atTime(stops,SPIN+HOLD).focus,0)
  for(let count=1;count<=4;count++){
    const dice=Array.from({length:count},(_,i)=>diePose(SPIN,i,count))
    assert.ok(Math.abs(dice.reduce((total,d)=>total+d.x,0))<1e-6)
    dice.forEach((d,i)=>{
      assert.equal(d.y,0)
      if(i)assert.ok(d.x-dice[i-1].x>2.5)
      assert.deepEqual(d,diePose(SPIN+HOLD,i,count))
    })
  }
})
