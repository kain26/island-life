import test from 'node:test'
import assert from 'node:assert/strict'
import {home,lobby} from '../public/views.mjs'
import {setup,routeGuide} from '../public/life-view.mjs'
import {createLife} from '../life.mjs'
import {DREAMS,dreamPrice} from '../public/life-rules.mjs'

test('码头保留角色选择，对局设置保留默认值',()=>{
  const page=home(true,null,6)
  assert.equal(page.match(/data-do="companion"/g).length,7)
  assert.match(page,/小马 已上船/)
  const form=setup('create',{name:'小栗',avatar:6,job:0,dream:0})
  assert.match(form,/data-i="6" title="小马" aria-pressed="true"/)
  assert.match(form,/90 分钟 · 标准门槛 · 100 \/ 500 元/)
})

test('房主只有一个添加电脑入口，满员或访客隐藏',()=>{
  const seats=Array.from({length:6},(_,i)=>({id:String(i),avatar:i,name:'小栗',job:0,dream:0}))
  const render=(n,me)=>lobby({me,room:{host:'0',seats:seats.slice(0,n),settings:{duration:90}}},false)
  assert.equal(render(1,'0').match(/data-do="bot"/g).length,1)
  assert.doesNotMatch(render(2,'1'),/data-do="bot"/)
  assert.doesNotMatch(render(6,'0'),/data-do="bot"/)
})


test('海域指南按严格门槛核对，并使用实际梦想价格',()=>{
  const g=createLife([0,1].map(i=>({name:'玩家'+i,id:String(i),avatar:i,job:i,dream:3})),{},0,()=>1)
  const [p,other]=g.players
  assert.match(routeGuide(g,p,'fast'),/已满足 3 \/ 4 项/)
  assert.match(routeGuide(g,p,'fast'),/3,201 元/)
  g.strict=true
  assert.match(routeGuide(g,p,'fast'),/已满足 3 \/ 5 项/)
  assert.match(routeGuide(g,p,'fast'),/被动收入超过 5,000/)
  assert.match(routeGuide(g,p,'fast'),/5,001 元/)
  assert.equal(dreamPrice(g,p,3),DREAMS[3].cost)
  other.achieved.push(3)
  assert.equal(dreamPrice(g,p,3),2*DREAMS[3].cost)
  assert.match(routeGuide(g,p,'dream'),/已翻倍/)
  assert.equal(dreamPrice(g,other,3),DREAMS[3].cost)
})
