// Distances are in board units. One stride is a full left/right cycle.
const gaits=[
  {stride:5.2,sway:.09,bob:.10,tail:1,quad:true}, // cat
  {jump:1.5,sway:.04,bob:0},                    // rabbit
  {stride:4.8,sway:.25,bob:.22,arm:.68},         // bear
  {jump:3.6,sway:.03,bob:0},                    // frog
  {stride:4.3,sway:.33,bob:.14,arm:.42},         // Lulu
  {stride:3.9,sway:.19,bob:.18,arm:.85},         // Lumei
  {stride:6.2,sway:.06,bob:.28,tail:.65,quad:true} // pony
]
export const gait=id=>gaits[id]||gaits[0]

// A planted foot moves backwards relative to the hips at ground speed.
// A smooth forward swing clears the ground before the next contact.
export function footfall(cycle,stride){
  const u=cycle-Math.floor(cycle)
  const swing=Math.max(0,2*u-1)
  return {z:stride*(.25-u+swing*swing*(3-2*swing)),up:Math.sin(Math.PI*swing)**2}
}

export function joints(id,cycle,weight,lift){
  const style=gait(id),angle=cycle*Math.PI*2
  const wave=Math.sin(angle)*weight
  const legs=[]
  for(let i=0;i<(style.quad?4:2);i++){
    const side=i%2
    // The pony trots in diagonal pairs. The cat sets down one paw at a time.
    const offset=side*.5+(i>=2?(id===0?.25:.5):0)
    const {z,up}=footfall(cycle+offset,style.stride||0)
    legs.push({z:z*weight,up:up*weight*(id===6?.72:.53)})
  }
  return {legs,wave,roll:style.sway*wave,bob:style.bob*Math.sin(angle)**2*weight,
    arm:(style.arm||0)*Math.cos(angle)*weight+lift*.65}
}
