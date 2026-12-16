import * as T from './engine/three.module.min.js'

// Bake rigid parts into one vertex-coloured mesh per joint. All scales are
// world units. +Y is up and the neutral pose faces the camera along +Z.
export class Sculpt {
  positions=[]
  normals=[]
  colors=[]
  part(shape,tint,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0){
    const geo=shape.index?shape.toNonIndexed():shape
    geo.scale(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    const {position,normal}=geo.attributes
    this.positions.push(...position.array)
    this.normals.push(...normal.array)
    const c=new T.Color(tint)
    for(let i=0;i<position.count;i++)this.colors.push(c.r,c.g,c.b)
  }
  ball(tint,...args){this.part(new T.SphereGeometry(1,14,10),tint,...args)}
  rock(tint,...args){this.part(new T.DodecahedronGeometry(1),tint,...args)}
  box(tint,...args){this.part(new T.BoxGeometry(),tint,...args)}
  drum(tint,x,y,z,top,bottom,h,n=12,ry=0){
    this.part(new T.CylinderGeometry(top,bottom,h,n),tint,x,y,z,1,1,1,0,ry)
  }
  build(parent,material){
    const geometry=new T.BufferGeometry()
    for(const [k,values] of [['position',this.positions],['normal',this.normals],['color',this.colors]]){
      geometry.setAttribute(k,new T.Float32BufferAttribute(values,3))
    }
    const mesh=new T.Mesh(geometry,material)
    parent.add(mesh)
    return mesh
  }
}

const white=0xfff6df,black=0x25182a,pink=0xff8780,brown=0x6b352f
const fur=[0xff9627,0xfffefe,0xc47b42,0x76d64b,0xffcf58,0xffd566,0xd38b4d]
export const silks=[0xff5231,0x249cf5,0xf74597,0x1cc995,0x985af7,0xff8b19]
export function figurine(parent,id,seat,material){
  const root=new T.Group(),torso=new T.Group()
  parent.add(root)
  root.add(torso)
  const [cat,rabbit,bear,frog,lulu,mei,pony]=fur.map((_,i)=>id===i)
  const citrus=lulu||mei
  const coat=fur[id],silk=silks[seat]
  const b=new Sculpt(),f=new Sculpt()
  const feet=[]
  b.ball(coat,0,1.83,0,1.38,1.52,1.17)
  if(citrus){
    if(mei){
      b.drum(white,0,1.06,0,1.58,1.82,.32,24)
      b.drum(0xff94b2,0,1.79,0,1.08,1.79,1.5,24)
      b.ball(0x94cdff,0,2.09,0,1.47,.22,1.47)
      for(const x of [-1,1])b.ball(white,x*.41,2.4,1.13,.5,.35,.16)
    }else{
      b.ball(0xff872a,0,1.18,0,1.45,.78,1.23)
      b.ball(0x498648,0,2,1.12,1.47,.11,.13,0,0,.49)
      b.ball(0x87ba49,-.85,1.54,1.21,.68,.63,.3)
      b.ball(white,-.85,1.4,1.37,.56,.43,.21)
      for(const x of [-1,1])b.ball(black,-.85+x*.24,1.68,1.52,.085,.1,.06)
      b.ball(pink,-.85,1.5,1.57,.14,.08,.07)
    }
  }else{
    b.ball(white,0,1.72,.65,1,1.14,.67)
    b.ball(silk,0,2.55,0,1.64,.5,1.42)
    b.ball(0xffd632,0,2.34,1.33,.33,.33,.21)
    b.ball(silk,-1.14,2.28,-1,.53,.37,1.44,-.3,.65)
  }
  if(cat||pony||rabbit)b.ball(pony?brown:coat,1.16,1.7,-1.07,.49,.5,pony?1.83:1.3,.38,-.65)
  for(const sign of [-1,1]){
    const x=sign
    const leg=new Sculpt()
    leg.ball(citrus?coat:pony?brown:white,0,-.68,.19,.63,.54,.86)
    leg.ball(coat,0,-.31,0,.52,.65,.51)
    const joint=leg.build(root,material)
    joint.position.set(x*.71,1.19,0)
    feet.push(joint)
    b.ball(coat,x*1.38,1.98,.18,.51,.91,.62,-.22,0,x*.36)
  }
  b.build(torso,material)
  f.ball(coat,0,0,0,2.18,1.92,1.8)
  if(cat){
    f.ball(white,0,-.64,.92,1.72,1.1,.94)
    for(let i=-1;i<=1;i++)f.ball(0xc45821,i*.61,1.34,1.06,.16,.5,.23,.33,0,i*.27)
  }
  if(pony){
    for(let i=0;i<5;i++)f.ball(brown,-.25,1.65-i*.14,.98-i*.75,.75,.59,.89)
    f.ball(white,0,.14,1.71,.37,1.19,.22)
    f.ball(brown,-.52,1.40,1.3,1,.48,.45,0,0,.45)
    f.ball(0xffc395,0,-.69,1.51,1.43,.93,.94)
  }
  for(const sign of [-1,1]){
    if(cat||pony){
      f.part(new T.ConeGeometry(.94,2,5),coat,sign*1.48,1.47,-.14,1,1,.78,0,0,-sign*.34)
      f.part(new T.ConeGeometry(.52,1.05,4),pink,sign*1.52,1.55,.28,1,1,.6,0,0,-sign*.34)
    }
    if(rabbit||bear){
      const y=rabbit?2.22:1.45,h=rabbit?1.83:.82,x=(rabbit?1:1.55)*sign
      f.ball(coat,x,y,-.26,.8,h,.6,0,0,-sign*.23)
      f.ball(rabbit?pink:brown,x,y,.09,.48,h*.78,.41,0,0,-sign*.23)
    }
    if(frog){
      f.ball(coat,sign*1.15,1.18,.31,.97,1,.98)
      f.ball(white,sign*1.15,1.18,.88,.76,.78,.56)
    }
    if(citrus){
      f.ball(coat,sign*1.65,1.14,0,.44,.62,.36,0,0,-sign*.52)
      f.ball(0xe99435,sign*1.7,1.2,.21,.26,.4,.17,0,0,-sign*.52)
      f.ball(white,sign*.94,.38,1.49,.45,.51,.29)
      f.ball(black,sign*.84,.36,1.72,.29,.38,.17)
      f.ball(0xffffff,sign*.84-.08,.52,1.87,.09,.1,.05)
      if(mei)f.ball(0xff698c,-1.25+sign*.47,1.56+sign*.24,.94,.5,.49,.28,0,0,.48)
      continue
    }
    if(pony)f.ball(brown,sign*.55,-.5,2.35,.14,.19,.1)
    const ex=sign*(frog?1.15:1),ey=frog?1.21:.1,ez=frog?1.41:1.63
    f.ball(black,ex,ey,ez,.28,.4,.19)
    f.ball(0xffffff,ex-.07,ey+.12,ez+.15,.097,.12,.07)
    f.ball(pink,sign*1.43,-.48,1.28,.39,.2,.17,0,sign*.48)
    if(bear||cat||rabbit)f.ball(white,sign*.31,-.39,1.69,.53,.47,.35)
  }
  if(citrus){
    f.ball(0xff8c20,0,2.13,0,.67,.53,.62)
    f.ball(0x547a36,.05,2.69,0,.095,.21,.09,0,0,-.22)
    if(mei)f.ball(0xffadc0,-1.25,1.56,1.15,.26,.27,.22)
    f.ball(0xff9e32,0,-.65,1.2,1.63,1.18,1.06)
    const smile=new T.QuadraticBezierCurve3(new T.Vector3(-.43,-.78,2.22),new T.Vector3(0,-1.14,2.25),new T.Vector3(.43,-.78,2.22))
    f.part(new T.TubeGeometry(smile,12,.045,6),brown,0,0,0,1,1,1)
  }
  else if(!pony)f.ball(black,0,-.21,frog?1.79:2.04,frog?.46:.27,frog?.085:.19,.12)
  const head=f.build(torso,material)
  head.position.set(0,4.06,0)
  return {root,pose(t,lift,squat,yaw,phase){
    const breath=.03*Math.sin(t*.0034+seat)
    root.rotation.y=yaw
    torso.scale.set(1+.11*squat,1+breath+.08*lift-.19*squat,1+.13*squat)
    head.rotation.x=-.69+.14*lift+.09*squat
    head.rotation.z=.055*Math.sin(t*.002+seat)+.11*lift
    head.position.y=4.06+.12*lift
    feet.forEach((foot,i)=>foot.rotation.x=lift*(i?1:-1)*(phase%2?1:-1))
  }}
}
