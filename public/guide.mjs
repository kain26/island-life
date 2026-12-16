import {MAP} from './life-rules.mjs'
export const lines={
  "chance": "恭喜你，新机会来啦！",
  "news": "行情，还是启发？选一张吧！",
  "payday": "发薪日到啦！请结算本月现金流。",
  "gate": "前方有风暴，稳住哦！",
  "marry": "甜蜜时刻到啦！",
  "child": "恭喜，家里添新成员啦！",
  "give": "传递爱心，收获小翅膀！",
  "see": "静下心来，抽一张启发卡吧。",
  "risk": "小心浪花，翻开风暴卡吧！",
  "lose": "休息一下，准备重新出发！",
  "grace": "好运来啦，想去哪一格呢？",
  "split": "给你一个拥抱，继续加油！",
  "trust": "到信托站啦，看看你的计划吧。",
  "project": "新项目来啦，看看值不值得投！",
  "vc": "风投机会来啦，量力而行哦！",
  "return": "到回报站啦！",
  "audit": "查账时间，核对一下报表吧。",
  "draw": "来领现金流啦，还有新项目哦！",
  "fund": "爱心基金，等你来点亮！",
  "bust": "别灰心，咱们重新出发。",
  "divorce": "抱抱你，照顾好自己。",
  "dream": "抵达梦想岛，离梦想又近一步啦！",
  "exit": "欢迎回到奋斗海域！"
}
export function destination(g){
  const {layer,pos}=g.path.at(-1)
  return g.departure.layer==='rough'&&layer==='plain'?'exit':MAP[layer][pos].kind
}
let audio,playing,serial=0
export let spoken=true
try{if(typeof window!=='undefined')spoken=localStorage.getItem('island.voice')!=='off'}catch{}
function unlock(){
  if(!spoken||!window.AudioContext)return
  audio??=new AudioContext()
  if(audio.state==='suspended')audio.resume().catch(()=>{})
}
export function silence(){
  serial++
  playing?.stop()
  playing=null
}
export function toggleVoice(){
  spoken=!spoken
  try{localStorage.setItem('island.voice',spoken?'on':'off')}catch{}
  if(spoken)unlock()
  else silence()
}
export async function announce(kind){
  silence()
  if(!spoken||document.hidden||!audio||!lines[kind])return
  const id=serial
  try{
    const data=await fetch('/voice/'+kind)
    const clip=await audio.decodeAudioData(await data.arrayBuffer())
    if(id!==serial||document.hidden||audio.state!=='running')return
    const t=audio.currentTime
    const soft=['lose','split','risk','divorce','bust','gate'].includes(kind)
    for(const [i,hz] of (soft?[659,523]:[784,988,1175]).entries()){
      const osc=audio.createOscillator(),gain=audio.createGain(),at=t+i*.064
      osc.frequency.value=hz
      gain.gain.setValueAtTime(0,at)
      gain.gain.linearRampToValueAtTime(.042,at+.01)
      gain.gain.exponentialRampToValueAtTime(.0001,at+.25)
      osc.connect(gain).connect(audio.destination)
      osc.start(at)
      osc.stop(at+.26)
    }
    playing=audio.createBufferSource()
    playing.buffer=clip
    // Keep replacement recordings at the supplied pitch and speed.
    playing.connect(audio.destination)
    playing.start(t+.18)
  }catch{ /* The written prompt remains available. */ }
}
if(typeof document!=='undefined'){
  document.addEventListener('click',unlock,true)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()})
}
