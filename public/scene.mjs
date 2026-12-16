import * as T from './engine/three.module.min.js'
import {diceTray} from './dice.mjs'
import {terrain} from './archipelago.mjs'
import {figurine,silks} from './miniatures.mjs'
import {clamp} from './route.mjs'

export function scene(canvas,players){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'})
  const world=new T.Scene()
  const camera=new T.OrthographicCamera(-52,52,45,-45,1,400)
  const key=new T.DirectionalLight(0xfff4e2,2.26)
  key.position.set(-40,70,28)
  world.add(new T.HemisphereLight(0xfffafa,0xafcbff,1.74),key)
  const matte=new T.MeshLambertMaterial({vertexColors:true})
  const porcelain=new T.MeshPhongMaterial({vertexColors:true,shininess:28,specular:0x27202a})
  const dice=diceTray(porcelain)
  const sail=terrain(world,matte)
  const mesh=(geo,color,opacity=1)=>{
    const m=new T.Mesh(geo,new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1}))
    world.add(m)
    return m
  }
  const circle=(inner,outer,color,opacity)=>{
    const m=mesh(new T.RingGeometry(inner,outer,40),color,opacity)
    m.rotation.x=-Math.PI/2
    return m
  }
  const actors=players.map((p,i)=>({
    ...figurine(world,p.avatar,i,porcelain),
    shadow:circle(0,2.52,0x53263c,.31),rim:circle(1.9,2.34,silks[i],.95)
  }))
  const marker=mesh(new T.OctahedronGeometry(.81),0xff4721)
  marker.material.dispose()
  marker.material=new T.MeshPhongMaterial({color:0xff7922,emissive:0xb42809,flatShading:true})
  const pulse=circle(.81,1,0xffffee,.9)
  const dust=Array.from({length:24},(_,i)=>mesh(new T.OctahedronGeometry(1),[0xfffbad,0xff8e14,0xffffff,0x39f2e2][i%4]))
  let width,height
  function draw(frame){
    const {w,h,t,view,pieces,turn,impact}=frame
    if(w!==width||h!==height){
      width=w;height=h
      renderer.setPixelRatio(Math.min(2,devicePixelRatio))
      renderer.setSize(w,h,false)
    }
    const {x,y,z,sin,cos,scale}=view
    camera.right=w/scale/2
    camera.left=-camera.right
    camera.top=h/scale/2
    camera.bottom=-camera.top
    camera.position.set(x,y+sin*180,z+cos*180)
    camera.lookAt(x,y,z)
    camera.updateProjectionMatrix()
    sail(t)
    marker.visible=false
    actors.forEach(({root,pose,shadow,rim},i)=>{
      const a=pieces[i]
      root.visible=shadow.visible=rim.visible=!!a
      if(!a)return
      root.scale.setScalar(a.size)
      root.position.set(a.x,a.y+a.lift*4.65,a.z)
      pose(t,a.lift,a.squat,a.yaw,a.index)
      shadow.position.set(a.x+.15,a.y+.13,a.z+.12)
      shadow.scale.setScalar(a.size*(1-.33*a.lift))
      shadow.material.opacity=.32-.19*a.lift
      rim.position.set(a.x,a.y+.16,a.z)
      rim.scale.setScalar(a.size*(i===turn?1.13+.06*Math.sin(t*.006):.95))
      if(i===turn){
        marker.visible=true
        marker.position.set(a.x,a.y+4.65*a.lift+(players[i].avatar===1?9.7:8.5)*a.size+.44*Math.sin(t*.006),a.z-.84*a.size)
        marker.scale.set(.95,1.45,.95)
        marker.rotation.y=t*.004
      }
    })
    pulse.visible=!!impact
    if(impact){
      const {point,age,final}=impact
      pulse.position.set(point.x,point.y+.26,point.z)
      pulse.scale.setScalar(1+age*(final?7.3:3.4))
      pulse.material.opacity=1-age
    }
    dust.forEach((d,i)=>{
      d.visible=!!impact&&(impact.final||i<9)
      if(!d.visible)return
      const {point,age,final}=impact
      const a=clamp(age*(1+i%5*.095)),theta=i*2.4
      const radius=1.78+(1-(1-a)**2)*(final?5.1:2.3)
      d.position.set(point.x+radius*Math.cos(theta),point.y+.12+4*a*(1-a)*(1+i%4)*(final?1.94:.76),point.z+radius*Math.sin(theta))
      d.rotation.set(2*a,theta,4*a)
      d.scale.setScalar((1-a)*(final?.57:.38))
    })
    renderer.render(world,camera)
    if(frame.toss)dice.draw(renderer,w,h,frame.toss)
  }
  return {draw,dispose(){
    const assets=new Set()
    for(const layer of [world,dice.tray])layer.traverse(o=>{if(o.isMesh){assets.add(o.geometry);assets.add(o.material)}})
    assets.forEach(a=>a.dispose())
    renderer.dispose()
  }}
}
