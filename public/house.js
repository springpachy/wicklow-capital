import * as T from 'three'
import {pi,group,texture,grain,mesh,box,cyl,ball,plane,basic,glow} from './model.js'

// The rest of the house, past the kitchen. Everything here uses the entry wall's
// own coordinates: x runs from the kitchen window side to the living room side,
// and -z runs away from the poker room.
//
// These rooms don't use the scene's lights, which belong to the poker room and
// would shine through the walls. Each room has its own lamp and daylight, worked
// out in the shader, so walking through the house adds no cost to the table.

// Floor areas a walker can't enter, as [x from, x to, z from, z to].
export const solids=[]
// Every room by name, for showing where a walker is.
export const rooms=[]
const block=(x,z,w,d)=>solids.push([x-w/2,x+w/2,z-d/2,z+d/2])

const shader=`
  vec3 n=normalize(gl_FrontFacing?vFacing:-vFacing);
  vec3 toLamp=lamp-vAt,toSky=sky-vAt;
  float far=length(toLamp),deep=length(toSky);
  vec3 glowing=ambient*(.88+.12*n.y);
  glowing+=lampColor*(.3+.7*max(0.,dot(n,toLamp/far)))/(1.+.22*far*far);
  glowing+=skyColor*(.25+.75*max(0.,dot(n,toSky/deep)))/(1.+.16*deep*deep);
  // Corners and edges of the room fall into soft shade.
  vec3 edge=smoothstep(vec3(-.12),vec3(.62),min(vAt-low,high-vAt));
  vec3 shade=mix(vec3(1.),.72+.28*edge,1.-abs(n));
  // Bright spots roll off gently, so white bedding and trim keep their shape.
  glowing*=shade.x*shade.y*shade.z;
  diffuseColor.rgb*=glowing*1.06/(1.+.24*glowing*glowing);`
// House coordinates turn into the scene's by a half turn and a shift.
const inScene=([x,y,z])=>new T.Vector3(-x,y,2.8-z)
function glowMaterial(lights,options){
  const m=new T.MeshBasicMaterial(options)
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,lights)
    s.vertexShader='varying vec3 vAt,vFacing;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vAt=(modelMatrix*vec4(transformed,1.)).xyz;
      vFacing=mat3(modelMatrix)*normal;`)
    s.fragmentShader='varying vec3 vAt,vFacing;uniform vec3 lamp,lampColor,sky,skyColor,ambient,low,high;\n'+
      s.fragmentShader.replace('#include <alphamap_fragment>','#include <alphamap_fragment>\n'+shader)
  }
  m.customProgramCacheKey=()=>'house'
  return m
}
const linear=(color,power)=>new T.Color(color).multiplyScalar(power)

const doorTrim=0xeceae3
class Room{
  // bounds are [x from, x to, z from, z to]. Openings belong to a side: n is the
  // far wall (-z), s the near one, w and e the two ends.
  constructor(parent,name,bounds,look){
    const [x0,x1,z0,z1]=bounds,high=look.high||2.6
    Object.assign(this,{name,bounds,high,look,g:group(parent)})
    const [a0,a1,a2,a3]=look.edges||bounds
    const p=inScene([a0,0,a2]),q=inScene([a1,high,a3])
    this.lights={
      lamp:{value:inScene(look.lamp)},lampColor:{value:linear(look.lampColor??0xffe2b8,look.lampPower??.7)},
      sky:{value:inScene(look.sky||look.lamp)},skyColor:{value:linear(look.skyColor??0xe3edf6,look.sky?look.skyPower??.8:0)},
      ambient:{value:linear(look.ambient??0xffffff,look.ambientPower??.55)},
      low:{value:p.clone().min(q)},high:{value:p.clone().max(q)},
    }
    // One material draws everything of a single color, with the color on the shape.
    this.plain=glowMaterial(this.lights,{vertexColors:true})
    this.cloth=glowMaterial(this.lights,{vertexColors:true,side:T.DoubleSide})
    this.colors=new Map()
    rooms.push(this)
    const cx=(x0+x1)/2,cz=(z0+z1)/2,w=x1-x0,d=z1-z0
    this.floor(look.floor,cx,cz,w,d,look.along)
    plane(this.g,this.c(look.ceiling??0xe9e6df),cx,high,cz,w,d).rotation.x=pi/2
    for(const side of 'nswe')this.wall(side)
  }
  // A color, or an image, lit by this room.
  c(color){
    if(!this.colors.has(color)){
      const m=new T.MeshBasicMaterial({color})
      m.userData.plain=true
      this.colors.set(color,m)
    }
    return this.colors.get(color)
  }
  soft(color){
    const m=new T.MeshBasicMaterial({color,side:T.DoubleSide})
    m.userData.plain=true
    return m
  }
  image(map,options={}){return glowMaterial(this.lights,{map,...options})}
  // A group on a wall. Its +z points into the room and x=0 is at the given place.
  on(side,at,y=0){
    const [x0,x1,z0,z1]=this.bounds
    const g=group(this.g,...({n:[at,y,z0],s:[at,y,z1],w:[x0,y,at],e:[x1,y,at]})[side])
    g.rotation.y={n:0,s:pi,w:pi/2,e:-pi/2}[side]
    return g
  }
  floor(kind,x,z,w,d,along){
    const [tones,board]=floors[kind],map=boards(kind,tones,board)
    const o=plane(this.g,this.image(map),x,0,z,w,d,true),{uv}=o.geometry.attributes
    // The boards keep their real size in every room, along either direction.
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i)*w+x,v=uv.getY(i)*d
      if(along)uv.setXY(i,v/2,u/3);else uv.setXY(i,u/2,v/3)
    }
  }
  wall(side){
    const [x0,x1,z0,z1]=this.bounds,{high}=this,across=side==='n'||side==='s'
    const [from,to]=across?[x0,x1]:[z0,z1]
    const color=this.c(this.look.accent?.[side]??this.look.wall),white=this.c(doorTrim)
    // Which way local x runs compared with the house.
    const flip=side==='s'||side==='w'?-1:1
    const g=this.on(side,0),holes=(this.look.holes?.[side]||[]).toSorted((a,b)=>a.from-b.from)
    const put=(a,b,low,top)=>{
      if(b-a>.001 && top-low>.001)plane(g,color,flip*(a+b)/2,(low+top)/2,0,b-a,top-low)
    }
    const solid=(a,b)=>{
      if(b-a<.001)return
      const [lo,hi]={n:[z0-.1,z0],s:[z1,z1+.1],w:[x0-.1,x0],e:[x1,x1+.1]}[side]
      solids.push(across?[a,b,lo,hi]:[lo,hi,a,b])
    }
    let at=from,open=from
    for(const h of holes){
      const low=h.low||0,mid=flip*(h.from+h.to)/2,wide=h.to-h.from
      put(at,h.from,0,high);put(h.from,h.to,h.top,high);put(h.from,h.to,0,low)
      this.board(g,white,flip,at,h.from)
      if(low)this.board(g,white,flip,h.from,h.to)
      else{solid(open,h.from);open=h.to}
      at=h.to
      if(h.bare)continue
      // The lining covers the wall's thickness, and the casing frames it.
      const deep=h.deep||0
      for(const s of [-1,1]){
        if(deep)box(g,white,mid+s*(wide/2-.008),(low+h.top)/2,-deep/2,.016,h.top-low,deep)
        if(!h.plain)box(g,white,mid+s*(wide/2+.035),(h.top+.07)/2,.01,.07,h.top+.07,.026)
      }
      if(deep){
        box(g,white,mid,h.top-.008,-deep/2,wide,.016,deep)
        if(!low)box(g,this.c(0x4a3a30),mid,.003,-deep/2,wide,.012,deep+.03)
      }
      if(!h.plain)box(g,white,mid,h.top+.035,.011,wide+.14,.07,.028)
    }
    put(at,to,0,high);this.board(g,white,flip,at,to);solid(open,to)
  }
  board(g,white,flip,a,b){
    if(b-a>.02)box(g,white,flip*(a+b)/2,.045,.007,b-a,.09,.014)
  }
  // Pieces of one color become a single shape, and pictures join their own kind.
  fuse(){
    const {g}=this,sets=new Map(),color=new T.Color(),at=new T.Matrix4()
    g.updateWorldMatrix(true,true)
    const home=g.matrixWorld.clone().invert(),used=[]
    g.traverse(o=>{
      if(!o.isMesh)return
      const {plain}=o.material.userData
      const m=plain?o.material.side===T.DoubleSide?this.cloth:this.plain:o.material
      if(!sets.has(m))sets.set(m,{position:[],normal:[],uv:[],color:[]})
      const set=sets.get(m),shape=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
      shape.applyMatrix4(at.multiplyMatrices(home,o.matrixWorld))
      for(const key of ['position','normal','uv']){
        const from=shape.attributes[key].array
        for(let i=0;i<from.length;i++)set[key].push(from[i])
      }
      if(plain){
        color.copy(o.material.color)
        for(let i=0;i<shape.attributes.position.count;i++)set.color.push(color.r,color.g,color.b)
      }
      used.push(o)
    })
    for(const o of used)o.removeFromParent()
    for(const [m,set] of sets){
      const shape=new T.BufferGeometry()
      for(const key in set)if(set[key].length)shape.setAttribute(key,new T.Float32BufferAttribute(set[key],key==='uv'?2:3))
      const o=mesh(g,shape,m)
      o.castShadow=o.receiveShadow=false
    }
  }
}
// Floor boards by kind: their tones, and a board's width.
const floors={
  honey:[[[196,140,78],[214,160,96],[182,124,64],[205,150,84]],.075],
  gray:[[[96,80,68],[122,104,90],[78,64,55],[108,90,76]],.17],
  dark:[[[72,40,34],[82,46,38],[62,34,30]],.12],
  oak:[[[150,112,76],[164,124,86],[138,102,68]],.08],
}
const boardMaps=new Map()
function boards(kind,tones,board){
  if(boardMaps.has(kind))return boardMaps.get(kind)
  // The image covers 2 by 3 metres and repeats without a seam.
  const map=texture(1024,1536,(c,w,h)=>{
    const rows=Math.round(2/board),wide=w/rows
    for(let row=0;row<rows;row++){
      const first=Math.random()*h
      for(let y=0;y<h-2;){
        const long=Math.min(h-y,(.6+Math.random()*.8)/3*h),rest=h-y-long
        const size=rest<h*.15?h-y:long,v=.9+Math.random()*.18
        const [r,g,b]=tones[Math.floor(Math.random()*tones.length)]
        const paint=top=>{
          c.save();c.beginPath();c.rect(row*wide+.7,top+.7,wide-1.4,size-1.4);c.clip()
          c.fillStyle=`rgb(${r*v},${g*v},${b*v})`;c.fillRect(row*wide,top,wide,size)
          for(let i=0;i<wide*.7;i++){
            c.fillStyle=i%3?'#2010080f':'#ffe0b010'
            c.fillRect(row*wide+Math.random()*wide,top+Math.random()*size-60,.6+Math.random()*2,60+Math.random()*240)
          }
          c.restore()
        }
        c.fillStyle='#1c120c'
        paint(first+y);paint(first+y-h)
        y+=size
      }
    }
    grain(c,w,h,8)
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  boardMaps.set(kind,map)
  return map
}
const blob=texture(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'#000000a0');g.addColorStop(.5,'#00000055');g.addColorStop(1,'#00000000')
  c.fillStyle=g;c.fillRect(0,0,128,128)
})
const under=basic(0xffffff,{map:blob,transparent:true,depthWrite:false})
const contact=(p,x,z,w,d)=>plane(p,under,x,.008,z,w,d,true)

const outside=texture(256,360,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#e2f1ff');g.addColorStop(.6,'#c4ddec');g.addColorStop(1,'#a9bda0')
  c.fillStyle=g;c.fillRect(0,0,w,h)
  const tones=['#d98b3a66','#c7652f55','#e4b04a66','#86a07a55','#9d4a2a44']
  for(let i=0;i<330;i++){
    c.fillStyle=tones[i%5];c.beginPath();c.arc(Math.random()*w,h*(.4+Math.random()*.6),6+Math.random()*13,0,2*pi);c.fill()
  }
})
const daylight=basic(0xffffff,{map:outside})
function drape(r,g,color,x,top,w,h,z=.07,folds=5){
  const shape=new T.PlaneGeometry(w,h,folds*8,1),v=shape.attributes.position
  for(let i=0;i<v.count;i++)v.setZ(i,.026*Math.sin((v.getX(i)/w+.5)*folds*2*pi))
  shape.computeVertexNormals()
  mesh(g,shape,r.soft(color),x,top-h/2,z)
}
// Sheer curtains let the window show through.
let veil
const gauze=()=>veil??=texture(512,256,(c,w,h)=>{
  c.clearRect(0,0,w,h)
  for(let x=0;x<w;x++){
    const fold=.5+.5*Math.sin(x/w*2*pi*9+Math.sin(x/w*17)*1.3),v=214+34*fold
    c.fillStyle=`rgba(${v},${v},${v-3},${.62+.26*fold})`;c.fillRect(x,0,1,h)
  }
})
// A sash window with its curtains. Each curtain is [color, x, width].
function pane(r,side,at,y,w,h,curtains=[],long=y+h/2+.02){
  const g=r.on(side,at),white=r.c(0xf1efe8)
  plane(g,daylight,0,y,.006,w,h)
  for(const s of [-1,1])box(g,white,s*(w/2+.03),y,.02,.07,h+.13,.04)
  for(const e of [-1,0,1])box(g,white,0,y+e*(h/2+.03),.02+(e?0:.004),w+.12,e?.07:.045,.04)
  for(const s of [-1,1])box(g,white,s*w/6,y,.014,.014,h,.012)
  for(const s of [-1,1])box(g,white,0,y+s*h/4,.014,w,.014,.012)
  if(curtains.length){
    const top=y+h/2+.16
    cyl(g,r.c(0x59565a),0,top+.01,.075,.011,w+.75).rotation.z=pi/2
    for(const [color,x,wide,sheer] of curtains){
      if(!sheer){drape(r,g,color,x,top,wide,long+.1,.085,Math.max(3,Math.round(wide/.09)));continue}
      const veil=plane(g,basic(0xffffff,{map:gauze(),transparent:true,depthWrite:false}),x,top-(h+.35)/2,.06,wide,h+.35)
      veil.renderOrder=1
    }
  }
  return g
}
// A door leaf on its hinge. The angle is the direction it points, from +x toward -z.
function leaf(r,x,z,angle,{wide=.74,color=doorTrim,tall=2.01,style='panel'}={}){
  const door=group(r.g,x,0,z),m=r.c(color)
  door.rotation.y=angle
  if(style==='flat')box(door,m,wide/2,tall/2+.01,0,wide,tall,.036)
  else if(style==='panel'){
    box(door,m,wide/2,tall/2+.01,0,wide,tall,.034)
    for(const s of [-1,1])for(const [y,h] of [[.52,.7],[1.42,.86]])for(const e of [-1,1])
      box(door,r.c(0xdfdcd2),wide/2+e*wide*.225,y,s*.0165,wide*.32,h,.006)
  }else{
    // Glass doors: fifteen small panes.
    const bar=.09
    for(const e of [0,1])box(door,m,e?wide-bar/2:bar/2,tall/2+.01,0,bar,tall,.036)
    box(door,m,wide/2,.13,0,wide,.24,.036);box(door,m,wide/2,tall-.05,0,wide,.12,.036)
    const low=.25,high=tall-.11
    for(let i=1;i<5;i++)box(door,m,wide/2,low+(high-low)*i/5,0,wide-bar,.022,.026)
    for(const e of [1,2])box(door,m,bar+(wide-bar*2)*e/3,(low+high)/2,0,.022,high-low,.026)
    plane(door,basic(0xdcecf2,{transparent:true,opacity:.13,depthWrite:false,side:T.DoubleSide}),wide/2,(low+high)/2,0,wide-bar*2,high-low)
  }
  for(const s of [-1,1]){
    cyl(door,r.c(0xa8a39a),wide-.06,.97,s*.035,.011,.04).rotation.x=pi/2
    ball(door,r.c(0xb9b4aa),wide-.06,.97,s*.066,.027,.027,.02)
  }
  const ex=x+Math.cos(angle)*wide,ez=z-Math.sin(angle)*wide
  solids.push([Math.min(x,ex)-.02,Math.max(x,ex)+.02,Math.min(z,ez)-.02,Math.max(z,ez)+.02])
}
// A door that stays shut, set in the wall.
function shutDoor(r,side,at,wide,color=doorTrim,trim=doorTrim){
  const g=r.on(side,at),m=r.c(color)
  box(g,m,0,1.01,.004,wide,2.02,.02)
  for(const s of [-1,1])box(g,r.c(trim),s*(wide/2+.035),1.05,.012,.07,2.1,.03)
  box(g,r.c(trim),0,2.065,.013,wide+.14,.07,.032)
  for(const y of [.97,1.11])ball(g,r.c(0x8f8a82),wide/2-.07,y,.045,y>1?.018:.027,y>1?.018:.027,.02)
  return g
}
function fan(r,x,z,color,blade,lit){
  const g=group(r.g,x,r.high,z),m=r.c(color)
  cyl(g,m,0,-.05,0,.07,.1,.09);cyl(g,m,0,-.17,0,.1,.13,.1)
  for(let i=0;i<5;i++){
    const arm=group(g,0,-.17,0)
    arm.rotation.y=.4+i*2*pi/5
    box(arm,r.c(blade),.36,0,0,.5,.012,.12).rotation.x=.2
  }
  ball(g,lit?basic(0xfff3d9):r.c(0xf0ece2),0,-.26,0,.1,.07,.1)
  if(lit)glow(g,0,-.3,0,1.1,0xffe2ae,.35)
}
function tableLamp(r,p,x,y,z,on=false,base=0xb9b2a4){
  cyl(p,r.c(base),x,y+.01,z,.06,.02);cyl(p,r.c(base),x,y+.13,z,.014,.24)
  cyl(p,on?basic(0xfff0c4):r.c(0xd9d2c4),x,y+.32,z,.12,.19,.09)
  if(on)glow(p,x,y+.33,z,1.1,0xffc566,.42)
}
function standingLamp(r,x,z){
  cyl(r.g,r.c(0x8f8c88),x,.012,z,.13,.024);cyl(r.g,r.c(0x8f8c88),x,.75,z,.011,1.5)
  cyl(r.g,r.c(0xf0ede6),x,1.52,z,.17,.24,.15)
  block(x,z,.22,.22)
}
function framed(r,side,at,y,w,h,map,frame=0x2b2624,border=.05){
  const g=r.on(side,at,y)
  box(g,r.c(frame),0,0,.012,w,h,.024)
  if(border)box(g,r.c(0xf0ece2),0,0,.0135,w-.03,h-.03,.024)
  plane(g,r.image(map),0,0,.0262,w-.03-border*2,h-.03-border*2)
}
function chair(r,x,z,angle,color=0xd2aa72,taken=true){
  const g=group(r.g,x,0,z),m=r.c(color)
  g.rotation.y=angle
  box(g,m,0,.445,0,.42,.03,.41);box(g,m,0,.77,-.2,.4,.16,.022)
  for(const s of [-1,1]){
    box(g,m,s*.18,.41,-.185,.03,.82,.032);box(g,m,s*.18,.22,.17,.03,.44,.032)
    box(g,m,s*.18,.4,0,.022,.05,.34)
  }
  contact(g,0,0,.7,.7)
  if(taken)block(x,z,.4,.4)
}
function stool(r,x,z){
  const g=group(r.g,x,0,z),m=r.c(0xcda36a)
  box(g,m,0,.665,0,.4,.035,.34,.015)
  for(const s of [-1,1]){
    for(const t of [-1,1])cyl(g,m,s*.165,.325,t*.135,.017,.655,.017,8).rotation.set(t*-.06,0,s*.06)
    box(g,m,s*.172,.2,0,.018,.025,.28);box(g,r.c(0xb9b2a6),0,.25,s*.142,.34,.022,.016)
  }
  contact(g,0,0,.65,.6)
  block(x,z,.36,.32)
}
// A made bed. The head is at z=0 and the foot runs along +z.
function bed(r,p,w,l,cover,pillow,{sheet=cover,drop=.36}={}){
  box(p,r.c(0x4b413b),0,.17,l/2,w-.1,.2,l-.1)
  box(p,r.c(sheet),0,.42,l/2,w,.26,l,.07)
  box(p,r.c(cover),0,.415,l*.61,w+.07,.31,l*.79,.075)
  // The cover hangs in loose folds down both sides and the foot.
  for(const [x,z,wide,turn] of [[-w/2-.035,l*.62,l*.74,-pi/2],[w/2+.035,l*.62,l*.74,pi/2],[0,l+.012,w-.02,0]]){
    const side=group(p,x,0,z)
    side.rotation.y=turn
    drape(r,side,cover,0,.46,wide,drop,0,Math.round(wide/.24))
  }
  for(const s of [-1,1]){
    const one=box(p,r.c(pillow),s*w*.24,.62,.25,w*.44,.15,.4,.07)
    one.rotation.set(-.42,s*.05,0)
  }
  contact(p,0,l/2,w+.7,l+.7)
}
const landscape=(sky,far,near)=>texture(420,360,(c,w,h)=>{
  c.fillStyle=sky;c.fillRect(0,0,w,h)
  for(let i=0;i<420;i++){
    const y=h*(.3+Math.random()*.7)
    c.fillStyle=(y>h*.62?near:far)[i%near.length]
    c.beginPath();c.ellipse(Math.random()*w,y,12+Math.random()*32,4+Math.random()*13,Math.random()*3,0,2*pi);c.fill()
  }
  grain(c,w,h,16)
})

function frontHall(p){
  const r=new Room(p,'Front hall',[-2.4,-.95,-7.4,-3.63],{
    wall:0x9fb0a6,ceiling:0xbfc3b6,floor:'gray',lamp:[-1.7,2.1,-5.9],lampPower:.55,ambientPower:.5,sky:[-1.7,1.5,-3.6],skyColor:0xffca94,skyPower:.4,
    edges:[-3.4,.2,-7.4,-3.3],
    accent:{w:0x98a5a7,n:0xa0abab},
    holes:{s:[{from:-2.2,to:-1.35,top:2.08,plain:true}],e:[{from:-5.9,to:-4.3,top:2.2,deep:.1}],
      w:[{from:-4.7,to:-3.63,top:2.6,bare:true}]}})
  // A chair rail runs along the short wall by the kitchen.
  box(r.on('e',-3.93),r.c(doorTrim),0,.92,.012,.56,.05,.024)
  // The front door has six panels and a dark keypad lock.
  const door=shutDoor(r,'n',-1.66,.9,0xe6e5de)
  for(const [y,h] of [[.4,.5],[1.08,.62],[1.72,.36]])for(const s of [-1,1])box(door,r.c(0xd6d5cd),s*.2,y,.014,.28,h,.012)
  box(door,r.c(0x24211f),.36,1.14,.02,.06,.13,.03)
  shutDoor(r,'w',-6.45,.72)
  // A pale runner, slippers and a hanging lamp.
  const rug=texture(256,420,(c,w,h)=>{c.fillStyle='#d3d3cf';c.fillRect(0,0,w,h);c.strokeStyle='#b5b7b6';c.lineWidth=8;c.strokeRect(18,18,w-36,h-36);grain(c,w,h,26)})
  plane(r.g,r.image(rug),-1.66,.007,-6.65,.72,1.15,true)
  for(const s of [-1,1])box(r.g,r.c(0x2a2829),-1.12+s*.055,.035,-6.75,.085,.05,.24,.02)
  cyl(r.g,r.c(0xa39c8c),-1.67,2.48,-5.9,.008,.24);ball(r.g,basic(0xfff0d2),-1.67,2.27,-5.9,.1,.13,.1)
  glow(r.g,-1.67,2.26,-5.9,.9,0xffdfae,.3)
  return r
}
function livingRoom(p){
  const r=new Room(p,'Dining and living room',[-.85,5.2,-7.4,-3.63],{
    wall:0xb0b5b4,ceiling:0xe2ded3,floor:'honey',along:true,lamp:[-.3,1.45,-6.9],lampColor:0xffcf8a,lampPower:.75,sky:[1.9,1.6,-7],skyPower:1,ambientPower:.62,
    holes:{s:[{from:-.75,to:1,low:1.02,top:2.12,plain:true},{from:1.65,to:2.95,top:2.08,deep:.14}],w:[{from:-5.9,to:-4.3,top:2.2}]}})
  // An oak dresser holds a lit lamp and a red plate.
  const dresser=group(r.g,-.3,0,-7.13)
  box(dresser,r.c(0x8a5530),0,.44,0,.8,.76,.42);box(dresser,r.c(0x9c643a),0,.845,.01,.88,.035,.48)
  for(const s of [-1,1])box(dresser,r.c(0x7d4b29),s*.37,.4,0,.06,.8,.44)
  for(let i=0;i<3;i++)for(const s of i===2?[-1,1]:[0]){
    box(dresser,r.c(0xa0683c),s*.165,.2+i*.225,.214,s?.31:.64,.195,.014)
    for(const k of s?[0]:[-.2,.2])box(dresser,r.c(0x40291c),s*.165+k,.2+i*.225,.228,.09,.02,.014)
  }
  contact(dresser,0,.05,1.2,.8);block(-.3,-7.13,.86,.48)
  tableLamp(r,dresser,-.2,.86,0,true);cyl(dresser,r.c(0xd8322f),.19,.872,.03,.15,.016)
  pane(r,'n',1.9,1.4,1.3,1.35,[[0xf2f3f1,0,1.3,1],[0x77716f,-.92,.62],[0x77716f,.92,.62]])
  // The gray table seats eight.
  const t=group(r.g,1.55,0,-5.6)
  box(t,r.c(0x9aa6ac),0,.735,0,2.1,.035,.92,.008);box(t,r.c(0xb9b3a4),0,.69,0,2,.06,.82)
  for(const x of [-1,1])for(const z of [-1,1])box(t,r.c(0xc4b79f),x*.99,.36,z*.4,.065,.72,.065)
  contact(t,0,0,2.7,1.5);block(1.55,-5.6,2.1,.92)
  for(const x of [.95,1.55,2.15]){chair(r,x,-6.2,0);chair(r,x,-5,pi)}
  chair(r,.33,-5.6,pi/2);chair(r,2.78,-5.6,-pi/2)
  fan(r,1.55,-5.6,0xa19d96,0x6d6660)
  stool(r,-.3,-4.05);stool(r,.55,-4.05)
  // The far end is a sitting area: a small sofa, an armchair, a lamp and a print.
  const sofa=group(r.g,4.72,0,-6.45),pale=r.c(0xe3ddd0)
  sofa.rotation.y=-pi/2
  box(sofa,pale,0,.28,.05,1.45,.24,.78,.05);box(sofa,pale,0,.6,-.28,1.45,.55,.18,.07)
  for(const s of [-1,1]){box(sofa,r.c(0xeae5da),s*.33,.45,.08,.65,.15,.62,.05);box(sofa,pale,s*.68,.45,.05,.13,.42,.78,.05)}
  const cushion=texture(256,256,(c,w,h)=>{
    c.fillStyle='#efe6d6';c.fillRect(0,0,w,h)
    ;['#c4342e','#2f7f8c','#e29a35','#c4342e','#50794a','#7a2f45'].forEach((color,i)=>{
      c.fillStyle=color;c.beginPath();c.ellipse(60+(i%3)*68,75+Math.floor(i/3)*100,31,40,i,0,2*pi);c.fill()})
    grain(c,w,h,18)
  })
  const pillow=box(sofa,r.image(cushion),.3,.66,-.08,.4,.38,.13,.05);pillow.rotation.set(-.25,-.2,0)
  contact(sofa,0,.03,1.9,1.2);block(4.72,-6.45,.86,1.5)
  framed(r,'e',-5.55,1.65,.9,.72,landscape('#7f8a80',['#54634f','#6c7663','#3f4d40'],['#38423a','#8d8a74','#2b332d']),0x3a3936,0)
  standingLamp(r,4.9,-5.45)
  const arm=group(r.g,4.55,0,-4.45),wood=r.c(0xb98a58)
  arm.rotation.y=-pi/2-.35
  box(arm,r.c(0xe9e5dc),0,.4,.02,.56,.13,.56,.05);box(arm,r.c(0xe9e5dc),0,.68,-.27,.54,.5,.12,.05).rotation.x=-.2
  for(const s of [-1,1]){box(arm,wood,s*.31,.56,.02,.045,.035,.62);for(const e of [-1,1])box(arm,wood,s*.31,.28,.02+e*.27,.045,.56,.045)}
  box(arm,r.c(0x4d6a4b),0,.6,-.13,.36,.3,.11,.05).rotation.x=-.3
  contact(arm,0,0,1,1);block(4.55,-4.45,.66,.66)
  // Both glass doors stand open into this room.
  leaf(r,1.66,-3.67,pi*.53,{wide:.63,style:'glass'});leaf(r,2.94,-3.67,pi*.47,{wide:.63,style:'glass'})
  return r
}
function office(p){
  const r=new Room(p,'Office',[1.26,4.4,-3.49,-.22],{
    wall:0xa6b6bb,ceiling:0xcdd6d8,floor:'honey',lamp:[2.9,2.2,-1.8],lampColor:0xf0f4f8,lampPower:.4,sky:[4.1,1.6,-1.7],skyPower:1.15,ambient:0xf0f5f8,ambientPower:.58,
    holes:{n:[{from:1.65,to:2.95,top:2.08}],w:[{from:-1.55,to:-.75,top:2.06}]}})
  pane(r,'e',-1.75,1.5,.95,1.15,[[0xf6f8f7,0,1.1,1]])
  // A two-manual organ with its pedals and bench.
  const o=group(r.g,2.95,0,-.52),wood=r.c(0x6e3d26),deep=r.c(0x552d1c)
  o.rotation.y=pi
  box(o,wood,0,.55,-.12,1.25,.06,.3);box(o,deep,0,.5,-.24,1.25,1,.03)
  for(const s of [-1,1]){box(o,wood,s*.62,.45,0,.05,.9,.55);box(o,deep,s*.62,.03,.1,.07,.06,.75)}
  box(o,wood,0,.79,.02,1.24,.07,.54);box(o,wood,0,1.02,-.17,1.24,.4,.2);box(o,wood,0,1.24,-.15,1.3,.03,.28)
  const keys=texture(980,110,(c,w,h)=>{
    c.fillStyle='#f4f0e4';c.fillRect(0,0,w,h);c.fillStyle='#8d8880'
    for(let i=0;i<=36;i++)c.fillRect(i*w/36-1,0,2,h)
    c.fillStyle='#17151a';for(let i=0;i<36;i++)if(![2,6].includes(i%7))c.fillRect((i+.68)*w/36,0,w/60,h*.62)
  })
  for(const [y,z] of [[.845,.17],[.93,.03]]){box(o,deep,0,y-.02,z,1.16,.04,.17);plane(o,r.image(keys),0,y+.002,z,1.1,.14,true)}
  for(let i=0;i<13;i++)box(o,r.c(i%2?0x2a2024:0xb08a5c),-.48+i*.08,.1,.26,.035,.03,.5)
  contact(o,0,.1,1.7,1.1);block(2.95,-.55,1.32,.66)
  box(r.g,r.c(0x5f3421),2.95,.52,-1.12,1,.05,.3);for(const s of [-1,1])box(r.g,r.c(0x5f3421),2.95+s*.44,.26,-1.12,.05,.5,.28)
  block(2.95,-1.12,1,.3);contact(r.g,2.95,-1.12,1.3,.6)
  framed(r,'s',2.95,1.75,.42,.56,landscape('#e8e4d8',['#9aa3a5','#c6b99a','#7c8a90'],['#52616a','#a59a80','#38434a']))
  // A black desk runs along the kitchen wall, with a clip lamp and a desk chair.
  const black=r.c(0x25252a)
  box(r.g,black,1.62,.735,-2.42,.68,.035,1.4,.006)
  for(const x of [1.33,1.9])for(const z of [-3.06,-1.78])box(r.g,black,x,.36,z,.045,.72,.045)
  contact(r.g,1.62,-2.42,1.1,1.9);block(1.6,-2.42,.7,1.42)
  cyl(r.g,black,1.4,.77,-1.88,.05,.03);cyl(r.g,r.c(0x4b4a4d),1.4,.95,-1.88,.007,.36);cyl(r.g,r.c(0xb7a27c),1.45,1.14,-1.88,.05,.09,.028).rotation.z=.9
  const seat=group(r.g,2.32,0,-2.5)
  seat.rotation.y=-pi/2+.4
  box(seat,black,0,.48,0,.5,.1,.48,.04);box(seat,black,0,.86,-.24,.46,.62,.08,.035).rotation.x=-.12
  for(const s of [-1,1]){box(seat,black,s*.29,.68,0,.05,.03,.3);box(seat,black,s*.29,.57,-.04,.03,.22,.04)}
  cyl(seat,r.c(0x8d8d92),0,.27,0,.03,.34)
  for(let i=0;i<5;i++){const a=i*2*pi/5;box(seat,r.c(0x8d8d92),Math.sin(a)*.14,.08,Math.cos(a)*.14,.05,.035,.3).rotation.y=a;ball(seat,black,Math.sin(a)*.28,.035,Math.cos(a)*.28,.033)}
  contact(seat,0,0,.9,.9);block(2.32,-2.5,.5,.5)
  // A small rack stands in the window corner.
  for(const y of [.2,.45,.72])box(r.g,r.c(0x3d3a3c),4.1,y,-.5,.5,.025,.4)
  for(const x of [3.87,4.33])for(const z of [-.68,-.32])box(r.g,r.c(0x3d3a3c),x,.37,z,.025,.74,.025)
  block(4.1,-.5,.5,.42)
  fan(r,2.9,-1.95,0x1f1e22,0x17161a)
  // The kitchen door is ribbed glass in a white frame.
  const door=group(r.g,1.29,0,-1.53),white=r.c(doorTrim)
  door.rotation.y=-.12
  for(const x of [.05,.71])box(door,white,x,1.02,0,.1,2.02,.035)
  for(const [y,h] of [[.12,.22],[1.96,.14]])box(door,white,.38,y,0,.6,h,.035)
  const ribbed=texture(256,512,(c,w,h)=>{for(let x=0;x<w;x+=8){const g=c.createLinearGradient(x,0,x+8,0);g.addColorStop(0,'#8ea3a8');g.addColorStop(.5,'#c9d8da');g.addColorStop(1,'#93a7ab');c.fillStyle=g;c.fillRect(x,0,8,h)}})
  box(door,r.image(ribbed),.38,1.06,0,.58,1.68,.012)
  solids.push([1.26,2.06,-1.58,-1.42])
  return r
}
function corridor(p){
  const r=new Room(p,'Bedroom hallway',[-8.2,-2.4,-4.7,-3.63],{
    wall:0xb4bab8,ceiling:0xdadbd4,floor:'honey',lamp:[-4.6,2.25,-4.15],lampPower:.95,ambientPower:.5,
    edges:[-8.2,-1.2,-4.7,-3.63],
    holes:{e:[{from:-4.7,to:-3.63,top:2.6,bare:true}],
      s:[{from:-6.1,to:-5.36,top:2.03,deep:.14},{from:-7.95,to:-7.2,top:2.03,deep:.14}],
      n:[{from:-7.3,to:-6.55,top:2.03,deep:.13}],w:[{from:-4.55,to:-3.8,top:2.03,deep:.13}]}})
  // The green closet door by the front hall, and a linen closet on each side.
  shutDoor(r,'n',-2.93,.76,0xa9bb9a,0xb9c8ab)
  shutDoor(r,'s',-6.66,.6);shutDoor(r,'n',-5.6,.7)
  cyl(r.g,basic(0xfff4dc),-4.6,2.54,-4.15,.15,.1,.17);cyl(r.g,r.c(0xb7b2a6),-4.6,2.585,-4.15,.18,.03)
  glow(r.g,-4.6,2.46,-4.15,1.1,0xffe9bd,.35)
  // An attic hatch with its cord, a thermostat and a switch.
  const hatch=group(r.g,-6.4,2.597,-4.16)
  box(hatch,r.c(0xf0eee6),0,0,0,1.1,.016,.62);box(hatch,r.c(0xdedcd3),0,-.004,0,1.02,.016,.54)
  cyl(r.g,r.c(0xe8e5da),-5.98,2.45,-4.16,.003,.28)
  box(r.on('n',-4.35),r.c(0xe9e8e1),0,1.45,.012,.1,.085,.024);box(r.on('n',-4.7),r.c(0xe9e8e1),0,1.15,.006,.075,.12,.012)
  return r
}
function bathroom(p){
  const r=new Room(p,'Bathroom',[-6.35,-3.82,-3.49,-1.75],{
    wall:0xb0babd,ceiling:0xe6e8e8,floor:'gray',along:true,lamp:[-5.75,2.1,-1.95],lampColor:0xfff0dc,lampPower:1,ambientPower:.55,
    holes:{n:[{from:-6.1,to:-5.36,top:2.03}]}})
  const white=r.c(0xf3f3f0),steel=r.c(0xaaa69e)
  // The vanity has two sinks under one long mirror.
  const v=r.on('s',-5.63)
  box(v,r.c(0xe4e3de),0,.42,.27,1.4,.78,.52);box(v,r.c(0x5b5450),0,.03,.24,1.36,.06,.46)
  for(const x of [-.52,-.18,.18,.52])box(v,r.c(0xeeede8),x,.42,.533,.31,.66,.014)
  for(const x of [-.4,-.3,.3,.4])ball(v,steel,x,.62,.55,.014)
  const marble=texture(700,280,(c,w,h)=>{
    c.fillStyle='#f4f3ef';c.fillRect(0,0,w,h)
    for(let i=0;i<9;i++){c.strokeStyle='#b9b6b045';c.lineWidth=1+Math.random()*4;c.beginPath();c.moveTo(Math.random()*w,0);c.bezierCurveTo(Math.random()*w,h*.3,Math.random()*w,h*.6,Math.random()*w,h);c.stroke()}
  })
  box(v,r.image(marble),0,.835,.28,1.44,.04,.57);box(v,r.c(0xcfc9bd),0,.91,.01,1.44,.11,.02)
  for(const s of [-1,1]){
    const x=s*.36
    ball(v,r.c(0xd9d9d6),x,.853,.29,.2,.008,.14);ball(v,r.c(0xc6c7c5),x,.8585,.3,.165,.006,.11);cyl(v,steel,x,.864,.3,.022,.006)
    cyl(v,steel,x,.94,.09,.012,.17);cyl(v,steel,x,1.02,.13,.011,.09).rotation.x=pi/2
    for(const e of [-1,1]){cyl(v,steel,x+e*.1,.88,.09,.013,.06);box(v,steel,x+e*.12,.915,.09,.06,.012,.014)}
  }
  cyl(v,white,0,.89,.12,.045,.08);for(let i=0;i<4;i++)ball(v,r.c(i%2?0xe7c437:0x5d7c46),-.025+i*.017,.95+i%3*.012,.12,.018,.03,.018)
  // A pale reflection of the far wall stands in for a working mirror.
  const reflection=texture(512,300,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#b7c4cb');g.addColorStop(.5,'#c9d3d7');g.addColorStop(1,'#a2afb6')
    c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#e9e8e3';c.fillRect(w*.32,h*.14,w*.3,h*.86);c.fillStyle='#ffffff30'
    c.beginPath();c.moveTo(w*.1,h);c.lineTo(w*.35,0);c.lineTo(w*.44,0);c.lineTo(w*.19,h);c.fill()
  })
  box(v,r.c(0xcbc6ba),0,1.5,.015,1.36,.86,.03);plane(v,r.image(reflection),0,1.5,.031,1.22,.72)
  box(v,steel,0,2.05,.05,.7,.05,.05)
  for(const x of [-.25,0,.25]){ball(v,basic(0xfff4e0),x,2.02,.11,.05);glow(v,x,2.02,.12,.45,0xfff0d0,.35)}
  block(-5.63,-2.02,1.44,.56)
  // Toilet, then a tub with a glass screen across the end wall.
  const t=r.on('s',-4.76)
  box(t,white,0,.58,.11,.42,.36,.18,.03);box(t,white,0,.775,.11,.44,.03,.2,.01)
  box(t,white,0,.2,.3,.2,.4,.34,.05);ball(t,white,0,.34,.42,.19,.1,.25);ball(t,r.c(0xe7e7e3),0,.42,.42,.19,.018,.25)
  block(-4.76,-2.06,.44,.64);contact(t,0,.35,.8,.9)
  const [,x1,z0,z1]=r.bounds,cz=(z0+z1)/2,long=z1-z0
  box(r.g,white,x1-.72,.27,cz,.06,.54,long);box(r.g,white,x1-.37,.2,cz,.7,.02,long);box(r.g,white,x1-.02,.28,cz,.04,.56,long)
  for(const z of [z0+.04,z1-.04])box(r.g,white,x1-.37,.28,z,.72,.55,.08)
  // The surround: glossy white panels with corner shelves.
  box(r.g,white,x1-.006,1.25,cz,.012,1.5,long)
  for(const z of [z0+.006,z1-.006])box(r.g,white,x1-.37,1.25,z,.74,1.5,.012)
  for(let i=0;i<4;i++)cyl(r.g,r.c(0xe3e4e1),x1-.05,.85+i*.27,z0+.05,.13,.016)
  plane(r.g,basic(0xbfe0d8,{transparent:true,opacity:.2,depthWrite:false,side:T.DoubleSide}),x1-.72,1.22,z1-.55,1.05,1.36).rotation.y=pi/2
  cyl(r.g,steel,x1-.3,1.95,z1-.1,.012,.2).rotation.x=pi/2;cyl(r.g,steel,x1-.3,1.9,z1-.22,.07,.03,.03).rotation.x=-.5
  cyl(r.g,steel,x1-.3,1.05,z1-.02,.05,.03).rotation.x=pi/2;cyl(r.g,steel,x1-.3,.72,z1-.07,.02,.13).rotation.x=pi/2
  solids.push([x1-.76,x1,z0,z1])
  const mat=texture(256,170,(c,w,h)=>{c.fillStyle='#707b89';c.fillRect(0,0,w,h);grain(c,w,h,60)})
  plane(r.g,r.image(mat),-4.86,.012,-2.95,.55,.85,true)
  // A towel bar on the hallway wall.
  const bar=r.on('n',-4.85)
  for(const y of [1.25,1.33])cyl(bar,steel,0,y,y>1.3?.05:.09,.009,.5).rotation.z=pi/2
  box(r.g,r.c(0xf2f1ec),-4.4,2.594,-2.6,.28,.02,.28)
  leaf(r,-6.09,-3.46,-pi*.49,{wide:.7,style:'flat'})
  return r
}
function blueRoom(p){
  const r=new Room(p,"Maxwell's Mancave",[-10,-6.5,-3.49,-.2],{
    wall:0xb0b8bd,ceiling:0xd2d8da,floor:'oak',accent:{s:0x5492aa},lamp:[-8.2,2.2,-1.9],lampColor:0xf2f5fa,lampPower:.35,sky:[-7.1,1.5,-.6],skyPower:1,ambient:0xeef3f8,ambientPower:.56,
    holes:{n:[{from:-7.95,to:-7.2,top:2.03}]}})
  const gray=0x85868f,sheer=0xf4f6f8
  pane(r,'s',-7.05,1.45,.62,1.3,[[sheer,0,.72,1],[gray,.42,.34]])
  pane(r,'w',-2.55,1.45,.8,1.3,[[sheer,0,.9,1],[gray,-.55,.4]])
  const b=group(r.g,-8.45,0,-.3)
  b.rotation.y=pi
  bed(r,b,1.6,2,0xeef1f4,0xf7f8f9);block(-8.45,-1.35,1.75,2.15)
  const city=texture(480,460,(c,w,h)=>{
    c.fillStyle='#d9dad5';c.fillRect(0,0,w,h)
    for(let i=0;i<170;i++){
      const x=Math.random()*w,y=h*(.2+Math.random()*.6)
      c.fillStyle=['#8d949866','#f4f2ec99','#5f676c66','#b9a98a55','#a9b7bf77'][i%5];c.fillRect(x-20,y,14+Math.random()*46,20+Math.random()*90)
    }
    grain(c,w,h,16)
  })
  framed(r,'s',-8.45,1.62,.85,.82,city,0xd9d6cd,0)
  for(const x of [-7.42,-9.48]){
    const s=group(r.g,x,0,-.44)
    box(s,r.c(0xeeefee),0,.52,0,.4,.03,.36);box(s,r.c(0xeeefee),0,.22,0,.36,.025,.32)
    for(const a of [-1,1])for(const e of [-1,1])box(s,r.c(0xe2e3e2),a*.18,.26,e*.16,.025,.52,.025)
    tableLamp(r,s,0,.535,0);block(x,-.44,.4,.36)
  }
  // A long, dark dresser and a small chair along the end wall.
  const d=r.on('w',-1.3)
  box(d,r.c(0x55302a),0,.44,.24,1.1,.8,.42);box(d,r.c(0x63392f),0,.855,.24,1.16,.03,.46)
  for(const s of [-1,1])for(let i=0;i<3;i++){box(d,r.c(0x643a31),s*.27,.19+i*.24,.455,.5,.21,.014);ball(d,r.c(0xa88c5a),s*.27,.19+i*.24,.47,.014)}
  block(-9.76,-1.3,.48,1.16);contact(d,0,.25,1.5,.8)
  framed(r,'w',-1.3,1.6,.42,.34,landscape('#cfd8dc',['#9fb0b8','#8599a3','#b9c4c6'],['#5f7480','#7f8f92','#455861']))
  chair(r,-9.7,-3.15,pi/2,0x9c6a45)
  fan(r,-8.3,-1.9,0xcfcdc8,0x6a5f58)
  leaf(r,-7.21,-3.46,-pi*.49,{wide:.72,style:'flat'})
  return r
}
function redRoom(p){
  const r=new Room(p,"Matthew's Gooning Room",[-8.2,-4.7,-7.4,-4.83],{
    wall:0xcac4ba,ceiling:0xe8e2d8,floor:'dark',lamp:[-6.6,2.2,-6.1],lampPower:1,sky:[-7.4,1.5,-7.1],skyPower:.6,ambientPower:.52,
    holes:{s:[{from:-7.3,to:-6.55,top:2.03}]}})
  const teal=0x3d7d92
  pane(r,'n',-7.3,1.4,.85,1.35,[[0xf6f4ee,.12,.75,1],[teal,-.55,.34]])
  // A steel canopy frame stands around a bed with a red quilt.
  const b=group(r.g,-5.46,0,-4.92),steel=r.c(0xa9aaa8)
  b.rotation.y=pi
  bed(r,b,1.3,1.9,0xb3122b,0xe5583f,{sheet:0xe2553c});box(b,r.c(0xf2ece4),-.25,.72,.42,.5,.14,.32,.06).rotation.set(-.5,.3,.1)
  for(const x of [-.72,.72]){
    for(const z of [.03,1.97])box(b,steel,x,1.02,z,.05,2.04,.05)
    box(b,steel,x,2.02,1,.05,.07,1.94);box(b,steel,x,.2,1,.04,.09,1.94)
  }
  for(const z of [.03,1.97])box(b,steel,0,2.02,z,1.44,.07,.05)
  block(-5.46,-5.92,1.5,2.04)
  // White cube shelves and a wicker hamper along the window wall.
  const s=r.on('n',-5.5),white=r.c(0xece8dd)
  for(let i=0;i<=4;i++)box(s,white,0,.03+i*.36,.17,1.1,.025,.3)
  for(let i=0;i<=3;i++)box(s,white,-.54+i*.36,.75,.17,.025,1.46,.3)
  box(s,r.c(0xd9d4c7),0,.75,.025,1.08,1.45,.01)
  for(const [x,y,color] of [[-.36,.14,0x8f8a80],[0,.14,0xb9ad98],[.36,.14,0x6f6d6c],[-.3,.5,0xc96a5a],[.4,.84,0x7e99a0]])box(s,r.c(color),x,y+.02,.18,.24,.19,.22)
  box(s,r.c(0x2e2c2e),-.2,1.52,.17,.26,.08,.16)
  block(-5.5,-7.23,1.12,.34)
  const wicker=texture(200,260,(c,w,h)=>{c.fillStyle='#c79f5e';c.fillRect(0,0,w,h);for(let y=0;y<h;y+=9)for(let x=(y%2)*8;x<w;x+=16){c.fillStyle='#e2bd7c';c.fillRect(x,y,10,5)}grain(c,w,h,20)})
  box(r.g,r.image(wicker),-6.35,.29,-7.2,.38,.58,.32);block(-6.35,-7.2,.38,.32);contact(r.g,-6.35,-7.18,.7,.6)
  // A light desk on hairpin legs, with a small print above it.
  const d=r.on('w',-5.75)
  box(d,r.c(0xb9a48c),0,.7,.28,.95,.11,.5,.01)
  for(const x of [-.42,.42])for(const z of [.08,.48])cyl(d,r.c(0x2a2829),x,.32,z,.009,.65)
  block(-7.92,-5.75,.52,.95);contact(d,0,.28,1.3,.9)
  framed(r,'w',-5.75,1.5,.26,.34,landscape('#ece8dc',['#c9c5b9','#b3b7b5','#dcd6c6'],['#8f938f','#6f7472','#b9b1a0']),0xe9e6dd,.04)
  fan(r,-6.75,-6.2,0x8d8a86,0xc0aa90,true)
  leaf(r,-7.28,-4.87,pi*.49,{wide:.72,style:'flat'})
  return r
}
function coralRoom(p){
  const r=new Room(p,"Tri Bu Le's Room",[-11.8,-8.33,-7.4,-3.6],{
    wall:0xb3b9bb,ceiling:0xdde2e1,floor:'oak',along:true,accent:{w:0xd98472},lamp:[-10,2.2,-5.4],lampColor:0xf2f3ff,lampPower:.35,sky:[-9.6,1.5,-7],skyPower:1.1,ambientPower:.58,
    holes:{e:[{from:-4.55,to:-3.8,top:2.03}]}})
  const teal=0x2f8f95,sheer=0xf7f7f3
  pane(r,'w',-4.2,1.45,.62,1.25,[[sheer,-.1,.62,1],[teal,.38,.3]])
  pane(r,'n',-9.5,1.4,.85,1.45,[[sheer,.15,.8,1],[teal,-.55,.5]])
  // A sleigh bed in dark wood and iron.
  const b=group(r.g,-11.62,0,-5.75),wood=r.c(0x4b2720),iron=r.c(0x2f2624)
  b.rotation.y=pi/2
  bed(r,b,1.5,2,0xf1f0ec,0xf8f7f3)
  for(const [z,h] of [[-.02,1.15],[2.08,.86]]){
    for(const s of [-1,1]){box(b,wood,s*.8,h/2,z,.07,h,.1,.02);cyl(b,wood,s*.8,h,z+(z>1?.03:-.03),.055,.075).rotation.z=pi/2}
    cyl(b,wood,0,h-.03,z,.028,1.56).rotation.z=pi/2;box(b,wood,0,.32,z,1.56,.12,.05)
    for(let i=-6;i<=6;i++)cyl(b,iron,i*.115,(h+.3)/2,z,.008,h-.36,.008,6)
    cyl(b,iron,0,h-.16,z,.008,1.54,.008,6).rotation.z=pi/2
  }
  block(-10.58,-5.75,2.3,1.68)
  for(const z of [-4.68,-6.82]){
    const s=group(r.g,-11.55,0,z)
    box(s,r.c(0x6b3a28),0,.3,0,.4,.58,.42);box(s,r.c(0x7a4430),0,.6,0,.44,.025,.46);ball(s,r.c(0xb39a62),.21,.42,0,.016)
    tableLamp(r,s,0,.61,0,false,0x4a3a30);block(-11.55,z,.44,.46)
  }
  chair(r,-8.75,-6.95,-.5,0xb0713f)
  // A white chest beside the door, and a laundry basket.
  box(r.g,r.c(0xebe9e2),-9.6,.45,-3.86,.9,.9,.44)
  for(let i=0;i<3;i++){box(r.g,r.c(0xf4f2ec),-9.6,.17+i*.28,-4.085,.82,.25,.014);for(const s of [-1,1])ball(r.g,r.c(0x9a958b),-9.6+s*.22,.17+i*.28,-4.1,.016)}
  block(-9.6,-3.86,.9,.48)
  const weave=texture(420,180,(c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle='#f1f1ec';c.fillRect(0,0,w,20);c.fillRect(0,h-22,w,22);c.fillRect(0,h*.48,w,12);for(let x=0;x<w;x+=20)c.fillRect(x,0,8,h)})
  mesh(r.g,new T.CylinderGeometry(.27,.21,.36,28,1,true),r.image(weave,{alphaTest:.5,side:T.DoubleSide}),-8.68,.19,-5.35)
  cyl(r.g,r.c(0xe5e5df),-8.68,.012,-5.35,.21,.02);block(-8.68,-5.35,.42,.42)
  fan(r,-9.9,-5.4,0xd4d2cb,0x8d857c)
  leaf(r,-8.37,-3.82,pi,{wide:.72,style:'flat'})
  return r
}
// The part of the kitchen that can't be seen from the poker room: the stove
// wall, and the sink under its window. It shares the kitchen's materials.
export function kitchenEnd(p,left,{honey,white,steel,walnut,stone,cabinetDoor,paint}){
  // The poker room is narrower than the kitchen, so this bit of wall is new.
  const from=-2.6
  box(p,paint,(left-.1+from)/2,1.36,-.055,from-left+.1,2.72,.11)
  const siding=texture(256,512,(c,w,h)=>{for(let y=0;y<h;y+=26){const g=c.createLinearGradient(0,y,0,y+26);g.addColorStop(0,'#8f918c');g.addColorStop(.15,'#d5d3ca');g.addColorStop(1,'#c4c2b8');c.fillStyle=g;c.fillRect(0,y,w,26)}grain(c,w,h,8)})
  plane(p,basic(0xe8dcc8,{map:siding}),(left-.1+from)/2,1.1,.002,from-left+.1,3.3)
  const run=(g,at,w,uppers=true,drawers=false)=>{
    box(g,walnut,at,.05,.26,w,.1,.5);box(g,honey,at,.48,.29,w,.78,.58)
    box(g,stone,at,.895,.305,w+.002,.04,.63)
    const n=Math.max(1,Math.round(w/.42)),each=w/n
    for(let i=0;i<n;i++){
      const x=at-w/2+each*(i+.5)
      if(drawers)for(const [y,h] of [[.74,.2],[.51,.2],[.25,.28]])cabinetDoor(g,honey,x,y,.585,each-.03,h)
      else{cabinetDoor(g,honey,x,.77,.585,each-.03,.14);cabinetDoor(g,honey,x,.39,.585,each-.03,.54)}
      cyl(g,steel,x,.77,.612,.006,.08).rotation.z=pi/2
      if(uppers)cabinetDoor(g,honey,x,1.9,.33,each-.02,.86,.07)
    }
    if(uppers){box(g,honey,at,1.9,.16,w,.9,.32);box(g,honey,at,2.38,.17,w+.03,.06,.38)}
  }
  const tiles=texture(1024,220,(c,w,h)=>{
    c.fillStyle='#d9cdb9';c.fillRect(0,0,w,h)
    for(let y=0;y<h;y+=22)for(let x=-Math.random()*50;x<w;){
      const long=24+Math.random()*52
      c.fillStyle=['#7d5a45','#a98d70','#4f4440','#c7b295','#8f9a96','#5f4a3c'][Math.floor(Math.random()*6)];c.fillRect(x,y,long-2,20);x+=long
    }
  })
  const splash=new T.MeshStandardMaterial({map:tiles,roughness:.4})
  // The stove stands in the middle of the end wall, with a microwave above it.
  const end=group(p,left,0,-1.75)
  end.rotation.y=pi/2
  run(end,.67,.58,true,true);run(end,-.71,.66)
  plane(end,splash,0,1.18,.004,2.1,.54)
  const stove=new T.MeshStandardMaterial({color:0xf0ece0,roughness:.4})
  box(end,stove,0,.46,.31,.74,.9,.62,.012);box(end,stove,0,1,.06,.74,.2,.09,.012)
  box(end,0x2a2826,0,.45,.624,.5,.26,.008);cyl(end,steel,0,.7,.66,.011,.6).rotation.z=pi/2
  for(const x of [-.18,.18])for(const z of [.18,.44])cyl(end,0x2a2826,x,.918,z,.085,.012)
  for(let i=0;i<4;i++)cyl(end,0x55514c,-.24+i*.16,1.02,.11,.018,.02).rotation.x=pi/2
  box(end,steel,0,1.52,.19,.74,.38,.36,.01);box(end,0x1f1e20,-.09,1.52,.372,.46,.25,.006)
  box(end,honey,0,2.03,.16,.74,.62,.32);for(const s of [-1,1])cabinetDoor(end,honey,s*.185,2.03,.33,.35,.58,.05)
  box(end,honey,0,2.38,.17,.77,.06,.38)
  // The sink is under the window, with a dishwasher beside the refrigerator.
  const sink=group(p,-3.1,0,-.11)
  sink.rotation.y=pi
  // Local x runs the other way here, from the refrigerator to the corner.
  run(sink,-.17,1.3,false)
  box(sink,steel,-1.12,.46,.29,.6,.84,.6,.006);box(sink,0x37353a,-1.12,.83,.593,.58,.09,.006);cyl(sink,steel,-1.12,.75,.62,.01,.5).rotation.z=pi/2
  box(sink,stone,-1.12,.895,.305,.604,.04,.63)
  plane(sink,splash,-.4,1.0,.006,2.02,.17)
  box(sink,0xe9e3d3,0,.917,.32,.62,.006,.42);box(sink,0xbfb9ab,0,.9185,.32,.54,.006,.34)
  cyl(sink,steel,0,1.03,.09,.013,.24);cyl(sink,steel,0,1.15,.16,.011,.15).rotation.x=pi/2
  plane(sink,daylight,0,1.55,.008,.8,.95)
  for(const s of [-1,1]){box(sink,white,s*.43,1.55,.02,.07,1.09,.04);box(sink,white,0,1.55+s*.51,.02,.93,.07,.04)}
  for(const y of [1.31,1.55,1.79])box(sink,white,0,y,.018,.8,y===1.55?.04:.016,.03)
  for(const s of [-1,1])box(sink,white,s*.135,1.55,.014,.016,.95,.02)
  // Open corner shelves and a cabinet hang beside the refrigerator.
  box(sink,honey,-1.1,1.9,.16,.7,.9,.32);box(sink,honey,-1.1,2.38,.17,.74,.06,.38)
  for(const s of [-1,1])cabinetDoor(sink,honey,-1.1+s*.175,1.9,.33,.33,.86,.07)
  for(const y of [1.48,1.75,2.02,2.3])box(sink,honey,-.66,y,.13,.18,.02,.26)
  // Two pendants hang over the sink.
  for(const x of [-.2,.2]){
    cyl(sink,steel,x,2.42,.42,.004,.36);cyl(sink,basic(0xffe9bd),x,2.18,.42,.075,.12,.03);glow(sink,x,2.15,.42,.6,0xffc878,.4)
  }
  // Canisters and a knife block.
  for(const [x,h,color] of [[.6,.15,0xe9e4d6],[.72,.12,0xc9793a],[-.72,.14,0x3a3432]])cyl(end,color,x,.915+h/2,.2,.045,h)
  solids.push([left,left+.68,-2.7,-.11],[left,-1.6,-.76,-.11],[left,left+.64,-3.5,-2.68],[-1.65,-.69,-1,-.11],
    // The entry wall, with the doorway to the poker room: that one is only for sitting down.
    [left-.2,1.3,-.14,.05],[left-.2,left,-3.6,0],[1.15,1.25,-.75,0],[1.15,1.25,-3.6,-1.55],
    // The back wall, its counter, the white cabinet and the stools.
    [left,-2.2,-3.63,-3.5],[-1.35,1.25,-3.63,-3.5],[-.77,1.02,-3.86,-3.12],[-1.37,-.75,-3.5,-2.62],[-.52,-.12,-3.28,-2.9],[.3,.7,-3.28,-2.9])
  rooms.push({name:'Kitchen',bounds:[left,1.2,-3.56,0]})
}
export function buildHouse(p){
  const all=[frontHall,livingRoom,office,corridor,bathroom,blueRoom,redRoom,coralRoom].map(build=>build(p))
  for(const r of all)r.fuse()
  // Keeps the poker room's key light, which comes from above, out of the kitchen.
  const lid=mesh(p,new T.BoxGeometry(),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}),-1,2.68,-4.8)
  lid.scale.set(6,.04,2.6);lid.castShadow=true
  return {far:all.filter(r=>['Bathroom',"Maxwell's Mancave"].includes(r.name)).map(r=>r.g)}
}
