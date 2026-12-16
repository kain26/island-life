import {duck} from './sound.mjs'

// The audio graph lives outside the board DOM, which is replaced each turn.
export class Call {
  constructor(me,api,update,report){
    this.me=me
    this.api=api
    this.update=update
    this.report=report
    this.session=crypto.randomUUID()
    this.connections=new Map()
    this.sources=new Map()
    this.muted=new Set()
    this.ctx=new AudioContext()
    this.ctx.resume().catch(()=>report('请点击恢复声音'))
    this.output=this.ctx.createMediaStreamDestination()
    this.timer=setInterval(()=>this.levels(),160)
  }
  async join(managed){
    if(managed){
      const [{authToken},sdk]=await Promise.all([this.api({op:'ticket'}),import('./rtk.mjs')])
      if(!authToken||this.closed)throw Error()
      const m=await sdk.default.init({authToken,defaults:{audio:false,video:false}})
      if(this.closed)return
      this.meeting=m
      const watch=p=>{
        const refresh=()=>this.managedTracks()
        p.on('audioUpdate',refresh)
        refresh()
      }
      m.participants.joined.on('participantJoined',watch)
      m.participants.joined.on('participantLeft',()=>this.managedTracks())
      await m.join()
      m.participants.joined.toArray().forEach(watch)
    }
    if(this.closed)return
    this.live=true
    await this.heartbeat()
    if(!this.closed)this.pulse=setInterval(()=>this.heartbeat().catch(()=>this.report('语音重连中…')),4500)
  }
  async heartbeat(){
    const info=await this.api({op:'voice',session:this.session,mic:!!this.mic})
    if(this.closed)return
    this.slots=info.slots
    this.update(info)
  }
  listen(id,track){
    if(!id||this.closed)return
    const prev=this.sources.get(id)
    if(prev&&prev.track===track)return
    prev?.source.disconnect()
    prev?.gain.disconnect()
    this.sources.delete(id)
    if(!track){
      document.querySelectorAll('[data-talker="'+id+'"]').forEach(el=>el.classList.remove('talking'))
      return
    }
    const source=this.ctx.createMediaStreamSource(new MediaStream([track]))
    const meter=this.ctx.createAnalyser(),gain=this.ctx.createGain()
    meter.fftSize=512
    source.connect(meter).connect(gain)
    if(id!==this.me){
      gain.gain.value=this.muted.has(id)?0:1
      gain.connect(this.ctx.destination)
    }else if(!this.meeting)gain.connect(this.output)
    this.sources.set(id,{source,meter,gain,track})
  }
  managedTracks(){
    if(!this.meeting||!this.slots||this.closed)return
    const active=new Set()
    for(const p of this.meeting.participants.joined.toArray()){
      const id=this.slots[p.customParticipantId]
      if(id&&p.audioEnabled){active.add(id);this.listen(id,p.audioTrack)}
    }
    for(const id of this.sources.keys())if(id!==this.me&&!active.has(id))this.listen(id)
  }
  mute(id){
    if(this.muted.has(id))this.muted.delete(id)
    else this.muted.add(id)
    const s=this.sources.get(id)
    if(s)s.gain.gain.value=this.muted.has(id)?0:1
  }
  async toggle(){
    if(!this.live||this.busy)return
    this.busy=true
    try{
      if(this.mic){
        this.mic.stop()
        this.mic=null
        this.listen(this.me)
        await this.meeting?.self.disableAudio()
      }else{
        const media=await navigator.mediaDevices.getUserMedia({video:false,audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
        const [track]=media.getAudioTracks()
        if(this.closed)return track.stop()
        try{await this.meeting?.self.enableAudio(track)}catch(e){track.stop();throw e}
        if(this.closed)return track.stop()
        this.mic=track
        this.listen(this.me,track)
        track.onended=()=>{if(this.mic===track)this.toggle().catch(()=>{})}
      }
      await this.heartbeat()
    }finally{this.busy=false}
  }
  levels(){
    const data=new Float32Array(512)
    let talking=false
    for(const [id,s] of this.sources){
      s.meter.getFloatTimeDomainData(data)
      if(data.some(n=>Math.abs(n)>.035))s.until=performance.now()+360
      const active=s.until>performance.now()
      talking||=active&&!this.muted.has(id)
      document.querySelectorAll('[data-talker="'+id+'"]').forEach(el=>el.classList.toggle('talking',active))
    }
    duck(talking)
  }
  sync({peers,signals}){
    if(!this.live||this.closed)return
    if(this.meeting)return this.managedTracks()
    for(const [id,c] of this.connections){
      if(!peers.some(p=>p.id===id&&p.session===c.session)||c.pc.connectionState==='failed'){
        c.pc.close()
        this.connections.delete(id)
        this.listen(id)
      }
    }
    for(const p of peers){
      if(p.id===this.me)continue
      let c=this.connections.get(p.id)
      const first=this.me<p.id
      const msg=signals[p.id]
      if(!c){
        if(!first&&(!msg||msg.session!==p.session||msg.type!=='offer'))continue
        const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]})
        c={pc,session:p.session,last:first?msg?.sdp:null}
        this.connections.set(p.id,c)
        pc.addTrack(this.output.stream.getAudioTracks()[0],this.output.stream)
        pc.ontrack=e=>{if(this.connections.get(p.id)===c)this.listen(p.id,e.track)}
        pc.onconnectionstatechange=()=>{
          if(pc.connectionState==='failed')this.report('直连失败，正在重试。可先用文字聊天。')
          if(pc.connectionState==='connected')this.report('')
        }
      }
      if(c.busy)continue
      const send=first&&!c.pc.localDescription
      if(!send&&(!msg||msg.session!==p.session||msg.sdp===c.last))continue
      c.busy=true
      this.exchange(c,p,send?null:msg).catch(()=>{
        if(this.connections.get(p.id)===c){
          c.pc.close()
          this.connections.delete(p.id)
          this.listen(p.id)
          this.report('正在重新连接语音…')
        }
      }).finally(()=>{c.busy=false})
    }
  }
  async exchange(c,p,msg){
    const pc=c.pc
    if(msg){
      await pc.setRemoteDescription(msg)
      c.last=msg.sdp
      if(msg.type==='answer')return
    }
    await pc.setLocalDescription()
    if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
      const timeout=setTimeout(resolve,1800)
      pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(timeout);resolve()}}
    })
    if(this.closed||pc.signalingState==='closed')return
    const {type,sdp}=pc.localDescription
    await this.api({op:'signal',session:this.session,to:p.id,target:p.session,type,sdp})
  }
  close(){
    this.closed=true
    clearInterval(this.timer)
    clearInterval(this.pulse)
    this.mic?.stop()
    this.output.stream.getTracks().forEach(t=>t.stop())
    for(const c of this.connections.values())c.pc.close()
    this.meeting?.leave().catch(()=>{})
    this.ctx.close().catch(()=>{})
    duck(false)
    if(this.live)this.api({op:'voice',session:this.session,quit:true}).catch(()=>{})
  }
}
