function check(ok,message){
  if(!ok)throw Object.assign(new Error(message),{status:400})
}

// Signalling is per-room, transient and addressed to one browser session.
export function channel(){
  const peers=new Map(),last=new Map()
  return (room,me,input,now)=>{
    const {op}=input
    check(!room.solo,'练习房无法聊天')
    for(const [id,p] of peers){
      if(now-p.seen>16000||!room.seats.some(s=>s.id===id&&!s.bot))peers.delete(id)
    }
    if(op==='chat'){
      const text=typeof input.text==='string'?input.text.trim():''
      check(text&&text.length<=200&&!/[\p{Cc}\p{Bidi_Control}]/u.test(text),'请输入 1 到 200 字')
      check(now-(last.get(me.id)??-Infinity)>=700,'发言太快，请稍等')
      last.set(me.id,now)
      room.messages=[...(room.messages||[]),{name:me.name,id:me.id,text,n:(room.messages?.at(-1)?.n||0)+1}].slice(-30)
    }
    if(op==='voice'){
      check(typeof input.session==='string'&&/^[a-z0-9-]{12,48}$/.test(input.session),'无效会话')
      const p=peers.get(me.id)
      if(input.quit){
        if(p?.session===input.session)peers.delete(me.id)
      }else{
        const fresh=p?.session!==input.session
        peers.set(me.id,{session:input.session,seen:now,mic:input.mic===true,inbox:fresh?new Map():p.inbox})
      }
    }
    if(op==='signal'){
      const to=peers.get(input.to),from=peers.get(me.id)
      check(to&&from&&from!==to&&from.session===input.session&&to.session===input.target,'通话已变更')
      check(['offer','answer'].includes(input.type)&&typeof input.sdp==='string'&&input.sdp.length<=6500,'无效连接')
      to.inbox.set(me.id,{session:from.session,type:input.type,sdp:input.sdp})
    }
    const self=peers.get(me.id)
    return {messages:room.messages||[],peers:[...peers].map(([id,{session,mic}])=>({id,session,mic})),
      signals:self?.session===input.session?Object.fromEntries(self?.inbox||[]):{}}
  }
}

// A meeting handle belongs to one request. Issue seats together and keep
// their short-lived credentials private in this Durable Object.
export async function tickets(binding,now){
  const end=now+3*3600000
  const meeting=await binding.createMeeting({record_on_start:false,persist_chat:false})
  try{
    const entries=await Promise.all(Array.from({length:6},async (_,i)=>{
      const slot='seat-'+i
      const p=await meeting.addParticipant({name:slot,custom_participant_id:slot,
        preset_name:'island_audio',token:{expires_on:new Date(end).toISOString()}})
      return {slot,token:p.token}
    }))
    return {end,entries}
  }finally{meeting[Symbol.dispose]?.()}
}
