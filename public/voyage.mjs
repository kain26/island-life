import {roomTile} from './life-rules.mjs'
import {avatar} from './sprites.mjs'
import {die} from './art.mjs'
import {sfx} from './sound.mjs'
import {journeyMs,TOSS,diceProgress,SPIN,HOLD,diePose} from './journey.mjs'
import {nodes,grid,atTime,journey,lineup,mix,clamp,ease} from './route.mjs'

const reduce=matchMedia('(prefers-reduced-motion: reduce)')
let active
export function mountMap(state){
  const slot=document.querySelector('.sea-board')
  const g=state?.room.game
  if(!slot||g?.version!==2){
    active?.dispose()
    active=null
    return
  }
  const id=state.room.code+':'+g.players.map(p=>p.id).join(',')
  if(active?.id===id)slot.replaceWith(active.root)
  else {
    active?.dispose()
    active=island(slot,id,g)
  }
  active.update(g)
}

export function moveMap(g,complete){
  active.travel(g,complete)
}

function island(root,id,initial){
  const canvas=root.querySelector('canvas')
  const cells=[...root.querySelectorAll('.space')]
  const start=root.querySelector('.start-sign'),zoom=root.querySelector('.zoom-view')
  const cloud=root.querySelector('.dice-cloud'),status=root.querySelector('.steps')
  const fallback=initial.players.map(p=>{
    const el=document.createElement('span')
    el.className='flat-piece'
    el.innerHTML=avatar(p.avatar)
    root.append(el)
    return el
  })
  let game=initial,party=lineup(game.players),motion,model,frame,closed=false
  let lastTime=-1000,w=0,h=0,closeup=false,projection='',lastStep=''
  root.classList.add('fallback')
  const observer=new ResizeObserver(resize)
  observer.observe(root)
  function resize(){
    w=root.clientWidth;h=root.clientHeight
    projection=''
    paint(performance.now())
  }
  zoom.onclick=()=>{
    closeup=!closeup
    zoom.setAttribute('aria-pressed',String(closeup))
    zoom.textContent=closeup?'全景':'拉近'
    paint(performance.now())
  }
  function twoD(){
    root.classList.add('fallback')
    fallback.forEach(el=>el.hidden=false)
    model?.dispose()
    model=null
    projection=''
  }
  async function init(){
    try{
      const {scene}=await import('./scene.mjs')
      if(closed)return
      model=scene(canvas,initial.players)
      root.classList.remove('fallback')
      fallback.forEach(el=>el.hidden=true)
      resize()
    }catch(e){
      console.warn('使用兼容棋盘',e)
      twoD()
    }
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();twoD()})
  canvas.addEventListener('webglcontextrestored',init)
  init()

  function travel(g,complete){
    const route=journey(g)
    const total=journeyMs(g.path.length)
    const remaining=Math.max(1,Math.min(g.motionMs,total))
    // A late observer can still see every step. Reconnects near the end
    // resume in place instead of replaying several seconds of history.
    const skip=total-remaining>1100?total-remaining:0
    motion={...route,dice:g.dice,complete,remaining,skip,started:performance.now(),total,count:-1}
    if(skip<TOSS&&!reduce.matches){
      cloud.innerHTML=g.dice.map(die).join('')
      cloud.classList.add('show')
      sfx('roll')
    }
    root.style.setProperty('--dice-area',(11+g.dice.length*14)+'%')
    status.hidden=false
    paint(performance.now())
  }

  function paint(now){
    if(closed||!w||!h)return
    lastTime=now
    const still=reduce.matches
    const t=still?0:now
    let turn=game.turn,impact,toss,focus=closeup?1:0,follow
    let positions=party,next='',traversed=[]
    if(motion){
      const m=motion,elapsed=now-m.started
      const ms=m.skip+clamp(elapsed/m.remaining)*(m.total-m.skip)
      turn=m.who
      if(!still&&ms<TOSS)toss={dice:m.dice,ms,time:diceProgress(ms)}
      cloud.style.opacity=toss?clamp((1-toss.time)/.18):0
      const f=atTime(m.stops,ms,m.avatar,m.lengths)
      const final=f.landed===m.stops.length-1
      const a=still?{...m.stops[f.landed],size:m.stops[f.landed].size||1}:f
      positions=[...m.party]
      positions[turn]=a
      if(!still){
        focus=closeup?ease((ms-SPIN-HOLD)/300):f.focus
        if(toss&&!model){
          const {x,y,lift,rz}=diePose(ms,0,1)
          cloud.style.transform=`translate(${x*6}%,${-(y+lift)*6}%) rotate(${rz*90}deg)`
        }
        follow={x:f.x,z:f.z}
        next=f.landed===f.index?f.to.key:''
        const age=f.since/(final?670:300)
        if(f.landed&&age>=0&&age<1)impact={point:m.stops[f.landed],age,final}
      }
      if(ms<TOSS){
        const result=ms>=SPIN
        if(m.result!==result){
          status.textContent=game.players[turn].name+'　'+(result?m.dice.join(' + ')+' 点 · 前进 '+(m.stops.length-1)+' 步':'掷骰中…')
          m.result=result
        }
      }else if(m.count!==f.landed){
        const stop=grid[m.stops[f.landed].key]
        const label=f.landed?roomTile(game,stop).name:stop.key==='plain0'?'起点':stop.name
        status.textContent=game.players[turn].name+'　'+f.landed+' / '+(m.stops.length-1)+' 步 · '+label
        status.dataset.step=f.landed
        if(f.landed)sfx(final?'coin':'step')
        m.count=f.landed
      }
      traversed=m.stops.slice(1,f.landed).map(s=>s.key)
      if(elapsed>=m.remaining){
        motion=null
        status.hidden=true
        cloud.classList.remove('show')
        m.complete()
        return
      }
    }
    root.classList.toggle('tossing',!!toss)
    const pieces=positions.map((a,i)=>a&&({
      lift:0,squat:0,index:0,yaw:.25*Math.sin(i+1),...a
    }))
    const target=follow||pieces[turn]||{x:0,z:0}
    const small=w<500
    const pitch=mix(Math.asin(Math.min(.94,h/w*.94)),.74,focus)
    const scale=w/104*mix(1,small?2.92:2.27,focus)
    const view={x:target.x*focus,y:1.7+2.5*focus,z:target.z*focus,
      cos:Math.cos(pitch),sin:Math.sin(pitch),scale}
    // Overlay the accessible hit areas using exactly the camera projection.
    function project(el,p,ratio=1){
      const x=w/2+(p.x-view.x)*scale
      const y=h/2+((p.z-view.z)*view.sin-(p.y-view.y)*view.cos)*scale
      el.style.transform=`translate(${x}px,${y}px) scale(${scale*104/w*ratio})`
    }
    const signature=[w,h,view.x,view.z,focus].join(':')
    if(projection!==signature){
      projection=signature
      nodes.forEach((p,i)=>project(cells[i],p,1-.18*focus))
      project(start,{x:-32.6,y:2,z:3.65},1-.22*focus)
    }
    // Cull HTML labels that would intersect a projected face.
    const occupied=new Set(pieces.map(a=>a?.key))
    for(const [i,a] of pieces.entries()){
      if(!a)continue
      const top=(game.players[i].avatar===1?8:6.5)*a.size
      for(const n of nodes){
        const dx=Math.abs(n.x-a.x),dy=(n.z-a.z)*view.sin-(n.y-a.y-a.lift*4.65)*view.cos
        if(dx<2.04*a.size+1.86&&dy>-(top*view.cos+2.44)&&dy<1.76)occupied.add(n.key)
      }
    }
    const key=[[...occupied],next,traversed,!!motion,!!pieces.find(a=>a?.key==='plain1')].join('|')
    if(key!==lastStep){
      lastStep=key
      nodes.forEach((n,i)=>{
        const clear=!occupied.has(n.key)
        // The starting dock is wide. Leave the first stop legible above it.
        const aboveDock=n.key==='plain1'&&!clear&&!pieces.some(a=>a?.key==='plain1')&&(!motion||traversed.includes(n.key))
        cells[i].classList.toggle('above-dock',aboveDock)
        cells[i].classList.toggle('occupied',!clear&&!aboveDock)
        cells[i].classList.toggle('next',clear&&n.key===next)
        const numbered=(clear||aboveDock)&&traversed.includes(n.key)
        if(numbered)cells[i].dataset.number=1+traversed.lastIndexOf(n.key)
        cells[i].classList.toggle('traversed',numbered)
      })
    }
    if(model)model.draw({w,h,t,view,pieces,turn,impact,toss})
    else fallback.forEach((el,i)=>{
      const a=pieces[i]
      el.hidden=!a
      if(a){
        project(el,{...a,y:a.y+1.6+4.65*a.lift},a.size)
        const sway=(a.weight||0)*Math.sin((a.cycle||0)*Math.PI*2)
        el.firstElementChild.style.rotate=(sway*9)+'deg'
      }
    })
  }
  function loop(t){
    if(closed)return
    frame=requestAnimationFrame(loop)
    if(motion||(!reduce.matches&&t-lastTime>=48))paint(t)
  }
  frame=requestAnimationFrame(loop)
  return {id,root,travel,
    update(g){
      if(g.phase==='end'){motion=null;status.hidden=true;cloud.classList.remove('show')}
      game=g
      party=lineup(g.players)
      resize()
    },
    dispose(){
      closed=true
      observer.disconnect()
      cancelAnimationFrame(frame)
      model?.dispose()
      document.body.classList.remove('in-transit')
    }
  }
}
