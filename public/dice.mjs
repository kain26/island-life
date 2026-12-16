import * as T from './engine/three.module.min.js'
import {Sculpt} from './miniatures.mjs'
import {diePose,impacts} from './journey.mjs'
import {clamp,ease} from './route.mjs'

const pips=[[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]]
// Consecutive pairs on opposite faces sum to seven.
const faces=[[0,0],[0,1],[-1,0],[1,0],[0,-1],[0,2]]
const orient=faces.map(([x,y])=>new T.Quaternion().setFromEuler(
  new T.Euler(x*Math.PI/2,y*Math.PI/2,0)))
function ivory(parent,material){
  const s=new Sculpt(),box=new T.BoxGeometry(2,2,2,10,10,10)
  const vertices=box.attributes.position
  const v=new T.Vector3(),inside=new T.Vector3()
  for(let i=0;i<vertices.count;i++){
    v.fromBufferAttribute(vertices,i)
    inside.copy(v).clampScalar(-.77,.77)
    v.sub(inside).setLength(.23).add(inside)
    vertices.setXYZ(i,v.x,v.y,v.z)
  }
  box.computeVertexNormals()
  s.part(box,0xfff4dc,0,0,0)
  pips.forEach((points,f)=>{
    for(const index of points){
      const p=new T.Vector3((index%3-1)*.5,(Math.floor(index/3)-1)*.5,1)
      p.applyQuaternion(orient[f])
      const r=f===0?.28:.175
      const [x,y]=faces[f]
      s.ball(f===0||f===3?0xe83323:0x102448,p.x,p.y,p.z,r,r,.046,x*Math.PI/2,y*Math.PI/2)
    }
  })
  return s.build(parent,material)
}

// The dice have their own camera so tracking the board never hides the roll.
export function diceTray(material){
  const tray=new T.Scene(),lens=new T.OrthographicCamera(-10,10,10,-10,.1,60)
  lens.position.z=20
  const sun=new T.DirectionalLight(0xfff5df,2.24)
  sun.position.set(-5,8,6)
  tray.add(sun,new T.HemisphereLight(0xfaffff,0xabbbff,1.91))
  const veil=new T.Mesh(new T.PlaneGeometry(40,60),new T.MeshBasicMaterial({color:0x052844,transparent:true,depthWrite:false}))
  veil.position.z=-6
  tray.add(veil)
  const first=ivory(tray,material)
  const dice=Array.from({length:4},(_,i)=>{
    const pivot=new T.Group()
    const mesh=i?first.clone():first
    pivot.add(mesh)
    tray.add(pivot)
    const shadow=new T.Mesh(new T.CircleGeometry(1,40),new T.MeshBasicMaterial({
      color:0x05273d,transparent:true,depthWrite:false}))
    const ripple=new T.Mesh(new T.RingGeometry(.94,1,48),new T.MeshBasicMaterial({
      color:0xffed94,transparent:true,depthWrite:false}))
    tray.add(shadow,ripple)
    return {pivot,mesh,shadow,ripple}
  })
  function draw(renderer,w,h,{dice:values,time,ms}){
    const zoom=w<500?6.6:7.9
    lens.left=-zoom;lens.right=zoom;lens.top=zoom*h/w;lens.bottom=-lens.top
    lens.updateProjectionMatrix()
    const finish=ease((time-.82)/.18)
    const fade=1-finish
    veil.material.opacity=.24*fade
    dice.forEach(({pivot,mesh,shadow,ripple},i)=>{
      pivot.visible=shadow.visible=ripple.visible=i<values.length
      if(!pivot.visible)return
      mesh.quaternion.copy(orient[values[i]-1]).invert()
      const {x,y,lift,rx,ry,rz}=diePose(ms,i,values.length)
      pivot.position.set(x,y+lift*.94,lift)
      pivot.rotation.set(rx,ry,rz,'ZXY')
      pivot.scale.setScalar((1+lift*.065)*fade)
      shadow.position.set(x,y-.77,-3)
      shadow.scale.set(1.32+lift*.18,.68+lift*.08,1)
      shadow.material.opacity=.48*fade/(1+lift*1.9)
      const contact=impacts.findLast(t=>ms>=t)
      const age=contact===undefined?1:clamp((ms-contact)/260)
      const radius=1+ease(age)*1.24
      ripple.position.set(x,y-.65,-2.9)
      ripple.scale.set(radius,radius*.64,1)
      ripple.material.opacity=.85*(1-age)**2
    })
    renderer.autoClear=false
    renderer.clearDepth()
    renderer.render(tray,lens)
    renderer.autoClear=true
  }
  return {tray,draw}
}
