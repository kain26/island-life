// Shared by the room clock and the animation. The last beat lets the camera settle.
export const SPIN=1280, FADE=180
export const HOLD=1200
export const TOSS=SPIN+HOLD+FADE, HOP=410, LAND=760
export const journeyMs=steps=>TOSS+HOP*steps+LAND
export function square({layer,pos,entry}){
  return layer==='rough'&&(pos===-1||pos===9)?'plain'+entry:layer+pos
}

// Launch, rebound and roll in die radii. Center multiple dice as a group.
export const impacts=[440,680,840,1060,SPIN]
export function diePose(ms,i,count){
  const [hit,bounce,roll]=impacts
  const t=Math.min(1,ms/hit)
  const arc=x=>4*x*(1-x)
  const air=ms<hit?2.25*arc(t)+.65*(1-t)
    :ms<bounce ? .69*arc((ms-hit)/(bounce-hit))
    :ms<roll ? .29*arc((ms-bounce)/(roll-bounce)):0
  const remaining=Math.max(0,1-ms/roll)
  const turn=Math.min(1,Math.max(0,(SPIN-ms)/(SPIN-roll)))
  const edge=Math.PI*turn
  const side=i<count/2?-1:1
  const slot=(i-(count-1)/2)*3.08
  const x=slot+side*(4*turn+(count>2?2:3)*remaining)
  const lift=air+.77*(Math.abs(Math.sin(edge))+Math.abs(Math.cos(edge))-1)
  const y=1.5*remaining
  const rock=.05*Math.sin(edge*2)
  return {x,y,lift,rx:.22+remaining*Math.PI*3+rock,
    ry:side*(.18+edge+remaining*Math.PI*2),rz:side*(.08+remaining*2)}
}
export function diceProgress(ms){
  if(ms<SPIN)return .82*ms/SPIN
  if(ms<SPIN+HOLD)return .82
  return .82+.18*Math.min(1,(ms-SPIN-HOLD)/FADE)
}
