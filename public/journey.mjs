// Shared by the room clock and the animation. The last beat lets the camera settle.
const SPIN=560, FADE=162
export const HOLD=1200
export const TOSS=SPIN+HOLD+FADE, HOP=410, LAND=760
export const journeyMs=steps=>TOSS+HOP*steps+LAND
export function square({layer,pos,entry}){
  return layer==='rough'&&(pos===-1||pos===9)?'plain'+entry:layer+pos
}

// Preserve the original spin speed, hold the final face, then fade before takeoff.
export function diceProgress(ms){
  if(ms<SPIN)return ms/900
  if(ms<SPIN+HOLD)return .82
  return .82+.18*Math.min(1,(ms-SPIN-HOLD)/FADE)
}
