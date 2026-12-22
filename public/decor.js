import * as T from 'three'
import {pi,group,texture,grain,mesh,box,cyl,ball,plane} from './model.js'

// Small things that make the house look lived in. Each takes the group it goes
// in and c, which turns a color into a material lit by that room.

// A flat slab with rounded corners, like a seat or a sink.
export function slab(p,m,x,y,z,w,h,d,r){
  const s=new T.Shape(),a=w/2,b=d/2
  s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b)
  s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b)
  const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:5})
  g.rotateX(-pi/2)
  return mesh(p,g,m,x,y-h/2,z)
}
// A cable, a bent pipe or a scroll through the given points.
export function tube(p,m,points,r=.004,segments=20,sides=6){
  const line=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)))
  return mesh(p,new T.TubeGeometry(line,segments,r,sides),m)
}
// A plump cushion with soft corners.
export function cushion(p,m,x,y,z,w,h,d){
  const g=new T.SphereGeometry(1,24,14),v=g.attributes.position
  const square=n=>Math.sign(n)*Math.abs(n)**.5
  for(let i=0;i<v.count;i++){
    const a=square(v.getX(i)),b=square(v.getZ(i))
    v.setXYZ(i,a*w/2,v.getY(i)*h/2,b*d/2)
  }
  g.computeVertexNormals()
  return mesh(p,g,m,x,y,z)
}
export function outlet(p,c,x,y=.33){
  box(p,c(0xf0eee7),x,y,.004,.072,.115,.008)
  for(const s of [-1,1])box(p,c(0x8f8b84),x,y+s*.026,.0085,.022,.026,.002)
}
export function lightSwitch(p,c,x,y=1.16){
  box(p,c(0xf0eee7),x,y,.004,.074,.118,.008);box(p,c(0xdcd9d0),x,y,.009,.03,.062,.006)
}
// A grate in the floor, long along x.
export function floorVent(p,c,x,z,color=0x6d5c49,turned=false){
  const g=group(p,x,0,z)
  if(turned)g.rotation.y=pi/2
  box(g,c(color),0,.003,0,.32,.006,.13)
  for(let i=-7;i<=7;i++)box(g,c(0x1d1713),i*.019,.0065,0,.008,.001,.095)
}
export function wallGrille(p,c,x,y,w,h){
  box(p,c(0xe6e4dc),x,y,.005,w,h,.01)
  for(let i=1;i<h/.024;i++)box(p,c(0x9b9a94),x,y-h/2+i*.024,.011,w-.04,.009,.003)
}
export function bottle(p,c,x,y,z,color,h=.17,r=.026,cap=0xf2f0ea){
  cyl(p,c(color),x,y+h*.4,z,r,h*.8,r,12);cyl(p,c(color),x,y+h*.85,z,r,h*.1,r*.45,12);cyl(p,c(cap),x,y+h*.95,z,r*.42,h*.12,r*.42,10)
}
// A bronze candlestick lamp with a tall shade.
export function bronzeLamp(p,c,x,y,z,{shade=0xd9cba8,base=0x4b3f36,round=false,tall=.3}={}){
  const m=c(base)
  cyl(p,m,x,y+.012,z,.062,.024);cyl(p,m,x,y+.035,z,.04,.024,.022)
  cyl(p,m,x,y+.04+tall/2,z,.008,tall)
  for(const [at,r] of [[.07,.024],[.11,.014],[tall*.55,.021],[tall*.8,.016],[tall,.013]])ball(p,m,x,y+.03+at,z,r,r*.8,r)
  if(round)cyl(p,c(shade),x,y+.14+tall,z,.13,.2,.105)
  else mesh(p,new T.CylinderGeometry(.115,.15,.21,4,1),c(shade),x,y+.14+tall,z).rotation.y=pi/4
}
export function suitcase(p,c,x,z,turn){
  const g=group(p,x,0,z),shell=c(0x1d1d20),edge=c(0x2b2b2f)
  g.rotation.y=turn
  box(g,shell,0,.38,0,.44,.62,.27,.05)
  for(let i=-3;i<=3;i++)for(const s of [-1,1])box(g,edge,i*.055,.38,s*.136,.02,.52,.008)
  box(g,edge,0,.38,0,.446,.6,.012)
  for(const s of [-1,1]){
    cyl(g,c(0xa9a9ac),s*.09,.8,-.08,.008,.26)
    for(const e of [-1,1]){cyl(g,c(0x111113),s*.16,.03,e*.09,.028,.03).rotation.z=pi/2;box(g,edge,s*.16,.06,e*.09,.04,.03,.04)}
  }
  box(g,c(0xc9c9cb),0,.93,-.08,.2,.024,.026);box(g,edge,0,.7,.02,.14,.02,.03)
}
export function backpack(p,c,x,z,turn){
  const g=group(p,x,0,z),m=c(0x17181b),dark=c(0x25262b)
  g.rotation.y=turn
  const body=cushion(g,m,0,.2,0,.34,.27,.5);body.rotation.x=pi/2-.18
  cushion(g,dark,0,.14,.12,.27,.12,.26).rotation.x=pi/2-.1
  tube(g,dark,[[-.05,.4,-.06],[-.04,.46,-.07],[.04,.46,-.07],[.05,.4,-.06]],.009)
  for(const s of [-1,1])tube(g,dark,[[s*.08,.38,-.1],[s*.15,.33,-.21],[s*.18,.15,-.24],[s*.2,.02,-.2],[s*.15,.03,-.1]],.015)
  tube(g,c(0xb9bdc2),[[-.11,.24,.155],[0,.29,.165],[.11,.24,.155]],.004)
}
// Loose folds in bedding, drawn as soft lines over one color.
export const bedding=(color,{wrinkles=60,strength=.1,quilt=0}={})=>texture(512,512,(c,w,h)=>{
  c.fillStyle=color;c.fillRect(0,0,w,h)
  if(quilt)for(let y=0;y<h;y+=quilt)for(let x=0;x<w;x+=quilt){
    c.fillStyle='#ffffff55';c.fillRect(x,y,quilt-2,quilt-2);c.fillStyle='#56606c14';c.fillRect(x,y+quilt-2,quilt,2);c.fillRect(x+quilt-2,y,2,quilt)
  }
  c.filter='blur(5px)'
  for(let i=0;i<wrinkles;i++){
    const x=Math.random()*w,y=Math.random()*h,long=60+Math.random()*170,a=Math.random()*.9-.2
    for(const [shift,tone] of [[0,`rgba(0,0,0,${strength})`],[7,`rgba(255,255,255,${strength})`]]){
      c.strokeStyle=tone;c.lineWidth=5+Math.random()*6;c.beginPath();c.moveTo(x,y+shift)
      c.quadraticCurveTo(x+long*.5,y+shift+a*long*.2+Math.random()*24,x+Math.cos(a)*long,y+shift+Math.sin(a)*long);c.stroke()
    }
  }
  c.filter='none'
  grain(c,w,h,8)
})
// What hangs on the walls, in the colors of the real ones.
export const woods=()=>texture(420,460,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#aeb4a2');g.addColorStop(.45,'#7d8a6e');g.addColorStop(1,'#46503a')
  c.fillStyle=g;c.fillRect(0,0,w,h)
  for(let i=0;i<34;i++){
    const x=Math.random()*w,wide=2+Math.random()*9,v=70+Math.random()*70
    c.fillStyle=`rgba(${v},${v+6},${v-10},.55)`;c.fillRect(x,0,wide,h*(.5+Math.random()*.25))
  }
  for(let i=0;i<620;i++){
    const y=h*Math.random()**.8
    c.fillStyle=(y<h*.5?['#6f7f5a66','#c6c9b266','#54633f66','#8a955f55']:['#8c9455aa','#39432eaa','#a7a064aa','#2c3626aa'])[i%4]
    c.beginPath();c.ellipse(Math.random()*w,y,4+Math.random()*17,3+Math.random()*9,Math.random()*3,0,2*pi);c.fill()
  }
  // A pale stream runs down to the front.
  c.fillStyle='#d8d6bfcc';c.beginPath();c.moveTo(w*.5,h*.52);c.bezierCurveTo(w*.42,h*.68,w*.74,h*.72,w*.55,h);c.lineTo(w*.9,h);c.bezierCurveTo(w*.86,h*.74,w*.5,h*.7,w*.54,h*.52);c.fill()
  grain(c,w,h,20)
})
export const skyline=()=>texture(480,460,(c,w,h)=>{
  c.fillStyle='#d3d5d1';c.fillRect(0,0,w,h)
  for(let i=0;i<90;i++){c.fillStyle=['#f1f0ea88','#aebbc277','#c9c3b588'][i%3];c.fillRect(Math.random()*w-30,Math.random()*h,40+Math.random()*90,8+Math.random()*46)}
  for(let i=0;i<46;i++){
    const wide=12+Math.random()*34,tall=h*(.16+Math.random()*.42),x=Math.random()*w-10,low=h*(.7+Math.random()*.12)
    c.fillStyle=['#5f6f7bcc','#8d9aa2cc','#eeece4dd','#b8935acc','#39464fcc','#a9b7bfcc'][i%6];c.fillRect(x,low-tall,wide,tall)
  }
  for(let i=0;i<70;i++){c.fillStyle=['#f4f2ec99','#93a1a988','#cba25d66'][i%3];c.fillRect(Math.random()*w,h*(.72+Math.random()*.28),14+Math.random()*60,3+Math.random()*9)}
  grain(c,w,h,16)
})
export const photo=()=>texture(300,400,(c,w,h)=>{
  c.fillStyle='#8b8d8f';c.fillRect(0,0,w,h)
  for(let i=0;i<900;i++){const v=20+Math.random()*210;c.fillStyle=`rgba(${v},${v},${v},.4)`;c.fillRect(Math.random()*w,Math.random()*h,3+Math.random()*26,2+Math.random()*14)}
  c.fillStyle='#1d1e20aa';c.beginPath();c.moveTo(0,h);c.lineTo(0,h*.55);c.quadraticCurveTo(w*.4,h*.35,w,h*.7);c.lineTo(w,h);c.fill()
  grain(c,w,h,26)
})
