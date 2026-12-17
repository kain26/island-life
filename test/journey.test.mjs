import test from 'node:test'
import assert from 'node:assert/strict'
import {footfall,gait,joints} from '../public/gaits.mjs'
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

test('青蛙从同一起点跳五次，每步有腾空和完整着地，途中不换人',()=>{
  const {who,party,stops}=roll(player(),5)
  assert.equal(who,1)
  assert.equal(party[0].key,party[1].key)
  assert.deepEqual(stops.map(s=>s.key),['plain0','plain1','plain2','plain3','plain4','plain5'])
  for(let i=0;i<5;i++){
    const sample=phase=>atTime(stops,TOSS+HOP*(i+phase),3)
    assert.equal(sample(.08).landed,i)
    assert.ok(sample(.48).lift>.75)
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

test('骰面定格 1.2 秒，消失后才开始走动',()=>{
  const {stops}=roll(player(),4)
  assert.equal(HOLD,1200)
  for(const ms of [SPIN,SPIN+600,SPIN+HOLD]){
    assert.equal(diceProgress(ms),.82)
    assert.equal(atTime(stops,ms).lift,0)
    assert.equal(atTime(stops,ms).x,stops[0].x)
  }
  assert.equal(diceProgress(TOSS),1)
  assert.ok(atTime(stops,TOSS+HOP/2).weight>0)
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

test('七个伙伴使用同一行程时间。步行不腾空，轻跃和蛙跳有不同高度',()=>{
  for(const start of [player(),player(30,'fast'),player(-1,'rough',6)]){
    const {stops,lengths}=roll(start,5)
    for(let id=0;id<7;id++){
      const sample=t=>atTime(stops,TOSS+t*HOP,id,lengths)
      for(let i=0;i<5;i++){
        const mid=sample(i+.48)
        assert.ok(Math.abs(4.65*mid.lift-(gait(id).jump||0))<1e-6)
        assert.equal(mid.landed,i)
        const end=sample(i+1)
        assert.equal(end.landed,i+1)
        for(const axis of ['x','y','z'])assert.ok(Math.abs(end[axis]-stops[i+1][axis])<1e-6)
        if(i===4||gait(id).jump)continue
        const left=sample(i+1-.001),right=sample(i+1+.001)
        assert.ok(Math.hypot(right.x-left.x,right.z-left.z)>.005)
        assert.ok(Math.cos(right.yaw-left.yaw)>.99)
        assert.ok(left.cycle<right.cycle)
      }
      assert.equal(sample(5).weight,0)
    }
  }
})

test('着地脚向后抵消行进距离，猫四拍、小马对角交替，双足伙伴各自摆臂',()=>{
  for(const id of [0,2,4,5,6]){
    const {stride}=gait(id)
    const a=footfall(.1,stride),b=footfall(.4,stride)
    assert.equal(a.up+b.up,0)
    assert.ok(Math.abs(a.z-b.z-.3*stride)<1e-8)
    assert.equal(footfall(.75,stride).up,1)
  }
  const cat=joints(0,.125,1,0).legs,pony=joints(6,.125,1,0).legs
  assert.equal(new Set(cat.map(l=>l.z)).size,4)
  assert.deepEqual(pony[0],pony[3])
  assert.deepEqual(pony[1],pony[2])
  assert.notDeepEqual(pony[0],pony[1])
  assert.equal(new Set([2,4,5].map(id=>joints(id,0,1,0).arm)).size,3)
})
