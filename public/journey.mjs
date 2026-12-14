// Shared by the room clock and the animation. The last beat lets the camera settle.
export const TOSS=680, HOP=410, LAND=760
export const journeyMs=steps=>TOSS+HOP*steps+LAND
export function square({layer,pos,entry}){
  return layer==='rough'&&(pos===-1||pos===9)?'plain'+entry:layer+pos
}
