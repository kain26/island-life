import {tickets} from './social.mjs'
import {DurableObject} from 'cloudflare:workers'
import {randomInt} from 'node:crypto'
import {roomEngine,need,codeOK,TTL,rateLimiter} from './rooms.mjs'

const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
const failure=e=>json({error:e.status?e.message:'服务暂时不可用'},e.status||500)
const rate=rateLimiter(Date.now)
export class IslandRoom extends DurableObject {
  constructor(ctx,env){
    super(ctx,env)
    const kv=ctx.storage.kv
    const saved=kv.get('table')
    this.rooms=new Map(saved?[[saved.code,saved]]:[])
    this.store={slots:()=>Object.fromEntries((kv.get('audio')?.entries||[]).filter(e=>e.owner).map(e=>[e.slot,e.owner])),managed:!!env.RTK,rooms:this.rooms,save:r=>kv.put('table',r),remove:()=>kv.delete('table')}
  }
  async alarm(){
    const room=this.rooms.values().next().value
    if(room && room.touched+TTL>Date.now())return this.ctx.storage.setAlarm(room.touched+TTL)
    this.rooms.clear()
    await this.ctx.storage.deleteAll()
  }
  async fetch(req){
    const input=await req.json()
    try{
      if(!this.engine){
        this.store.code=input.code
        this.engine=roomEngine(this.store,Date.now,800)
      }
      // Active clients drive the clock and bots. No background polling on idle rooms.
      this.engine.tick()
      if(input.op==='ticket'){
        const {room,me}=this.engine.request({...input,op:'state'})
        need(this.env.RTK&&!room.solo,'当前未配置托管语音',409)
        const kv=this.ctx.storage.kv
        const saved=kv.get('audio')
        const valid=saved?.end>Date.now()&&saved.roomId===this.rooms.get(input.code).voiceId
        if(!valid){
          if(!this.pending)this.pending=tickets(this.env.RTK,Date.now())
            .then(data=>kv.put('audio',{...data,roomId:this.rooms.get(input.code).voiceId})).finally(()=>{this.pending=null})
          await this.pending
        }
        this.engine.request({...input,op:'state'})
        const data=kv.get('audio')
        const entry=data.entries.find(e=>e.owner===me)||data.entries.find(e=>!e.owner)
        need(entry,'本次通话席位已满',409)
        entry.owner=me
        kv.put('audio',data)
        return json({authToken:entry.token,slot:entry.slot})
      }
      const result=this.engine.request(input)
      if(input.op==='create')await this.ctx.storage.setAlarm(Date.now()+TTL)
      return json(result)
    }catch(e){return failure(e)}
  }
}

export default {
  async fetch(req,env){
    const path=new URL(req.url).pathname
    if(path==='/healthz')return json({ok:true,version:env.REVISION})
    if(path==='/local-invite')return json({origin:null})
    if(path!=='/api')return new Response('Not found',{status:404})
    try{
      need(req.method==='POST','请使用 POST',405)
      need(/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''),'需要 JSON 请求',415)
      need(!['same-site','cross-site'].includes(req.headers.get('sec-fetch-site')),'请在本网站内操作',403)
      need(Number(req.headers.get('content-length')??Infinity)<=8192,'请求过大',413)
      const body=await req.json().catch(()=>null)
      need(typeof body?.op==='string','请求格式错误')
      const create=body.op==='create'
      rate(req.headers.get('cf-connecting-ip'),create||body.op==='join')
      if(!create)need(codeOK(body.code),'请输入 6 位房间号')
      for(let i=0;i<4;i++){
        if(create)body.code=String(randomInt(100000,1000000))
        const stub=env.ROOMS.getByName(body.code)
        const res=await stub.fetch(req.url,{method:'POST',body:JSON.stringify(body)})
        if(!create||res.status!==409)return res
      }
      return json({error:'请重试'},503)
    }catch(e){return failure(e)}
  }
}
