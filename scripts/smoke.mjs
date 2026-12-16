import assert from 'node:assert/strict'
const base=process.argv[2]||'https://island-life.xpengkang.workers.dev'
async function api(body){
  const res=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  if(!res.ok)throw Error(body.op+' '+res.status+' '+(await res.text()).slice(0,150))
  return res.json()
}
const health=await (await fetch(base+'/healthz')).json()
console.log(health)
if(process.env.EXPECT_REVISION)assert.equal(health.version,process.env.EXPECT_REVISION)
for(const path of ['/','/engine/three.module.min.js','/voice/chance']){
  const r=await fetch(base+path)
  assert.equal(r.status,200,path)
  assert.ok((await r.arrayBuffer()).byteLength>500)
}
const a=await api({op:'create',mode:'life',name:'海星',avatar:4,job:0,dream:0})
const code=a.room.code
const act=(p,op)=>api({op,code,token:p.token})
let b
try{
  b=await api({op:'join',code,name:'贝壳',avatar:5,job:1,dream:1})
  const start=await act(a,'start')
  const state=await act(b,'state')
  assert.equal(state.room.game.players.length,2)
  assert.equal(start.room.rev,state.room.rev)
  console.log('Multiplayer OK')
}finally{
  if(b)await act(b,'leave')
  await act(a,'leave')
}
