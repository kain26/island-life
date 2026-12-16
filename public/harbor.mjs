// All coordinates belong to the original harbor. The canvas scales with the
// same centered cover crop as the static fallback, including on narrow screens.
const tau=Math.PI*2
const {sin,cos,round}=Math
const boat=new Path2D('M1182 588L1187 586L1253 470L1254 452L1263 452L1263 458L1307 459L1304 475L1266 475L1321 589L1291 590L1301 602L1331 601L1334 590L1341 590L1339 603L1344 604L1338 625L1200 628L1191 602L1182 597Z')

function mill(c,t){
  // Hide the painted vanes with adjacent cloud, roof and stucco textures.
  c.save()
  c.clip(new Path2D('M1506 164L1524 137L1554 172L1580 118L1607 135L1564 179L1608 200L1591 226L1558 191L1532 239L1507 226L1548 184Z'))
  const sky=c.createLinearGradient(0,120,0,240)
  sky.addColorStop(0,'#c6cefa')
  sky.addColorStop(.55,'#b5caf9')
  sky.addColorStop(1,'#b8d2fc')
  c.fillStyle=sky
  c.fillRect(1504,117,105,125)
  c.fillStyle='#fff2bf'
  c.fillRect(1556,184,54,45)
  c.fillStyle='#a25127'
  c.fillRect(1566,210,4,7)
  c.fillStyle='#e5b27c'
  c.fillRect(1589,184,20,45)
  c.fillStyle='#773427'
  c.fillRect(1556,183,54,8)
  c.restore()
  c.save()
  c.translate(1557,183)
  c.rotate(.6+t*.55)
  for(let i=0;i<4;i++){
    c.rotate(Math.PI/2)
    c.fillStyle='#80361b'
    c.fillRect(-2,-67,4,69)
    c.beginPath()
    c.moveTo(-2,-14);c.lineTo(-11,-65);c.lineTo(10,-65);c.lineTo(3,-14)
    c.closePath()
    c.fillStyle='#fffbed';c.fill()
    c.strokeStyle='#793014';c.lineWidth=2;c.stroke()
    c.fillStyle='#c5794b'
    c.fillRect(-1,-65,2,51)
    for(let j=24;j<65;j+=10)c.fillRect(-j/6,-j,j/3,2)
  }
  c.fillStyle='#54230f';c.fillRect(-5,-5,10,10)
  c.fillStyle='#ffb742';c.fillRect(-2,-2,4,4)
  c.restore()
}

function sail(c,image,t){
  const swell=sin(2.1*t)
  // Keep the coastline stationary behind the rocking boat.
  c.save()
  c.clip(boat)
  c.drawImage(image,1160,451,88,178,1180,451,86,178)
  c.drawImage(image,1323,451,75,178,1266,451,81,178)
  c.drawImage(image,1212,444,42,20,1263,456,45,20)
  c.drawImage(image,1040,590,140,39,1182,590,165,39)
  c.restore()
  c.save()
  c.translate(1262,617+3.5*swell)
  c.rotate(.025*sin(t*2.1+.9))
  c.translate(-1262,-617)
  c.clip(boat)
  c.drawImage(image,1180,451,168,180,1180,451,168,180)
  c.restore()
  c.fillStyle='#e2ffff'
  for(let i=0;i<12;i++){
    const u=(i/12+t*.39)%1
    c.globalAlpha=1-u
    c.fillRect(1197+u*180,round(627+swell*3+sin(i*7)*3),15,2)
  }
  c.globalAlpha=1
}

function beacon(c,t){
  const angle=t*.94,x=cos(angle)
  c.save()
  c.translate(264,220)
  c.scale(x,1)
  const light=c.createLinearGradient(0,0,370,0)
  light.addColorStop(0,'#fff6aebf');light.addColorStop(1,'#fffde400')
  c.fillStyle=light
  c.beginPath();c.moveTo(0,-4);c.lineTo(370,-64);c.lineTo(370,56);c.lineTo(0,4);c.fill()
  c.restore()
  const glow=c.createRadialGradient(264,220,4,264,220,56)
  glow.addColorStop(0,'#fffbe3');glow.addColorStop(.35,'#ffdc70aa');glow.addColorStop(1,'#ffc42c00')
  c.globalAlpha=.35+.65*Math.max(0,sin(angle))**6
  c.fillStyle=glow;c.fillRect(208,164,112,112);c.globalAlpha=1
}

// Two schools of flying fish break the surface, with a staggered splash.
function leap(c,t,x,y,dir){
  if(t<0||t>1.45)return
  c.save()
  c.translate(x,y);c.scale(dir,1)
  if(t<1){
    c.save()
    c.translate(110*t,-208*t*(1-t))
    c.rotate(Math.atan2(208*(2*t-1),110))
    c.fillStyle='#055684';c.fillRect(-10,-6,18,12);c.fillRect(-8,-8,13,16)
    c.fillRect(-16,-5,6,10)
    c.fillStyle='#21caf1';c.fillRect(-9,-4,17,7);c.fillRect(-6,-6,11,2)
    c.fillStyle='#fffedf';c.fillRect(-7,2,13,4);c.fillRect(3,-4,4,4)
    c.fillStyle='#163954';c.fillRect(5,-3,2,3)
    c.restore()
  }
  for(const start of [0,.96]){
    const u=(t-start)*2
    if(u<0||u>1)continue
    c.globalAlpha=1-u
    c.fillStyle='#fff'
    const at=start*110
    for(let i=-3;i<=3;i++)c.fillRect(at+i*u*13,-(92-16*Math.abs(i))*u*(1-u),4,5)
    c.strokeStyle='#edffff';c.lineWidth=2
    c.beginPath();c.ellipse(at,1,36*u,7*u,0,0,tau);c.stroke()
  }
  c.restore()
}

function surf(c,t){
  for(let i=0;i<150;i++){
    const x=185+i*743%1410
    const y=590+i*317%331
    if((x<630&&y>638)||(x>930&&y>915-(x-930)*.4)||(x>1170&&x<1350&&y<632))continue
    const v=(t*.52+i*.618)%1,a=sin(v*Math.PI)**4
    const left=round(x+v*38),top=round(y+3*sin(x+t*2))
    c.globalAlpha=a*.85
    c.fillStyle=i%3?'#ecffff':'#53efff'
    c.fillRect(left,top,round(4+a*22),2)
    if(i%5===0)c.fillRect(left+10,top-round(a*6),3,round(a*14))
  }
  c.globalAlpha=1
  for(let i=0;i<2;i++){
    leap(c,(t+1)%8-i*.32,378,676+i*17,1)
    leap(c,(t+6)%8-i*.32,1140,774+i*16,-1)
    leap(c,(t+4)%8-i*.32,744,821+i*19,1)
  }
}

export function mountHarbor(canvas){
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const image=new Image()
  const c=canvas.getContext('2d')
  if(!c)return
  let frame,previous=-Infinity
  function draw(now){
    frame=requestAnimationFrame(draw)
    if(now-previous<1000/25)return
    previous=now
    const t=now/1000
    c.drawImage(image,0,0)
    mill(c,t)
    beacon(c,t)
    sail(c,image,t)
    surf(c,t)
  }
  function sync(){
    cancelAnimationFrame(frame)
    canvas.hidden=motion.matches
    if(!motion.matches&&!document.hidden&&image.naturalWidth)frame=requestAnimationFrame(draw)
  }
  image.onload=sync
  image.src='assets/harbor.png'
  motion.addEventListener('change',sync)
  document.addEventListener('visibilitychange',sync)
  sync()
  return ()=>{
    image.onload=null
    cancelAnimationFrame(frame)
    motion.removeEventListener('change',sync)
    document.removeEventListener('visibilitychange',sync)
  }
}
