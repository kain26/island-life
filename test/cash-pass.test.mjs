import test from 'node:test'
import assert from 'node:assert/strict'
import {roomEngine} from '../rooms.mjs'
import {createLife,actLife} from '../life.mjs'
import {event} from '../public/life-view.mjs'

function table(solo=false){
  let now=10000
  const rooms=new Map(),code='123456'
  const engine=roomEngine({rooms,code,save(){}},()=>now,800)
  const profile={avatar:0,job:0,dream:0}
  const {token}=engine.request({...profile,name:'甲',op:'create',mode:'life',solo})
  if(!solo)engine.request({...profile,name:'乙',op:'join',code})
  const room=()=>rooms.get(code)
  const g=createLife(room().seats,{},now,()=>1)
  room().game=g
  for(const seat of room().seats)actLife(g,{type:'pick',key:'skip'})
  actLife(g,{type:'pick',key:'dice1'},()=>1)
  const pick=key=>engine.request({op:'act',code,token,rev:room().rev,action:{type:'pick',key}}).room.game
  return {
    draw(id,cash){
      g.players[0].cash=cash
      g.decks.finance=[id]
      return pick('finance')
    },
    tick(time){now=time;engine.tick();return room().game},
    pick,g
  }
}

for(const solo of [false,true])test((solo?'练习':'好友房')+'抽到买不起的黄金先提示再交棒，只扣抽卡费',()=>{
  const t=table(solo)
  const view=t.draw('v3-finance-G01',200)
  assert.match(event(view),/现金不足，自动放弃/)
  assert.equal(view.autoPass.minimum,30000)
  const until=view.autoPass.until
  assert.ok(until>12000)
  assert.throws(()=>t.pick('skip'),/自动放弃/)
  assert.equal(t.tick(until-1).turn,0)
  const g=t.tick(until)
  assert.equal(g.turn,1)
  assert.equal(g.phase,'roll')
  assert.equal(g.players[0].cash,100)
  assert.equal(g.players[0].assets.length,0)
  assert.equal(g.autoPass,undefined)
  assert.deepEqual(g.decks.finance,['v3-finance-G01'])
  assert.match(g.log.at(-1),/现金不足，自动放弃/)
  assert.equal(t.tick(until+1).turn,1)
})

test('够买一份时保留购买操作',()=>{
  const t=table()
  assert.equal(t.draw('v3-finance-G01',30100).autoPass,undefined)
  assert.equal(t.tick(14000).turn,0)
})
test('全桌股票依次跳过买不起的玩家，仍可卖出的玩家保留选择',()=>{
  const t=table()
  t.g.players[1].cash=0
  t.g.players[1].stocks=[{qty:100,price:20}]
  const g=t.tick(t.draw('F01',200).autoPass.until)
  assert.equal(g.turn,1)
  assert.equal(g.event.id,'F01')
  assert.equal(g.autoPass,undefined)
})
test('全桌都买不起时，逐人提示后进入下一回合',()=>{
  const t=table()
  t.g.players[1].cash=0
  const first=t.draw('F01',200).autoPass
  const second=t.tick(first.until).autoPass
  assert.ok(second.until>first.until)
  const g=t.tick(second.until)
  assert.equal(g.phase,'roll')
  assert.equal(g.turn,1)
  assert.deepEqual(g.decks.finance,['F01'])
})
