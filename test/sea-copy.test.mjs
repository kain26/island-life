import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {createLife,lifeView} from '../life.mjs'
import {help} from '../public/life-view.mjs'

test('规则入口、棋盘、牌库、配音和文档统一使用海域名称',()=>{
  const root=new URL('../',import.meta.url)
  const old=/平流|逆流|顺流|觉察|恩典|结算日/
  const files=['README.md','cards.mjs','decks.mjs']
  for(const dir of ['public','docs']){
    for(const name of readdirSync(new URL(dir+'/',root))){
      if(/\.(mjs|html|css|txt|md)$/.test(name))files.push(dir+'/'+name)
    }
  }
  for(const file of files)assert.doesNotMatch(readFileSync(new URL(file,root),'utf8'),old,file)
  for(const strict of [false,true]){
    const rules=help({strict})
    assert.match(rules,/如何进入自由海域/)
    assert.match(rules,/奋斗海域/)
    assert.match(rules,/风暴海域/)
    assert.doesNotMatch(rules,old)
  }
})

test('旧局日志按新名称展示，保留昵称与原始存档',()=>{
  const g=createLife(['逆流','小满'].map((name,i)=>({name,id:String(i),avatar:i,job:i,dream:i})),{},0,()=>1)
  g.log=['20 岁 · 逆流 掷出 2，抵达行情／觉察。','20 岁 · 小满 · 进入顺流，领取首笔现金流',
    '20 岁 · 小满 掷出 2，抵达结算日。','20 岁 · 小满 从对侧出口回到平流。']
  const original=[...g.log]
  assert.deepEqual(lifeView(g,0).log,['20 岁 · 逆流 掷出 2，抵达行情／启发。','20 岁 · 小满 · 进入自由海域，领取首笔现金流',
    '20 岁 · 小满 掷出 2，抵达发薪日。','20 岁 · 小满 从对侧出口回到奋斗海域。'])
  assert.deepEqual(g.log,original)
})
