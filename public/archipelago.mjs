import * as T from './engine/three.module.min.js'
import {Sculpt} from './miniatures.mjs'
import {nodes,polar} from './route.mjs'

function terrace(b,n,tint,r,h,y){
  const {angle,arc,radius}=n
  const shape=new T.Shape()
  for(const sign of [1,-1]){
    for(let j=-3;j<=3;j++){
      const [x,z]=polar(angle+sign*j*(arc/2-.21/radius)/3,radius+sign*r)
      if(sign===1&&j===-3)shape.moveTo(x,-z)
      else shape.lineTo(x,-z)
    }
  }
  shape.closePath()
  const g=new T.ExtrudeGeometry(shape,{depth:h,bevelThickness:.14,bevelSize:.13,bevelSegments:2})
  b.part(g,tint,0,y,0,1,1,1,-Math.PI/2)
}
function pier(b,n){
  const {x,y,z,layer,key,kind}=n
  if(layer==='rough'){
    b.drum(0x332669,x,.45,z,3.31,3.5,1.7,8,Math.PI/8)
    b.drum(0x8564c9,x,1.12,z,3.26,3.3,.74,8,Math.PI/8)
    b.drum(kind==='grace'?0xe4ff84:0xe3d0ff,x,1.5,z,3.09,3.28,.3,8,Math.PI/8)
    return
  }
  const fast=layer==='fast',r=fast?3.88:3.6
  const shadow=fast?0x09617d:0x86522a,edge=fast?0x1cb6bd:0xf19534
  const top=kind==='news'?0x77e1af:kind==='gate'?0xd7beff:kind==='payday'||kind==='draw'?0xffd24b:
    ['bust','divorce','audit'].includes(kind)?0xffbfa1:kind==='dream'?0xe4fdf4:
    fast?0x9ee5f1:kind==='chance'?0xffe297:0xfff2be
  if(key==='plain0'){
    for(const [t,w,h,d,k] of [[shadow,14.5,1,6.7,.4],[edge,14.3,.86,6.6,1.26],[0xffdb65,14,.36,6.5,y-.18]])
      b.box(t,x,k,z,w,h,d)
    for(let i=-3;i<=3;i++)b.box(0xffbb3e,x+i*1.84,y+.015,z,.1,.03,6.45)
    for(const s of [-1,1])for(const j of [-1,1]){
      b.drum(0x7c4628,x+s*6.66,1,z+j*3,.38,.38,2.8)
      b.drum(0xffcc77,x+s*6.66,2.42,z+j*3,.28,.29,.05)
    }
    return
  }
  terrace(b,n,shadow,r,.78,.06)
  terrace(b,n,edge,r-.055,.64,.92)
  terrace(b,n,top,r-.16,.19,1.67)
}
function tree(b,x,y,z,s){
  b.drum(0x865333,x,y+s*.7,z,.22*s,.26*s,1.7*s,6)
  for(let k=0;k<3;k++)b.drum([0x107952,0x20a94c,0x87cf38][k],x,y+s*(1.8+k*.92),z,.07,(1.68-.32*k)*s,2.7*s,7,k)
}
function tower(b,x,y,z,s){
  for(let i=0;i<5;i++)b.drum(i%2?0xf4482e:0xfff6e2,x,y+s*(.8+i*1.6),z,(1.91-i*.18)*s,(2.09-i*.18)*s,1.6*s,12)
  b.drum(0x373553,x,y+s*8,z,1.97*s,1.65*s,s*.62)
  b.drum(0xffe558,x,y+s*9.2,z,1.18*s,1.18*s,1.85*s)
  for(let i=0;i<6;i++){
    const [dx,dz]=polar(i*Math.PI/3,1.24*s)
    b.box(0x424058,x+dx,y+9*s,z+dz,s*.18,2*s,s*.18)
  }
  b.drum(0xdf3423,x,y+s*10.9,z,.32*s,2*s,2*s)
  b.drum(0x664038,x,y+s*12.22,z,.13*s,.17*s,1.1*s)
  b.rock(0xffbd17,x,y+s*12.8,z,.37*s,.37*s,.37*s)
  for(const h of [1,4,6.8])b.box(0x24374e,x,y+h*s,z+s*(2.11-.11*h),.67*s,1.1*s,.25*s)
}
function cabin(b,x,y,z,s){
  b.box(0xfff5d1,x,y+1.4*s,z,4*s,2.9*s,3.54*s)
  b.box(0x793d28,x,y+s,z+1.84*s,s*1.15,2*s,.2)
  b.box(0xb45230,x+s,y+4.36*s,z-.7*s,.7*s,s*2,.8*s)
  for(const j of [-1,1]){
    b.box(0x403d53,x+1.28*j*s,y+1.72*s,z+1.81*s,.72*s,.86*s,.2)
    b.box(j===1?0xd5411d:0xff7725,x+1.3*j*s,y+3.74*s,z,3.5*s,.56*s,4.44*s,0,0,-j*.69)
  }
}
function atoll(b,x,z,r,type){
  const s=r/7
  b.drum(0x66eee5,x,-.26,z,r*1.5,r*1.53,.41,12)
  b.drum(0xe3fff0,x,-.05,z,r*1.17,r*1.21,.26)
  b.drum(0xffd183,x,.3,z,.97*r,1.16*r,.86,10)
  b.drum(0x75bb38,x,1,z,.88*r,.99*r,.88,11)
  b.drum(0xaeec46,x,1.51,z,.86*r,.91*r,.23,11)
  for(let i=0;i<11;i++){
    const [dx,dz]=polar(i*2*Math.PI/11,.98*r)
    if(i%3===0)continue
    b.rock(i%2?0xa49786:0x706b69,x+dx,.61,z+dz,1.26*s,1.61*s,1.31*s,.5,i)
  }
  if(type==='light')tower(b,x,1.6,z,s)
  if(type==='village')cabin(b,x,1.6,z,s*1.3)
  for(const [dx,dz,k] of [[-3.7,.7,1.24],[-2.2,3,1],[3.44,-1.8,1.47],[3,.59,.84],[1,-4.1,1.3]])
    tree(b,x+dx*s,1.52,z+dz*s,k*s)
  if(!type)tree(b,x,1.52,z,1.86*s)
  for(let j=0;j<10;j++){
    const [dx,dz]=polar(1.2+j*.39,r*.71)
    b.rock([0xff5584,0xfff9e3,0xffbd22][j%3],x+dx,1.89,z+dz,.44*s,.52*s,.44*s)
  }
}
function sail(b,x,z,yaw){
  const s=new Sculpt()
  s.rock(0x783918,0,.21,0,3.4,1.09,1.39)
  s.rock(0xffc564,0,.63,0,3.59,.91,1.5)
  s.box(0x513549,0,3.71,0,.15,6,.15)
  for(const j of [-1,1]){
    const p=new T.Shape()
    p.moveTo(.23*j,1.9);p.lineTo(j*2.83,1.9);p.lineTo(.23*j,j>0?6.5:5.4)
    s.part(new T.ExtrudeGeometry(p,{depth:.19,bevelEnabled:false}),j>0?0xfffef7:0xff6652,0,0,0)
  }
  s.box(0xf53025,.63,6.83,0,1.34,.52,.1)
  const m=s.build(b.parent,b.material)
  m.position.set(x,0,z)
  m.rotation.y=yaw
  return m
}

export function terrain(parent,material){
  const b=new Sculpt()
  // Layered sea shallows and small wave crests, seeded so a reconnect
  // preserves exactly the same coast.
  b.box(0x078ab9,0,-1.12,0,360,1,360)
  for(const [r,color,y] of [[51,0x0eafd0,-.59],[48.7,0x52ddd9,-.56],[42.7,0x15bccc,-.53],
    [39.6,0x029ac0,-.5],[34.8,0x11bbcd,-.47],[33.4,0x5be0cc,-.44],[24.8,0x17bfc5,-.41],[23.6,0x078fad,-.38]])
    b.drum(color,0,y,0,r,r,.03,96)
  let seed=42
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<610;i++){
    const x=rand()*150-75,z=rand()*145-72
    b.box(i%7?0x42d8e4:0xb1fff0,x,-.29,z,.44+rand()*1.46,.05,rand()*.22+.08,0,rand()*.22-.11)
  }
  for(const n of nodes)pier(b,n)
  for(const [x,z,r,type] of [[14,-8,7.1,'light'],[-13.6,9.5,6.65,'village'],[-6,17.5,3.15],
    [10,-17.4,3.4],[-45,-39,10,'light'],[46,40,11,'village'],[49,-37,7],[-49,38,7.5]]){
    atoll(b,x,z,r,type)
  }
  for(const [x,z] of [[-15,-13],[2,-18],[16,11],[-4,10],[17,5],[-8,1],[-14,17],[20,-1]]){
    b.rock(0x557e87,x,.37,z,1.33,1.76,1.46,0,.89)
    b.rock(0x82b5b7,x+1.4,.2,z+.13,.67,.86,.91)
  }
  // Start pennant and directional marks in the water between the courses.
  b.drum(0x854122,-35.39,5,-2,.18,.24,8)
  b.ball(0xffcc34,-35.39,9.34,-2,.45,.48,.45)
  b.box(0xff4224,-36.99,8.11,-2,3.28,1.91,.22,0,0,.085)
  b.box(0xfff3da,-36.14,8.11,-1.87,.34,1.68,.06)
  for(let i=0;i<12;i++){
    const a=(i+.5)*Math.PI/6
    for(const k of [-1,1])for(const j of [-1,1]){
      const angle=a+k*.024,[x,z]=polar(angle,36.6+j*.52)
      b.box(0xbaffed,x,-.14,z,.52,.23,1.69,0,-angle+j*.68)
    }
  }
  b.build(parent,material)
  const boats=[sail({parent,material},-36,42,-.6),sail({parent,material},38,-43,-.56),sail({parent,material},14,33,.58)]
  return t=>boats.forEach((m,i)=>{
    m.position.y=.18*Math.sin(.002*t+i)
    m.rotation.z=.083*Math.cos(.0026*t+i)
  })
}
