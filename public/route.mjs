import {gait} from './gaits.mjs'
import {SPACES} from './life-rules.mjs'
import {square,TOSS,HOP,LAND} from './journey.mjs'

const channel=[[-5,-22.7],[-9,-17.1],[-9.4,-10.1],[-5.4,-4.6],[0,0],[5.4,4.6],[9.4,10.1],[9,17.1],[5,22.7]]
export const polar=(a,r)=>[Math.sin(a)*r,-Math.cos(a)*r]
export const nodes=SPACES.map(t=>{
  const key=t.layer+t.i
  if(t.layer==='rough'){
    const [x,z]=channel[t.i]
    return {...t,key,x,z,y:1.65}
  }
  const outer=t.layer==='fast',radius=outer?44.6:28.8,arc=2*Math.PI/(outer?32:24)
  const angle=arc*t.i-(outer?0:Math.PI/2)
  const [x,z]=polar(angle,radius)
  return {...t,key,x,z,y:2,angle,radius,arc}
})
export const grid=Object.fromEntries(nodes.map(n=>[n.key,n]))

// A shared square is one logical stop. Arrange the party on its platform
// without moving the other players into the next square.
export function lineup(players){
  const keys=players.map(p=>p.out?null:square(p))
  return keys.map((key,index)=>{
    if(!key)return null
    const crowd=keys.flatMap((k,i)=>k===key?[i]:[])
    const n=crowd.length,idx=crowd.indexOf(index)
    const row=Math.floor(idx/3),cols=Math.min(3,n-row*3)
    const start=key==='plain0'
    const size=n===1?1:start?(n>3?.71:.93):n===2?.74:n===3?.56:.51
    const {x,y,z}=grid[key]
    return {key,size,y,x:x+(idx%3-(cols-1)/2)*4.65*size,z:z+(n>3?(row-.5)*4.8*size:0)}
  })
}
export const clamp=v=>Math.min(1,Math.max(0,v))
export const ease=v=>clamp(v)**2*(3-2*clamp(v))
export const mix=(a,b,t)=>a+(b-a)*t
export function journey(g){
  const who=g.players.findIndex(p=>p.id===g.departure.id)
  const party=lineup(g.players.map((p,i)=>i===who?{...p,...g.departure,out:false}:p))
  const stops=[party[who],...g.path.map(p=>grid[square(p)])]
  const last=stops.at(-1)
  const final=lineup(g.players.map((p,i)=>i===who?{...p,layer:last.layer,pos:last.i,out:false}:p))[who]
  stops[stops.length-1]=final
  let distance=0
  const lengths=stops.map((p,i)=>{
    if(i)distance+=Math.hypot(p.x-stops[i-1].x,p.z-stops[i-1].z)
    return distance
  })
  return {who,party,stops,lengths,avatar:g.players[who].avatar}
}

// Interpolate through every tile center with a shared tangent at each join.
// Ease only the departure and destination so walkers don't stop at each tile.
function curve(a,b,c,d,u){
  if(u===0)return b
  if(u===1)return c
  const m=(c-a)/2,n=(d-b)/2
  return b+u*(m+u*(3*(c-b)-2*m-n+u*(2*(b-c)+m+n)))
}
export function atTime(stops,ms,avatar=0,lengths){
  const n=stops.length-1,t=ms-TOSS
  const index=Math.max(0,Math.min(n-1,Math.floor(t/HOP)))
  const phase=clamp(t/HOP-index)
  const from=stops[index],to=stops[index+1]
  const before=stops[index-1]||from,after=stops[index+2]||to
  const style=gait(avatar),end=n*HOP
  const flight=clamp((phase-.11)/.74)
  const lift=style.jump?4*flight*(1-flight)*style.jump/4.65:0
  const squat=style.jump&&t>=0&&t<end?
    (phase<.12?phase/.12:phase<.24?(1-phase/.24)*2:phase>.8?Math.sin((phase-.8)*Math.PI*5):0):0
  let u=phase
  if(style.jump)u=ease(flight)
  else if(n===1)u=ease(phase)
  else if(index===0)u=phase*phase*(2-phase)
  else if(index===n-1)u=phase*(1+phase*(1-phase))
  const sample=(key,v)=>curve(before[key],from[key],to[key],after[key],v)
  const x=sample('x',u),z=sample('z',u),y=mix(from.y,to.y,u)
  const dx=sample('x',u+.001)-sample('x',u-.001)
  const dz=sample('z',u+.001)-sample('z',u-.001)
  const turn=ease((t+175)/215)*(1-ease((t-end)/310))
  const yaw=Math.atan2(dx,dz)*turn
  const weight=style.jump?0:ease(t/100)*ease((end-t)/110)
  const distance=lengths?mix(lengths[index],lengths[index+1],u):(index+u)*7.5
  const landed=index+Number(style.jump?flight>=1:phase>=1)
  const since=t-(landed-(style.jump?.15:0))*HOP
  const focus=ease((ms-TOSS+170)/480)*(1-ease((t-end-210)/(LAND-210)))
  return {x,y,z,lift,squat,landed,since,focus,index,phase,from,to,weight,
    cycle:style.stride?distance/style.stride:0,size:mix(from.size||1,to.size||1,u),yaw}
}
