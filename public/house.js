import * as T from 'three'
import {pi,group,texture,grain,mesh,box,cyl,ball,plane,basic,glow} from './model.js'
import {slab,tube,cushion,outlet,lightSwitch,floorVent,wallGrille,bottle,bronzeLamp,books,garment,plant,bedding,woods,skyline,photo} from './decor.js'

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
// The sliding closet door in Matthew's room, and an unseen panel in its doorway,
// so clicking the opening works like the door.
export const closetDoor=new T.Group(),closetOpen=-.67
export const closetOpening=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({visible:false}))
const block=(x,z,w,d)=>solids.push([x-w/2,x+w/2,z-d/2,z+d/2])

// The light a room gives a surface. Names ending in B are the room next door's.
const lightFrom=(end='')=>`
  vec3 roomLight${end}(vec3 n){
    vec3 toLamp=lamp${end}-vAt,toSky=sky${end}-vAt;
    float far=length(toLamp),deep=length(toSky);
    vec3 glowing=ambient${end}*(.88+.12*n.y);
    glowing+=lampColor${end}*(.3+.7*max(0.,dot(n,toLamp/far)))/(1.+.22*far*far);
    glowing+=skyColor${end}*(.25+.75*max(0.,dot(n,toSky/deep)))/(1.+.16*deep*deep);
    // Corners and edges of the room fall into soft shade.
    vec3 edge=smoothstep(vec3(-.12),vec3(.62),min(vAt-low${end},high${end}-vAt));
    vec3 shade=mix(vec3(1.),.72+.28*edge,1.-abs(n));
    return glowing*shade.x*shade.y*shade.z;
  }`
const lightNames=['lamp','lampColor','sky','skyColor','ambient','low','high']
const declare=(end='')=>`uniform vec3 ${lightNames.map(k=>k+end).join()};${lightFrom(end)}\n`
// Bright spots roll off gently, so white bedding and trim keep their shape.
const shader=joined=>`
  vec3 n=normalize(gl_FrontFacing?vFacing:-vFacing);
  vec3 glowing=roomLight(n);
  ${joined?`// Both rooms count equally at the opening, so the light has no edge there.
  float away=distance(vAt,clamp(vAt,gapLow,gapHigh));
  if(away<1.6)glowing=mix(roomLightB(n),glowing,.5+.5*smoothstep(0.,1.6,away));`:''}
  diffuseColor.rgb*=glowing*1.06/(1.+.24*glowing*glowing);`
// House coordinates turn into the scene's by a half turn and a shift.
const inScene=([x,y,z])=>new T.Vector3(-x,y,2.8-z)
function glowMaterial(lights,options){
  const m=new T.MeshBasicMaterial(options)
  m.onBeforeCompile=s=>{
    const joined=!!lights.gapLow
    Object.assign(s.uniforms,lights)
    s.vertexShader='varying vec3 vAt,vFacing;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vAt=(modelMatrix*vec4(transformed,1.)).xyz;
      vFacing=mat3(modelMatrix)*normal;`)
    s.fragmentShader='varying vec3 vAt,vFacing;\n'+declare()+(joined?'uniform vec3 gapLow,gapHigh;\n'+declare('B'):'')+
      s.fragmentShader.replace('#include <alphamap_fragment>','#include <alphamap_fragment>\n'+shader(joined))
  }
  m.customProgramCacheKey=()=>lights.gapLow?'house joined':'house'
  return m
}
// Two rooms that share a wall and ceiling through a bare opening also share their
// light near it. The gap is the opening, as [x from, x to, z from, z to].
function joinLight(a,b,[x0,x1,z0,z1]){
  const p=inScene([x0,0,z0]),q=inScene([x1,a.high,z1])
  const gap={gapLow:{value:p.clone().min(q)},gapHigh:{value:p.clone().max(q)}}
  const borrowed=r=>Object.fromEntries(lightNames.map(k=>[k+'B',r.lights[k]]))
  const [fromA,fromB]=[borrowed(a),borrowed(b)]
  Object.assign(a.lights,fromB,gap);Object.assign(b.lights,fromA,gap)
}
const linear=(color,power)=>new T.Color(color).multiplyScalar(power)

const doorTrim=0xeceae3
class Room{
  // bounds are [x from, x to, z from, z to]. Openings belong to a side: n is the
  // far wall (-z), s the near one, w and e the two ends.
  constructor(parent,name,bounds,look){
    const [x0,x1,z0,z1]=bounds,high=look.high||2.6
    Object.assign(this,{name,bounds,high,look,g:group(parent),skirting:[],doors:[],moving:[]})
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
  c=color=>this.color(color)
  color(color){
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
    const g=this.on(side,0)
    g.side=side
    const holes=(this.look.holes?.[side]||[]).toSorted((a,b)=>a.from-b.from)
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
  // Baseboards wait until the doors are in, so they stop at each door's frame.
  board(g,white,flip,a,b){this.skirting.push({g,white,flip,a,b})}
  skirt(){
    for(const {g,white,flip,a,b} of this.skirting){
      let at=a
      const lay=to=>{if(to-at>.02)box(g,white,flip*(at+to)/2,.045,.007,to-at,.09,.014)}
      for(const [from,to] of this.doors.filter(d=>d.side===g.side && d.from<b && d.to>a).map(d=>[d.from,d.to]).sort((p,q)=>p[0]-q[0])){lay(Math.min(b,from));at=Math.max(at,to)}
      lay(b)
    }
  }
  // Pieces of one color become a single shape, and pictures join their own kind.
  // Parts that move are merged on their own.
  fuse(){
    const {moving:movers=[]}=this
    if(this.skirting)this.skirt()
    const moving=movers.map(o=>[o,o.parent])
    for(const [o] of moving)o.removeFromParent()
    for(const g of [this.g,...movers])Room.prototype.merge.call(this,g)
    for(const [o,parent] of moving)parent.add(o)
  }
  merge(g){
    const sets=new Map(),color=new T.Color(),at=new T.Matrix4()
    g.updateWorldMatrix(true,true)
    const home=g.matrixWorld.clone().invert(),used=[]
    g.traverse(o=>{
      if(!o.isMesh || !o.material.visible)return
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
// The same view through the slats of a white blind.
const slats=basic(0xffffff,{map:texture(256,720,(c,w,h)=>{
  c.drawImage(outside.image,0,0,w,h)
  for(let y=0;y<h;y+=16){
    c.fillStyle='#eef2f5e8';c.fillRect(0,y,w,10);c.fillStyle='#b9c4cde0';c.fillRect(0,y+8,w,2)
  }
  c.fillStyle='#d5dbe0';for(const x of [.2,.8])c.fillRect(w*x,0,2,h)
})})
function drape(r,g,color,x,top,w,h,z=.07,folds=5){
  const shape=new T.PlaneGeometry(w,h,folds*8,1),v=shape.attributes.position
  for(let i=0;i<v.count;i++)v.setZ(i,.026*Math.sin((v.getX(i)/w+.5)*folds*2*pi))
  shape.computeVertexNormals()
  mesh(g,shape,color.isMaterial?color:r.soft(color),x,top-h/2,z)
}
// Sheer curtains let the window show through.
let veil
const gauze=()=>veil??=basic(0xffffff,{transparent:true,depthWrite:false,map:texture(512,256,(c,w,h)=>{
  c.clearRect(0,0,w,h)
  for(let x=0;x<w;x++){
    const fold=.5+.5*Math.sin(x/w*2*pi*9+Math.sin(x/w*17)*1.3),v=214+34*fold
    c.fillStyle=`rgba(${v},${v},${v-3},${.62+.26*fold})`;c.fillRect(x,0,1,h)
  }
})})
// A sash window with its curtains. Each curtain is [color, x, width].
function pane(r,side,at,y,w,h,curtains=[],{long=y+h/2+.02,blind=false}={}){
  const g=r.on(side,at),white=r.c(0xf1efe8)
  plane(g,blind?slats:daylight,0,y,.006,w,h)
  box(g,white,0,y-h/2-.075,.026,w+.16,.025,.05)
  for(const s of [-1,1])box(g,white,s*(w/2+.03),y,.02,.07,h+.13,.04)
  for(const e of [-1,0,1])box(g,white,0,y+e*(h/2+.03),.02+(e?0:.004),w+.12,e?.07:.045,.04)
  for(const s of [-1,1])box(g,white,s*w/6,y,.014,.014,h,.012)
  for(const s of [-1,1])box(g,white,0,y+s*h/4,.014,w,.014,.012)
  if(curtains.length){
    const top=y+h/2+.16
    cyl(g,r.c(0x59565a),0,top+.01,.075,.011,w+.75).rotation.z=pi/2
    for(const s of [-1,1]){ball(g,r.c(0x59565a),s*(w/2+.39),top+.01,.075,.022);box(g,r.c(0x59565a),s*(w/2+.3),top+.01,.035,.012,.012,.08)}
    for(const [color,x,wide,sheer] of curtains){
      if(!sheer){drape(r,g,color,x,top+.03,wide,long+.12,.085,Math.max(3,Math.round(wide/.09)));continue}
      const veil=plane(g,gauze(),x,top-(h+.35)/2,.06,wide,h+.35)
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
  const g=r.on(side,at),m=r.c(color),gap=wide/2+.07
  r.doors.push({side,from:at-gap,to:at+gap})
  box(g,m,0,1.01,.004,wide,2.02,.02)
  for(const s of [-1,1])box(g,r.c(trim),s*(wide/2+.035),1.05,.012,.07,2.1,.03)
  box(g,r.c(trim),0,2.065,.013,wide+.14,.07,.032)
  for(const y of [.97,1.11])ball(g,r.c(0x8f8a82),wide/2-.07,y,.045,y>1?.018:.027,y>1?.018:.027,.02)
  return g
}
function fan(r,x,z,color,blade,{lit=false,blades=5,wide=.12,shades=false}={}){
  const g=group(r.g,x,r.high,z),m=r.c(color)
  cyl(g,m,0,-.03,0,.085,.06,.095);cyl(g,m,0,-.09,0,.04,.08);cyl(g,m,0,-.18,0,.1,.12,.105);cyl(g,r.c(0x77736c),0,-.18,0,.107,.012)
  for(let i=0;i<blades;i++){
    const arm=group(g,0,-.17,0)
    arm.rotation.y=.4+i*2*pi/blades
    box(arm,m,.15,-.004,0,.14,.012,.045)
    slab(arm,r.c(blade),.44,0,0,.5,.011,wide,.05).rotation.x=.2
  }
  const bulb=lit?basic(0xfff3d9):r.c(0xf0ece2)
  if(shades)for(let i=0;i<3;i++){
    const a=i*2*pi/3
    cyl(g,m,Math.sin(a)*.06,-.27,Math.cos(a)*.06,.014,.07);cyl(g,bulb,Math.sin(a)*.09,-.33,Math.cos(a)*.09,.05,.07,.03)
  }else ball(g,bulb,0,-.25,0,.1,.07,.1)
  // Pull chains hang from the lit one.
  if(lit){
    for(const s of [-1,1]){cyl(g,r.c(0xd8d4c8),s*.075,-.35,.03,.003,.16,.003,6);cyl(g,r.c(0xf1eee4),s*.075,-.45,.03,.008,.045,.006,8)}
    glow(g,0,-.3,0,1.1,0xffe2ae,.35)
  }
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
  slab(g,m,0,.445,.01,.43,.028,.41,.07)
  // The back is one bent board on two legs that lean outward.
  const back=new T.BoxGeometry(.44,.18,.02,10,1,1),v=back.attributes.position
  for(let i=0;i<v.count;i++)v.setZ(i,v.getZ(i)+v.getX(i)**2*.9)
  back.computeVertexNormals()
  mesh(g,back,m,0,.76,-.245).rotation.x=-.12
  for(const s of [-1,1]){
    cyl(g,m,s*.185,.36,-.215,.014,.74,.018,8).rotation.set(-.07,0,s*.05)
    cyl(g,m,s*.185,.22,.17,.013,.45,.019,8).rotation.set(-.12,0,s*.09)
    box(g,m,s*.17,.415,-.01,.02,.04,.34)
  }
  contact(g,0,0,.7,.7)
  if(taken)block(x,z,.4,.4)
}
function stool(r,x,z){
  const g=group(r.g,x,0,z),m=r.c(0xcda36a)
  slab(g,m,0,.665,0,.41,.032,.35,.1)
  for(const s of [-1,1]){
    for(const t of [-1,1])cyl(g,m,s*.165,.325,t*.135,.017,.655,.017,8).rotation.set(t*-.06,0,s*.06)
    box(g,m,s*.172,.2,0,.018,.025,.28);box(g,r.c(0xb9b2a6),0,.25,s*.142,.34,.022,.016)
  }
  contact(g,0,0,.65,.6)
  block(x,z,.36,.32)
}
// A made bed. The head is at z=0 and the foot runs along +z.
function bed(r,p,w,l,cover,pillow,{sheet=cover,drop=.36,pattern}={}){
  const top=pattern?r.image(pattern):r.c(cover),sides=pattern?r.image(pattern,{side:T.DoubleSide}):cover
  box(p,r.c(0x4b413b),0,.17,l/2,w-.1,.2,l-.1)
  box(p,r.c(sheet),0,.42,l/2,w,.26,l,.07)
  box(p,top,0,.415,l*.61,w+.07,.31,l*.79,.075)
  // Its near end is folded back.
  box(p,top,0,.565,l*.27,w+.05,.05,.24,.024)
  // The cover hangs in loose folds down both sides and the foot.
  for(const [x,z,wide,turn] of [[-w/2-.035,l*.62,l*.74,-pi/2],[w/2+.035,l*.62,l*.74,pi/2],[0,l+.012,w-.02,0]]){
    const side=group(p,x,0,z)
    side.rotation.y=turn
    drape(r,side,sides,0,.46,wide,drop,0,Math.round(wide/.24))
  }
  for(const s of [-1,1]){
    cushion(p,r.c(pillow),s*w*.24,.63,.2,w*.46,.2,.44).rotation.set(-.55,s*.05,0)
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

// The front hall and the bedroom hallway are one continuous wall and ceiling.
const hallPaint={wall:0xb4bab8,ceiling:0xdadbd4}
function frontHall(p){
  const r=new Room(p,'Front hall',[-2.4,-.95,-7.4,-3.63],{
    ...hallPaint,floor:'gray',lamp:[-1.7,2.1,-5.9],lampPower:.55,ambientPower:.5,sky:[-1.7,1.5,-3.6],skyColor:0xffca94,skyPower:.4,
    edges:[-3.4,.2,-7.4,-3.3],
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
  const brass=r.c(0x9b7a45)
  cyl(r.g,brass,-1.67,2.41,-5.9,.045,.03,.03);cyl(r.g,brass,-1.67,2.585,-5.9,.055,.03);ball(r.g,brass,-1.67,2.135,-5.9,.016,.022,.016)
  // A switch by the kitchen, and dark strips where the wood floors begin.
  lightSwitch(r.on('s',-1.24),r.c,0,1.16)
  box(r.g,r.c(0x3b302b),-2.4,.005,-4.165,.05,.012,1.07)
  outlet(r.on('w',-5.6),r.c,0)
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
  // The lamp stands on bent wire legs, and the plate on a pale mat.
  for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]])tube(dresser,r.c(0xcfcac0),[[-.2+x*.075,.863,z*.06],[-.2+x*.045,1,z*.036],[-.2+x*.028,1.09,z*.02]],.0035,8)
  cyl(dresser,basic(0xffe3a4),-.2,1.17,0,.105,.17,.095);glow(dresser,-.2,1.18,0,1.1,0xffc566,.42)
  box(dresser,r.c(0xe9e2d0),.17,.865,.02,.42,.004,.32);cyl(dresser,r.c(0xd8322f),.19,.874,.03,.15,.014)
  const north=r.on('n',0)
  outlet(north,r.c,-.76);outlet(north,r.c,.42);outlet(north,r.c,3.6)
  tube(north,r.c(0xd9d0b6),[[-.76,.3,.02],[-.78,.05,.05],[-.86,.012,.2],[-.7,.01,.14],[-.5,.012,.05],[-.46,.5,.02],[-.5,.86,.05]],.003,40)
  floorVent(r.g,r.c,.72,-7.22);floorVent(r.g,r.c,3.35,-7.22)
  const south=r.on('s',0)
  lightSwitch(south,r.c,-1.36);outlet(south,r.c,-.12,.4);outlet(south,r.c,-4.2)
  pane(r,'n',1.9,1.4,1.3,1.35,[[0xf2f3f1,0,1.3,1],[0x77716f,-.92,.62],[0x77716f,.92,.62]])
  // The gray table seats eight.
  const t=group(r.g,1.55,0,-5.6)
  box(t,r.c(0x9aa6ac),0,.735,0,2.1,.035,.92,.008);box(t,r.c(0xb9b3a4),0,.69,0,2,.06,.82)
  for(const x of [-1,1])for(const z of [-1,1])box(t,r.c(0xc4b79f),x*.99,.36,z*.4,.065,.72,.065)
  contact(t,0,0,2.7,1.5);block(1.55,-5.6,2.1,.92)
  for(const x of [.95,1.55,2.15]){chair(r,x,-6.2,0);chair(r,x,-5,pi)}
  chair(r,.33,-5.6,pi/2);chair(r,2.78,-5.6,-pi/2)
  fan(r,1.55,-5.6,0xb0aca4,0x6d6660,{blades:3,wide:.14})
  stool(r,-.3,-4.05);stool(r,.55,-4.05)
  // The far end is a sitting area: a small sofa, an armchair, a lamp and a print.
  const sofa=group(r.g,4.72,0,-6.45),pale=r.c(0xe3ddd0)
  sofa.rotation.y=-pi/2
  box(sofa,pale,0,.28,.05,1.45,.24,.78,.05);box(sofa,pale,0,.6,-.28,1.45,.55,.18,.07)
  for(const s of [-1,1]){box(sofa,r.c(0xeae5da),s*.33,.45,.08,.65,.15,.62,.05);box(sofa,pale,s*.68,.45,.05,.13,.42,.78,.05)}
  const flowers=texture(256,256,(c,w,h)=>{
    c.fillStyle='#efe6d6';c.fillRect(0,0,w,h)
    ;['#c4342e','#2f7f8c','#e29a35','#c4342e','#50794a','#7a2f45','#c4342e','#2f7f8c','#d9663a'].forEach((color,i)=>{
      const x=50+(i%3)*78,y=48+Math.floor(i/3)*80
      c.fillStyle=color;for(let k=0;k<6;k++){c.beginPath();c.ellipse(x+Math.cos(k)*17,y+Math.sin(k)*17,17,11,k,0,2*pi);c.fill()}
      c.fillStyle='#f2d38a';c.beginPath();c.arc(x,y,8,0,2*pi);c.fill()})
    grain(c,w,h,18)
  })
  cushion(sofa,r.image(flowers),.3,.68,-.05,.42,.15,.4).rotation.set(pi/2-.3,0,-.15)
  cushion(sofa,r.c(0xcfc4ac),-.02,.7,-.13,.42,.15,.4).rotation.set(pi/2-.2,0,.1)
  contact(sofa,0,.03,1.9,1.2);block(4.72,-6.45,.86,1.5)
  framed(r,'e',-5.75,1.68,.84,.94,woods(),0x3a3936,0)
  // A small wooden table stands between the sofa and the lamp.
  slab(r.g,r.c(0xa9773f),4.87,.5,-5.4,.4,.03,.4,.03)
  for(const x of [-1,1])for(const z of [-1,1])box(r.g,r.c(0x99693a),4.87+x*.16,.245,-5.4+z*.16,.03,.49,.03)
  contact(r.g,4.87,-5.4,.7,.7);block(4.87,-5.4,.4,.4)
  standingLamp(r,4.92,-5.02)
  const arm=group(r.g,4.55,0,-4.45),wood=r.c(0xb98a58)
  arm.rotation.y=-pi/2-.35
  box(arm,r.c(0xe9e5dc),0,.4,.02,.56,.13,.56,.05);box(arm,r.c(0xe9e5dc),0,.68,-.27,.54,.5,.12,.05).rotation.x=-.2
  for(const s of [-1,1]){box(arm,wood,s*.31,.56,.02,.045,.035,.62);for(const e of [-1,1])box(arm,wood,s*.31,.28,.02+e*.27,.045,.56,.045)}
  cushion(arm,r.c(0x4d6a4b),0,.63,-.13,.4,.13,.36).rotation.x=pi/2-.3
  contact(arm,0,0,1,1);block(4.55,-4.45,.66,.66)
  // Both glass doors stand open into this room.
  leaf(r,1.66,-3.67,pi*.53,{wide:.63,style:'glass'});leaf(r,2.94,-3.67,pi*.47,{wide:.63,style:'glass'})
  return r
}
function office(p){
  const r=new Room(p,'Office',[1.26,4.4,-3.49,-.22],{
    wall:0xa6b6bb,ceiling:0xcdd6d8,floor:'honey',lamp:[2.9,2.2,-1.8],lampColor:0xf0f4f8,lampPower:.4,sky:[4.1,1.6,-1.7],skyPower:1.15,ambient:0xf0f5f8,ambientPower:.58,
    holes:{n:[{from:1.65,to:2.95,top:2.08}],w:[{from:-1.55,to:-.75,top:2.06}]}})
  pane(r,'e',-1.75,1.5,.95,1.15,[[0xf6f8f7,0,1.1,1]],{blind:true})
  floorVent(r.g,r.c,4.24,-1.15,0x4a4d50,true);outlet(r.on('e',-2.9),r.c,0);outlet(r.on('s',4.0),r.c,0)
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
  // Stop tabs, drawbars and a music desk.
  const stops=texture(900,120,(c,w,h)=>{
    c.fillStyle='#241a18';c.fillRect(0,0,w,h)
    for(let i=0;i<34;i++){c.fillStyle=['#e9e4d6','#e9e4d6','#b8412f','#d9b04c','#3b3a3f'][Math.floor(Math.random()*5)];c.fillRect(20+i*25.6,18,17,40)}
    for(let i=0;i<26;i++){c.fillStyle=i%4?'#8b6a52':'#d8d2c4';c.fillRect(34+i*32,78,18,24)}
  })
  plane(o,r.image(stops),0,1.045,-.068,1.12,.15)
  const desk=box(o,r.c(0x55585a),0,1.36,-.13,.66,.22,.012);desk.rotation.x=-.28;box(o,wood,0,1.262,-.07,.68,.02,.05)
  for(const s of [-1,1]){const cheek=box(o,wood,s*.605,.93,.08,.035,.24,.34);cheek.rotation.x=.12}
  contact(o,0,.1,1.7,1.1);block(2.95,-.55,1.32,.66)
  box(r.g,r.c(0x5f3421),2.95,.52,-1.12,1,.05,.3);for(const s of [-1,1])box(r.g,r.c(0x5f3421),2.95+s*.44,.26,-1.12,.05,.5,.28)
  block(2.95,-1.12,1,.3);contact(r.g,2.95,-1.12,1.3,.6)
  framed(r,'s',2.8,1.85,.5,.64,photo(),0x8a8784,.075)
  // A black desk runs along the kitchen wall, with a clip lamp and a desk chair.
  const black=r.c(0x25252a)
  box(r.g,black,1.62,.735,-2.42,.68,.035,1.4,.006)
  for(const x of [1.33,1.9])for(const z of [-3.06,-1.78])box(r.g,black,x,.36,z,.045,.72,.045)
  contact(r.g,1.62,-2.42,1.1,1.9);block(1.6,-2.42,.7,1.42)
  // The lamp has a bendy neck.
  cyl(r.g,black,1.42,.766,-1.88,.065,.026,.055)
  tube(r.g,r.c(0x3a393c),[[1.42,.77,-1.88],[1.4,.9,-1.88],[1.43,1.02,-1.88],[1.4,1.13,-1.88],[1.46,1.19,-1.88]],.007)
  cyl(r.g,black,1.5,1.17,-1.88,.058,.09,.03).rotation.z=.75;ball(r.g,r.c(0xcdb98c),1.525,1.145,-1.88,.035)
  // A gray mat with loose cables lies under it.
  const felt=texture(300,300,(c,w,h)=>{
    c.fillStyle='#8b8a80';c.fillRect(0,0,w,h)
    for(let i=0;i<220;i++){c.fillStyle=['#6e6f6855','#a9a79a55','#5c5f5a55'][i%3];c.beginPath();c.ellipse(Math.random()*w,Math.random()*h,8+Math.random()*26,5+Math.random()*14,Math.random()*3,0,2*pi);c.fill()}
    grain(c,w,h,30)
  })
  plane(r.g,r.image(felt),1.72,.0095,-2.42,.8,1.15,true)
  tube(r.g,r.c(0x1a1a1d),[[1.3,.3,-2.05],[1.34,.03,-2.1],[1.5,.018,-2.2],[1.62,.018,-2.1],[1.55,.018,-2],[1.46,.018,-2.12],[1.58,.018,-2.4],[1.74,.018,-2.5],[1.66,.018,-2.66],[1.52,.018,-2.56],[1.6,.018,-2.42]],.005,60)
  // By the kitchen door are a painted switch plate and a small remote.
  const plate=texture(120,170,(c,w,h)=>{
    c.fillStyle='#b9a582';c.fillRect(0,0,w,h)
    for(let i=0;i<40;i++){c.fillStyle=['#7f8a63','#a5583f','#d8c79c','#5d6b52'][i%4]+'aa';c.beginPath();c.ellipse(Math.random()*w,Math.random()*h,5+Math.random()*11,3+Math.random()*7,Math.random()*3,0,2*pi);c.fill()}
    c.fillStyle='#efe8d6';c.fillRect(w/2-10,h/2-22,20,44)
  })
  const west=r.on('w',-1.72)
  box(west,r.c(0x9d8a68),0,1.2,.005,.09,.135,.01);plane(west,r.image(plate),0,1.2,.0105,.086,.13)
  box(west,r.c(0x2a2b2e),.075,1.24,.01,.035,.085,.02);outlet(west,r.c,1.55)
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
  // A small speaker and a wire basket are on the rack.
  box(r.g,black,4.02,.83,-.46,.13,.19,.14,.01);cyl(r.g,r.c(0x4b4c50),4.02,.82,-.533,.042,.006).rotation.x=pi/2;cyl(r.g,r.c(0x4b4c50),4.02,.885,-.533,.02,.006).rotation.x=pi/2
  box(r.g,r.c(0x4a4348),4.12,.52,-.5,.34,.1,.26,.01);box(r.g,r.c(0x74695e),4.06,.27,-.5,.22,.1,.24)
  fan(r,2.9,-1.95,0x1f1e22,0x17161a,{blades:4,wide:.19,shades:true})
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
    ...hallPaint,floor:'honey',lamp:[-4.6,2.25,-4.15],lampPower:.95,ambientPower:.5,
    edges:[-8.2,-1.2,-4.7,-3.63],
    holes:{e:[{from:-4.7,to:-3.63,top:2.6,bare:true}],
      s:[{from:-4.64,to:-3.9,top:2.03,deep:.14},{from:-7.95,to:-7.2,top:2.03,deep:.14}],
      n:[{from:-7.3,to:-6.55,top:2.03,deep:.13}],w:[{from:-4.55,to:-3.8,top:2.03,deep:.13}]}})
  // A closet door by the front hall, and a linen closet past the bathroom.
  shutDoor(r,'n',-2.93,.76)
  shutDoor(r,'s',-5.76,.6)
  cyl(r.g,basic(0xfff4dc),-4.6,2.54,-4.15,.15,.1,.17);cyl(r.g,r.c(0xb7b2a6),-4.6,2.585,-4.15,.18,.03)
  glow(r.g,-4.6,2.46,-4.15,1.1,0xffe9bd,.35)
  // An attic hatch with its cord, a thermostat and a switch.
  const hatch=group(r.g,-6.4,2.597,-4.16)
  box(hatch,r.c(0xf0eee6),0,0,0,1.1,.016,.62);box(hatch,r.c(0xdedcd3),0,-.004,0,1.02,.016,.54)
  cyl(r.g,r.c(0xe8e5da),-5.98,2.45,-4.16,.003,.28)
  const wall=r.on('n',0),near=r.on('s',0)
  box(wall,r.c(0xe9e8e1),-4.35,1.45,.012,.1,.085,.024);box(wall,r.c(0xb9c0b8),-4.35,1.462,.025,.05,.026,.002)
  // A night light, switches, a door chime, a smoke alarm and an air return.
  outlet(wall,r.c,-4.75,.5);box(wall,r.c(0xf6f3ea),-4.75,.53,.03,.045,.075,.045,.01)
  lightSwitch(wall,r.c,-6.36);lightSwitch(near,r.c,3.73);lightSwitch(r.on('w',-4.65),r.c,0)
  box(wall,r.c(0xf0eee6),-6.2,2.2,.025,.17,.12,.05,.01)
  cyl(r.g,r.c(0xefede6),-5.35,2.585,-4.16,.075,.03,.065);cyl(r.g,r.c(0xc9c6bd),-5.35,2.568,-4.16,.03,.006)
  wallGrille(near,r.c,5.76,2.33,.56,.3)
  return r
}
function bathroom(p){
  const r=new Room(p,'Bathroom',[-5.57,-3.82,-3.49,-.3],{
    wall:0xb0babd,ceiling:0xe6e8e8,floor:'gray',along:true,lamp:[-5.17,2.1,-2.5],lampColor:0xfff0dc,lampPower:1,ambientPower:.55,
    holes:{n:[{from:-4.64,to:-3.9,top:2.03}]}})
  const white=r.c(0xf3f3f0),steel=r.c(0xaaa69e)
  // Going in, the vanity is along the right wall: two sinks side by side under
  // one long mirror. The toilet comes next, and the tub fills the far end.
  const v=r.on('w',-2.55)
  box(v,r.c(0xe4e3de),0,.42,.27,1.4,.78,.52);box(v,r.c(0x5b5450),0,.03,.24,1.36,.06,.46)
  for(const x of [-.52,-.18,.18,.52])box(v,r.c(0xeeede8),x,.42,.533,.31,.66,.014)
  for(const x of [-.4,-.3,.3,.4])ball(v,steel,x,.62,.55,.014)
  const marble=texture(700,280,(c,w,h)=>{
    c.fillStyle='#f4f3ef';c.fillRect(0,0,w,h)
    for(let i=0;i<9;i++){c.strokeStyle='#b9b6b045';c.lineWidth=1+Math.random()*4;c.beginPath();c.moveTo(Math.random()*w,0);c.bezierCurveTo(Math.random()*w,h*.3,Math.random()*w,h*.6,Math.random()*w,h);c.stroke()}
  })
  box(v,r.image(marble),0,.835,.28,1.44,.04,.57);box(v,r.c(0xcfc9bd),0,.91,.01,1.44,.11,.02)
  for(const s of [-1,1]){
    // Square sinks sit under the counter, each with a tall curved tap.
    const x=s*.36
    slab(v,r.c(0xc9cac7),x,.8555,.3,.44,.003,.31,.05);slab(v,r.c(0xe9eae7),x,.8575,.305,.42,.003,.285,.045);slab(v,r.c(0xd6d8d5),x,.8595,.31,.33,.003,.2,.05)
    cyl(v,steel,x,.863,.31,.024,.007)
    cyl(v,steel,x,.875,.09,.02,.04)
    tube(v,steel,[[x,.88,.09],[x,1.01,.09],[x,1.07,.115],[x,1.075,.165],[x,1.03,.195],[x,1,.198]],.0115,24,8)
    for(const e of [-1,1]){cyl(v,steel,x+e*.1,.885,.09,.016,.06);box(v,steel,x+e*.125,.918,.09,.07,.009,.011)}
  }
  // A clear soap bottle, a tumbler and a hand towel on its ring.
  bottle(v,r.c,.63,.857,.16,0xd8c88e,.2,.032);box(v,white,.612,1.055,.16,.05,.014,.016)
  cyl(v,r.c(0xdfe4e4),-.63,.9,.13,.03,.09)
  outlet(v,r.c,.655,1.12)
  const side=r.on('n',-5.26)
  cyl(side,steel,0,1.42,.025,.02,.05).rotation.x=pi/2
  tube(side,steel,Array.from({length:17},(_,i)=>[Math.sin(i*pi/8)*.075,1.345+Math.cos(i*pi/8)*.075,.045]),.005,40)
  const terry=texture(128,256,(c,w,h)=>{c.fillStyle='#f3f1ea';c.fillRect(0,0,w,h);for(let x=0;x<w;x+=11){c.fillStyle='#d9d6cc';c.fillRect(x,0,3,h)}grain(c,w,h,26)})
  box(side,r.image(terry),0,1.08,.05,.19,.42,.05,.02)
  cyl(v,white,0,.89,.12,.05,.075,.055)
  for(const [x,y,w,h,color] of [[-.02,.96,.022,.045,0x4f6f43],[.02,.95,.026,.03,0x7f9a5c],[-.005,.945,.024,.026,0xc9b443],[.032,.985,.014,.012,0xf0cf2c]])ball(v,r.c(color),x,y,.12,w,h,w)
  // A pale reflection of the far wall stands in for a working mirror.
  const reflection=texture(512,300,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#b7c4cb');g.addColorStop(.5,'#c9d3d7');g.addColorStop(1,'#a2afb6')
    c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#e9e8e3';c.fillRect(w*.7,h*.16,w*.24,h*.84);c.fillStyle='#ffffff30'
    c.beginPath();c.moveTo(w*.1,h);c.lineTo(w*.35,0);c.lineTo(w*.44,0);c.lineTo(w*.19,h);c.fill()
  })
  box(v,r.c(0xb3b1a8),0,1.5,.015,1.36,.86,.03);box(v,r.c(0xe4e2da),0,1.5,.0285,1.25,.75,.004);plane(v,r.image(reflection),0,1.5,.031,1.22,.72)
  box(v,steel,0,2.05,.05,.7,.05,.05)
  for(const x of [-.25,0,.25]){cyl(v,r.c(0x8b867e),x,2.05,.085,.022,.05).rotation.x=pi/2;cyl(v,basic(0xfff4e0),x,2.0,.12,.05,.1,.04);glow(v,x,2.02,.12,.45,0xfff0d0,.35)}
  block(-5.29,-2.55,.56,1.44)
  const t=r.on('w',-1.45)
  box(t,white,0,.58,.11,.42,.36,.18,.03);box(t,white,0,.775,.11,.44,.03,.2,.01);box(t,steel,-.15,.7,.205,.06,.014,.014)
  box(t,white,0,.2,.3,.2,.4,.34,.05);ball(t,white,0,.34,.42,.19,.1,.25);ball(t,r.c(0xe7e7e3),0,.42,.42,.19,.018,.25)
  block(-5.25,-1.45,.64,.44);contact(t,0,.35,.8,.9)
  const [x0,x1,,z1]=r.bounds,cx=(x0+x1)/2,wide=x1-x0,front=z1-.74
  box(r.g,white,cx,.27,front,wide,.54,.07);box(r.g,white,cx,.2,z1-.37,wide,.02,.72);box(r.g,white,cx,.28,z1-.02,wide,.56,.04)
  for(const x of [x0+.04,x1-.04])box(r.g,white,x,.28,z1-.37,.08,.55,.74)
  // The surround is glossy white panels.
  box(r.g,white,cx,1.25,z1-.006,wide,1.5,.012)
  for(const x of [x0+.006,x1-.006])box(r.g,white,x,1.25,z1-.38,.012,1.5,.76)
  // Rubber shelves are stacked in both far corners, full of soaps.
  const rubber=r.c(0xc9cdcb),lip=r.c(0xb3b8b6)
  for(const s of [-1,1]){
    const corner=group(r.g,s<0?x0+.014:x1-.014,0,z1-.014)
    corner.rotation.y=s<0?pi/2:pi
    for(let i=0;i<4;i++){
      const y=.86+i*.27
      mesh(corner,new T.CylinderGeometry(.2,.2,.018,14,1,false,0,pi/2),rubber,0,y,0)
      mesh(corner,new T.CylinderGeometry(.2,.2,.04,14,1,true,0,pi/2),r.soft(0xb3b8b6),0,y+.022,0)
      for(const e of [0,1])box(corner,lip,e?.1:.004,y+.012,e?.004:.1,e?.2:.008,.034,e?.008:.2)
    }
    const put=(x,row,z,color,h,wide,cap)=>bottle(corner,r.c,x,.869+row*.27,z,color,h,wide,cap)
    const bar=(x,row,z,color)=>box(corner,r.c(color),x,.9+row*.27,z,.078,.028,.05,.011).rotation.y=.7
    if(s<0){
      put(.06,2,.09,0x3f9a46,.2,.027,0x2f7a37);put(.12,2,.05,0xe9e6dc,.16,.024,0x8f9aa0)
      put(.06,1,.06,0x2f5f86,.19,.028);bar(.1,1,.12,0xf0e3cf);put(.05,0,.1,0x6b4b7c,.17,.026);put(.12,0,.06,0xd9a441,.15,.026);bar(.09,3,.09,0xc9925e)
    }else{
      put(.07,2,.05,0xf1efe8,.19,.027,0x3b7f95);put(.05,2,.12,0xb8482f,.15,.024);bar(.09,1,.07,0xa9c7b0);bar(.05,1,.14,0xe9d5da)
      put(.07,0,.08,0x9aa0a3,.18,.03,0x4a4d50);put(.13,0,.05,0x7fae9c,.13,.022);put(.06,3,.07,0xe2d7b0,.14,.026)
    }
  }
  // A fixed pane of glass closes the right half, held in a metal channel.
  const glass=wide*.5
  plane(r.g,basic(0xbfe0d8,{transparent:true,opacity:.2,depthWrite:false,side:T.DoubleSide}),x0+glass/2,1.24,front,glass,1.4)
  box(r.g,r.c(0xa9cfc4),x0+glass,1.24,front,.008,1.4,.01)
  box(r.g,steel,x0+.012,1.24,front,.022,1.4,.026);box(r.g,steel,x0+glass/2,.548,front,glass,.018,.026)
  // The shower head and taps are on the right wall, behind the glass.
  const q=r.on('w',z1-.37)
  tube(q,steel,[[0,2.0,.01],[0,2.02,.1],[0,1.98,.19],[0,1.94,.22]],.011);cyl(q,steel,0,1.995,.012,.032,.014).rotation.x=pi/2
  cyl(q,steel,0,1.915,.235,.095,.026,.03).rotation.x=-.35
  tube(q,steel,[[.02,1.93,.17],[.09,1.7,.07],[.08,1.3,.05],[.02,1.22,.05],[-.05,1.35,.05],[-.06,1.68,.06]],.007,40)
  cyl(q,steel,-.06,1.74,.075,.03,.03,.042).rotation.x=pi/2-.3;box(q,steel,-.06,1.66,.05,.022,.14,.022)
  cyl(q,steel,0,1.05,.02,.075,.014).rotation.x=pi/2;cyl(q,steel,0,1.05,.045,.022,.05).rotation.x=pi/2;box(q,steel,.03,1.05,.07,.09,.018,.014)
  cyl(q,steel,0,.7,.07,.022,.14).rotation.x=pi/2;cyl(q,steel,0,.44,.088,.035,.012).rotation.x=pi/2
  cyl(r.g,steel,x0+.3,.214,z1-.37,.028,.008)
  solids.push([x0,x1,front-.04,z1])
  const mat=texture(256,170,(c,w,h)=>{c.fillStyle='#74808f';c.fillRect(0,0,w,h);for(let i=0;i<1500;i++){c.fillStyle=['#93a0ae88','#56626f88','#8391a088'][i%3];c.fillRect(Math.random()*w,Math.random()*h,2+Math.random()*4,4+Math.random()*7)}grain(c,w,h,40)})
  slab(r.g,r.c(0x6c7785),-4.34,.011,-1.4,.85,.018,.55,.05);plane(r.g,r.image(mat),-4.34,.0205,-1.4,.83,.53,true)
  // The towel bar has come off the wall. Its left bracket is still up, two screw
  // holes show where the other was, and the bar lies along the baseboard.
  const bar=r.on('e',-2.0)
  cyl(bar,steel,-.25,1.29,.006,.03,.012).rotation.x=pi/2;cyl(bar,steel,-.25,1.29,.045,.012,.08).rotation.x=pi/2;ball(bar,steel,-.25,1.29,.085,.018)
  cyl(bar,r.c(0x3b3936),-.236,1.29,.085,.0085,.012).rotation.z=pi/2
  cyl(bar,r.c(0xc3cbcd),.25,1.29,.0012,.03,.002).rotation.x=pi/2
  for(const y of [1.274,1.306])cyl(bar,r.c(0x2d2b29),.25,y,.0028,.0045,.002,.0045,10).rotation.x=pi/2
  const fallen=group(bar,.03,.0115,.04);fallen.rotation.y=.035
  cyl(fallen,r.c(0xc6c2ba),0,0,0,.011,.5).rotation.z=pi/2
  box(r.g,r.c(0xf2f1ec),-4.62,2.59,-1.55,.3,.025,.3,.01);for(let i=-4;i<=4;i++)box(r.g,r.c(0xa9a8a2),-4.62+i*.027,2.576,-1.55,.007,.003,.22)
  leaf(r,-3.91,-3.46,-pi*.53,{wide:.7,style:'flat'})
  return r
}
function blueRoom(p){
  const r=new Room(p,"Maxwell's Man Cave",[-10,-6.5,-3.49,-.2],{
    wall:0xb0b8bd,ceiling:0xd2d8da,floor:'oak',accent:{s:0x5492aa},lamp:[-8.2,2.2,-1.9],lampColor:0xf2f5fa,lampPower:.35,sky:[-7.1,1.5,-.6],skyPower:1,ambient:0xeef3f8,ambientPower:.56,
    holes:{n:[{from:-7.95,to:-7.2,top:2.03}]}})
  const gray=0x85868f,sheer=0xf4f6f8
  pane(r,'s',-7.05,1.45,.62,1.3,[[sheer,0,.72,1],[gray,.42,.34]],{long:2.05,blind:true})
  pane(r,'w',-2.55,1.45,.8,1.3,[[sheer,0,.9,1],[gray,-.55,.4]],{long:2.05,blind:true})
  floorVent(r.g,r.c,-9.84,-2.95,0x6b5138,true);outlet(r.on('s',-9.75),r.c,0);outlet(r.on('e',-1.05),r.c,0);
  // On the left going in, a door leads to the room's own bathroom.
  shutDoor(r,'e',-1.95,.74);lightSwitch(r.on('n',-7.06),r.c,0)
  const b=group(r.g,-8.45,0,-.3)
  b.rotation.y=pi
  bed(r,b,1.6,2,0xeef1f4,0xf7f8f9,{pattern:bedding('#eceff2',{wrinkles:14,strength:.03,quilt:10})})
  // A second row of pillows leans on the wall.
  for(const s of [-1,1])cushion(b,r.c(0xdfe3e6),s*.39,.72,.09,.72,.17,.44).rotation.set(-1.1,0,0);block(-8.45,-1.35,1.75,2.15)
  framed(r,'s',-8.45,1.62,.95,.92,skyline(),0xd9d6cd,0)
  for(const x of [-7.42,-9.48]){
    const s=group(r.g,x,0,-.44)
    box(s,r.c(0xeeefee),0,.52,0,.4,.03,.36);box(s,r.c(0xeeefee),0,.22,0,.36,.025,.32)
    for(const a of [-1,1])for(const e of [-1,1])box(s,r.c(0xe2e3e2),a*.18,.26,e*.16,.025,.52,.025)
    box(s,r.c(0xf3f4f3),0,.455,0,.35,.09,.31);ball(s,r.c(0xb9b4aa),0,.455,-.165,.012)
    bronzeLamp(s,r.c,-.04,.535,.03,{round:true,shade:0xe6e2d8,base:0x5d5750});block(x,-.44,.4,.36)
  }
  // A box of tissues and a little dish by the window lamp.
  box(r.g,r.c(0x5c86ad),-7.5,.585,-.55,.12,.09,.12,.008);box(r.g,r.c(0xc9dbe8),-7.5,.585,-.5505,.123,.03,.123);cushion(r.g,r.c(0xffffff),-7.5,.655,-.55,.07,.08,.05)
  cyl(r.g,r.c(0xbfd3da),-7.33,.548,-.55,.035,.025,.045)
  // A long, dark dresser and a small chair along the end wall.
  const d=r.on('w',-1.3)
  box(d,r.c(0x55302a),0,.44,.24,1.1,.8,.42);box(d,r.c(0x63392f),0,.855,.24,1.16,.03,.46)
  for(const s of [-1,1])for(let i=0;i<3;i++){box(d,r.c(0x643a31),s*.27,.19+i*.24,.455,.5,.21,.014);ball(d,r.c(0xa88c5a),s*.27,.19+i*.24,.47,.014)}
  box(d,r.c(0xcdbb95),0,.873,.24,.9,.005,.26)
  block(-9.76,-1.3,.48,1.16);contact(d,0,.25,1.5,.8)
  framed(r,'w',-1.3,1.6,.42,.34,landscape('#cfd8dc',['#9fb0b8','#8599a3','#b9c4c6'],['#5f7480','#7f8f92','#455861']))
  chair(r,-9.7,-3.15,pi/2,0x9c6a45)
  fan(r,-8.3,-1.9,0xcfcdc8,0x6a5f58,{blades:4,wide:.14})
  leaf(r,-7.21,-3.46,-pi*.27,{wide:.72,style:'flat'})
  return r
}
function redRoom(p){
  const r=new Room(p,"Matthew's Gooning Room",[-7.62,-4.15,-7.4,-4.83],{
    wall:0xcac4ba,ceiling:0xe8e2d8,floor:'dark',lamp:[-6.3,2.2,-6.1],lampPower:1,sky:[-7.4,1.5,-7.1],skyPower:.6,ambientPower:.52,
    holes:{s:[{from:-7.3,to:-6.55,top:2.03}],w:[{from:-6.28,to:-5.62,top:2.04,deep:.08}]}})
  const waves=texture(200,600,(c,w,h)=>{
    c.fillStyle='#3d7d92';c.fillRect(0,0,w,h)
    for(let y=0;y<h;y+=20)for(let x=(y%40?0:17)-20;x<w;x+=34){c.fillStyle=(x+y)%3?'#7fb2bd':'#25596d';c.beginPath();c.ellipse(x,y,14,5,-.3,0,2*pi);c.fill()}
  })
  pane(r,'n',-6.9,1.4,.85,1.35,[[0xf6f4ee,.3,.6,1],[r.image(waves,{side:T.DoubleSide}),-.52,.34]],{long:2,blind:true})
  floorVent(r.g,r.c,-6.8,-7.2,0x8d7b62);lightSwitch(r.on('s',-7.47),r.c,0);outlet(r.on('w',-7.05),r.c,0);outlet(r.on('s',-6.4),r.c,0,.4)
  // A steel canopy frame stands around a bed with a red quilt.
  const b=group(r.g,-4.91,0,-4.92),steel=r.c(0xa9aaa8)
  b.rotation.y=pi
  bed(r,b,1.3,1.9,0xb3122b,0xe5583f,{sheet:0xe2553c,pattern:bedding('#b8122c',{wrinkles:90,strength:.13})})
  cushion(b,r.c(0xf2ece4),.2,.76,.38,.56,.2,.4).rotation.set(-.7,.35,.1)
  for(const x of [-.72,.72]){
    for(const z of [.03,1.97])box(b,steel,x,1.02,z,.05,2.04,.05)
    box(b,steel,x,2.02,1,.05,.07,1.94);box(b,steel,x,.2,1,.04,.09,1.94)
  }
  for(const z of [.03,1.97])box(b,steel,0,2.02,z,1.44,.07,.05)
  block(-4.91,-5.92,1.5,2.04)
  // White cube shelves and a wicker hamper along the window wall.
  const s=r.on('n',-4.95),white=r.c(0xece8dd)
  // The openings are uneven: one long, then a long and a short, then small ones.
  for(let i=0;i<=4;i++)box(s,white,0,.03+i*.36,.17,1.1,.025,.3)
  for(const x of [-.54,.54])box(s,white,x,.75,.17,.025,1.46,.3)
  for(const [x,row] of [[-.18,0],[.18,0],[-.18,1],[.18,1],[.18,2]])box(s,white,x,.21+row*.36,.17,.022,.36,.3)
  box(s,r.c(0xd9d4c7),0,.75,.025,1.08,1.45,.01)
  const netting=texture(160,100,(c,w,h)=>{c.fillStyle='#8d8b86';c.fillRect(0,0,w,h);c.strokeStyle='#e6e3da';c.lineWidth=3;for(let x=-h;x<w;x+=14){c.beginPath();c.moveTo(x,0);c.lineTo(x+h,h);c.moveTo(x+h,0);c.lineTo(x,h);c.stroke()}})
  for(const x of [-.36,0,.36])box(s,r.image(netting),x,.145,.18,.29,.19,.24)
  // Everyday things fill it: books, folded clothes, games, plants and a speaker.
  const pile=(x,y,w,colors,h=.028)=>colors.forEach((color,i)=>box(s,r.c(color),x+(i%2)*.006,y+h*(i+.5),.18,w-(i%3)*.012,h-.003,.2,h>.03?.003:.01))
  const at=[.043,.403,.763,1.123,1.483]
  pile(0,at[1],.25,[0xc9584d,0xe8ddd2,0xc9584d,0x8d99a6,0xe3d7bf])
  books(s,r.c,-.52,at[1],.15,.24,[0x6b7f88,0xb9a27c,0x9a5a4a,0x3f5468,0xd8c9a4,0x54704f])
  plant(s,r.c,.3,at[1],.17,.15);cyl(s,r.c(0xe9e2d2),.45,at[1]+.05,.2,.032,.1);cyl(s,r.c(0x2b2622),.45,at[1]+.105,.2,.002,.014)
  books(s,r.c,-.52,at[2],.15,.36,[0x2f4a63,0xc7a25a,0x8d3b34,0xe5dcc8,0x47624a,0x1f2226,0xb5633c,0x7a879a,0xd9cdb2])
  cyl(s,r.c(0x8a6a3c),-.03,at[2]+.012,.18,.05,.024);ball(s,r.c(0x5b8fa8),-.03,at[2]+.115,.18,.082);ball(s,r.c(0x8fa56e),-.012,at[2]+.128,.194,.07,.06,.066);tube(s,r.c(0x8a6a3c),Array.from({length:9},(_,i)=>[-.03+Math.cos(i*pi/8-pi/2)*.095,at[2]+.115+Math.sin(i*pi/8-pi/2)*.095,.18]),.004)
  pile(.36,at[2],.27,[0x59708a,0xcdc6b8,0x384a5c,0x9fb0a6,0xdcd5c6,0x59708a])
  pile(-.35,at[3],.3,[0x9c3a35,0x2f5a7d,0xd3a13e,0x3f6b52],.05)
  box(s,r.c(0x2a2725),-.05,at[3]+.105,.1,.17,.21,.014).rotation.x=-.1;plane(s,r.image(landscape('#d9e2e4',['#8fa3ac','#7a8f99'],['#5b7280','#87989a'])),-.05,at[3]+.105,.1085,.14,.18).rotation.x=-.1
  books(s,r.c,.1,at[3],.15,.2,[0x74493a,0xe2d8c2,0x35506b,0xa9874b,0x5e6b57])
  // Headphones rest on a small box.
  box(s,r.c(0xb79a72),.42,at[3]+.045,.17,.18,.09,.18,.006)
  tube(s,r.c(0x1f1f22),Array.from({length:11},(_,i)=>[.42+Math.cos(i*pi/10)*.07,at[3]+.115+Math.sin(i*pi/10)*.085,.17]),.007);for(const e of [-1,1])cyl(s,r.c(0x2b2b2f),.42+e*.068,at[3]+.12,.17,.033,.026).rotation.z=pi/2
  box(s,r.c(0x2e2c2e),-.05,1.538,.17,.2,.11,.13,.02);cyl(s,r.c(0x3b393b),.14,1.508,.17,.03,.05);plant(s,r.c,-.4,at[4],.17,.24)
  cushion(s,r.c(0x3b4a63),.38,1.52,.18,.24,.1,.25);slab(s,r.c(0x33415a),.38,1.492,.3,.15,.012,.13,.05)
  block(-4.95,-7.23,1.12,.34)
  const wicker=texture(200,260,(c,w,h)=>{c.fillStyle='#c79f5e';c.fillRect(0,0,w,h);for(let y=0;y<h;y+=9)for(let x=(y%2)*8;x<w;x+=16){c.fillStyle='#e2bd7c';c.fillRect(x,y,10,5)}grain(c,w,h,20)})
  // The hamper stands open, heaped with laundry.
  const straw=r.image(wicker),rim=r.c(0xb98f4e)
  for(const e of [-1,1]){
    box(r.g,straw,-5.8,.28,-7.2+e*.15,.38,.56,.016);box(r.g,straw,-5.8+e*.182,.28,-7.2,.016,.56,.3)
    box(r.g,rim,-5.8,.565,-7.2+e*.15,.4,.026,.028,.008);box(r.g,rim,-5.8+e*.182,.565,-7.2,.028,.026,.32,.008)
  }
  for(const [x,y,z,w,h,d,turn,color] of [[0,.5,0,.35,.2,.28,0,0x4a5a72],[-.07,.6,.04,.24,.13,.2,.5,0xe9e5dc],[.09,.59,-.04,.2,.14,.2,-.4,0x9c3f3a],[.03,.66,.03,.2,.1,.15,.9,0x6f8a7a],[-.1,.63,-.06,.16,.1,.14,-.8,0x2c2e35],[.1,.64,.07,.15,.08,.12,.2,0xc8b48a]])
    cushion(r.g,r.c(color),-5.8+x,y,-7.2+z,w,h,d).rotation.set(.15*turn,turn,.2*turn)
  // A shirt sleeve and a towel hang over the edge.
  for(const [x,w,h,color,lean] of [[-5.87,.15,.23,0xe9e5dc,.06],[-5.7,.11,.16,0x9c3f3a,-.09]]){
    const cloth=box(r.g,r.c(color),x,.6-h/2,-7.026,w,h,.018,.007);cloth.rotation.z=lean
    cushion(r.g,r.c(color),x,.592,-7.06,w*1.1,.05,.12)
  }
  block(-5.8,-7.2,.42,.36);contact(r.g,-5.8,-7.18,.7,.6)
  // A black nightstand holds a charging cable and a candle in a white cup.
  box(r.g,r.c(0x1f1c20),-5.85,.33,-5.05,.4,.66,.42);box(r.g,r.c(0x2a262b),-5.85,.67,-5.05,.42,.02,.44)
  for(const y of [.2,.48])box(r.g,r.c(0x29252a),-5.85,y,-5.265,.36,.25,.01)
  tube(r.g,r.c(0xf4f3f0),[[-5.78,.685,-4.95],[-5.89,.685,-5],[-5.95,.69,-5.1],[-5.87,.685,-5.17],[-5.8,.692,-5.1],[-5.87,.688,-5.02],[-5.94,.685,-5.16],[-5.85,.685,-5.22]],.004,50)
  cyl(r.g,r.c(0xf3f1ec),-5.75,.725,-5.16,.036,.09);cyl(r.g,r.c(0x9a3a2c),-5.75,.772,-5.16,.032,.012)
  // A box of tissues stands at the back, with the next one pulled up.
  box(r.g,r.c(0x7fa3a6),-5.97,.722,-4.93,.12,.084,.12,.006);box(r.g,r.c(0xdfe8e4),-5.97,.72,-4.93,.1215,.03,.1215);cyl(r.g,r.c(0xe9efec),-5.97,.7645,-4.93,.032,.002)
  for(const [turn,lean,h] of [[.3,.22,.085],[1.7,-.25,.07],[2.6,.12,.095]]){const sheet=mesh(r.g,new T.ConeGeometry(.034,h,5,1,true),r.soft(0xfbfbf8),-5.97,.762+h/2,-4.93);sheet.rotation.set(pi+lean,turn,lean*.6);sheet.scale.z=.45}
  block(-5.85,-5.05,.42,.44);contact(r.g,-5.85,-5.08,.7,.7)
  // The closet is inside the wall. It runs on to the left of its one doorway,
  // behind the wall, toward the room's door.
  const deep=.58,d=group(r.on('w',-5.6),0,0,-deep),left=-.68,right=.76,from=.02,to=.68,tall=2.04,inner=r.c(0xb5afa5)
  const long=right-left,mid=(left+right)/2,middle=(from+to)/2,wide=to-from
  plane(d,inner,mid,1.3,.004,long,2.6);plane(d,r.c(0x8e8981),mid,tall+.02,deep/2,long,deep).rotation.x=pi/2
  for(const x of [left,right])box(d,inner,x,tall/2,.25,.02,tall+.04,.5)
  plane(d,r.image(boards('dark',...floors.dark)),mid,.002,.27,long,.54,true)
  box(d,r.c(doorTrim),mid,.045,.011,long,.09,.014)
  box(d,r.c(0xaba9a4),mid,tall-.008,deep-.12,long-.06,.024,.036);box(d,r.c(0xaba9a4),middle,.004,deep-.12,wide,.008,.036)
  // The door slides left behind the front wall. Its x is 0 when shut.
  d.add(closetDoor,closetOpening)
  box(closetDoor,r.c(0xf0eee8),middle,tall/2,deep-.12,wide+.04,tall-.04,.028)
  cyl(closetDoor,r.c(0xa39e94),to-.075,1,deep-.105,.027,.004).rotation.x=pi/2
  r.moving.push(closetDoor)
  closetOpening.position.set(middle,tall/2,deep-.1);closetOpening.scale.set(wide,tall,1)
  // The high shelf, and the rail of clothes below it.
  box(d,r.c(0xe4e1d9),mid,1.74,.22,long-.06,.022,.42);cyl(d,r.c(0xb4b1aa),mid,1.63,.22,.013,long-.06).rotation.z=pi/2
  const wardrobe=[[0x2b3442,.8],[0xe7e3da,.72],[0x7d2f34,.7],[0x5b7391,.74],[0x23252a,.92],[0x8c9a7a,.7],[0xcfc3a8,.76],[0x34506e,.72],[0xb9bcc0,.7],[0x4a3b34,.95],[0xd6d9dd,.72],[0x7b8794,.74],[0xa9583c,.7],[0x2f4a3d,.78]]
  for(let i=0;i<16;i++){const [color,drop]=wardrobe[(i+5)%14];garment(d,r.c,-.6+i*.084,1.63,.22,drop,color,(i*7%5-2)*.04,.86)}
  box(d,r.c(0xb79a72),.56,1.83,.22,.27,.16,.28,.005);box(d,r.c(0xa88a62),.56,1.915,.22,.28,.02,.29)
  ;[0x6a7d92,0xe2dccf,0x8a4a43,0x3e4a58].forEach((color,i)=>box(d,r.c(color),.22,1.775+i*.04,.22,.3-i*.012,.038,.26,.014))
  cushion(d,r.c(0xd8d2c6),-.24,1.84,.22,.46,.18,.32)
  // Shoes and boxes are on its floor.
  for(const [x,color] of [[.55,0xe8e6e0],[.31,0x2a2a2d]])for(const e of [-1,1]){cushion(d,r.c(color),x+e*.055,.045,.26,.085,.085,.26);box(d,r.c(color===0x2a2a2d?0xdedbd2:0xbdb8ac),x+e*.055,.012,.26,.08,.022,.255,.008)}
  box(d,r.c(0x9b7b56),-.02,.09,.22,.3,.17,.24,.004);box(d,r.c(0xa98a62),-.44,.16,.22,.4,.31,.32,.005)
  // Only for looking into: the doorway can't be walked through.
  solids.push([-8.2,-7.62,-6.37,-4.83])
  // A light desk on hairpin legs stands between the closet and the window, with a
  // small print above it.
  const t=r.on('w',-6.83)
  box(t,r.c(0xb9a48c),0,.7,.28,.88,.11,.5,.01);box(t,r.c(0xa8937b),0,.7,.532,.6,.075,.006)
  for(const x of [-.39,.39])for(const z of [.08,.48])cyl(t,r.c(0x2a2829),x,.32,z,.009,.65)
  cyl(t,r.c(0x2a2622),.26,.757,.16,.03,.004);box(t,r.c(0xf4f2ea),-.18,.757,.22,.1,.003,.07).rotation.y=.3
  block(-7.35,-6.83,.54,.9);contact(t,0,.28,1.2,.9)
  chair(r,-6.98,-6.83,-pi/2,0xa9713f)
  framed(r,'w',-6.83,1.5,.26,.34,landscape('#ece8dc',['#c9c5b9','#b3b7b5','#dcd6c6'],['#8f938f','#6f7472','#b9b1a0']),0xe9e6dd,.04)
  fan(r,-6.45,-6.2,0x8d8a86,0xc0aa90,{lit:true})
  leaf(r,-7.28,-4.87,pi*.6,{wide:.72,style:'flat'})
  return r
}
function coralRoom(p){
  const r=new Room(p,"Tri Bu Le's Room",[-11.8,-8.33,-7.4,-3.6],{
    wall:0xb3b9bb,ceiling:0xdde2e1,floor:'oak',along:true,accent:{w:0xd98472},lamp:[-10,2.2,-5.4],lampColor:0xf2f3ff,lampPower:.35,sky:[-9.6,1.5,-7],skyPower:1.1,ambientPower:.58,
    holes:{e:[{from:-4.55,to:-3.8,top:2.03}]}})
  const teal=0x2f8f95,sheer=0xf7f7f3
  pane(r,'w',-4.2,1.45,.62,1.25,[[sheer,-.1,.62,1],[teal,.38,.3]],{long:2,blind:true})
  pane(r,'n',-9.5,1.4,.85,1.45,[[sheer,.15,.8,1],[teal,-.55,.5]],{long:2.05,blind:true})
  floorVent(r.g,r.c,-9.1,-7.22,0x6b5138);outlet(r.on('n',-10.7),r.c,0);outlet(r.on('e',-5.9),r.c,0);lightSwitch(r.on('e',-4.74),r.c,0)
  // A sleigh bed in dark wood and iron.
  const b=group(r.g,-11.62,0,-5.75),wood=r.c(0x4b2720),iron=r.c(0x2f2624)
  b.rotation.y=pi/2
  bed(r,b,1.5,2,0xf1f0ec,0xf8f7f3,{pattern:bedding('#efeeea',{wrinkles:60,strength:.028})})
  for(const [z,h] of [[-.02,1.15],[2.08,.86]]){
    for(const s of [-1,1]){box(b,wood,s*.8,h/2,z,.07,h,.1,.02);cyl(b,wood,s*.8,h,z+(z>1?.03:-.03),.055,.075).rotation.z=pi/2}
    cyl(b,wood,0,h-.03,z,.028,1.56).rotation.z=pi/2;box(b,wood,0,.32,z,1.56,.12,.05)
    for(let i=-6;i<=6;i++)cyl(b,iron,i*.115,(h+.3)/2,z,.008,h-.36,.008,6)
    cyl(b,iron,0,h-.16,z,.008,1.54,.008,6).rotation.z=pi/2
    // Iron scrolls curl along the top, out from a knot in the middle.
    ball(b,iron,0,h-.095,z,.035,.035,.014)
    for(const s of [-1,1])for(const x of [.1,.4]){
      const curl=Array.from({length:12},(_,i)=>{const a=i*.62,k=.042*(1-i/14);return [s*(x+.24+Math.cos(a)*k),h-.095+Math.sin(a)*k,z]})
      tube(b,iron,[[s*x,h-.14,z],[s*(x+.09),h-.06,z],[s*(x+.2),h-.07,z],...curl],.006,40,5)
    }
  }
  block(-10.58,-5.75,2.3,1.68)
  for(const z of [-4.68,-6.82]){
    const s=group(r.g,-11.55,0,z)
    box(s,r.c(0x6b3a28),0,.3,0,.4,.58,.42);box(s,r.c(0x7a4430),0,.6,0,.44,.025,.46);ball(s,r.c(0xb39a62),.21,.42,0,.016)
    // A drawer above an open shelf.
    box(s,r.c(0x2e1a13),.196,.22,0,.012,.26,.34);box(s,r.c(0x7a4430),.203,.46,0,.012,.15,.36)
    bronzeLamp(s,r.c,-.05,.61,0,{tall:.34});block(-11.55,z,.44,.46)
  }
  slab(r.g,r.c(0xe9e5da),-11.43,.625,-4.62,.12,.02,.09,.03)
  chair(r,-8.75,-6.95,-.5,0xb0713f)
  // A white chest beside the door, and a laundry basket.
  box(r.g,r.c(0xebe9e2),-9.6,.45,-3.86,.9,.9,.44)
  for(let i=0;i<3;i++){box(r.g,r.c(0xf4f2ec),-9.6,.17+i*.28,-4.085,.82,.25,.014);for(const s of [-1,1])ball(r.g,r.c(0x9a958b),-9.6+s*.22,.17+i*.28,-4.1,.016)}
  block(-9.6,-3.86,.9,.48)
  const weave=texture(420,180,(c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle='#f1f1ec';c.fillRect(0,0,w,20);c.fillRect(0,h-22,w,22);c.fillRect(0,h*.48,w,12);for(let x=0;x<w;x+=20)c.fillRect(x,0,8,h)})
  mesh(r.g,new T.CylinderGeometry(.27,.21,.36,28,1,true),r.image(weave,{alphaTest:.5,side:T.DoubleSide}),-8.68,.19,-5.35)
  for(const [y,k] of [[.375,.272],[.36,.268]])tube(r.g,r.c(0xf4f4f0),Array.from({length:25},(_,i)=>[-8.68+Math.sin(i*pi/12)*k,y,-5.35+Math.cos(i*pi/12)*k]),.011,48)
  cyl(r.g,r.c(0xe5e5df),-8.68,.012,-5.35,.21,.02);block(-8.68,-5.35,.42,.42)
  fan(r,-9.9,-5.4,0xd4d2cb,0xaaa59b,{shades:true})
  leaf(r,-8.37,-3.82,pi,{wide:.72,style:'flat'})
  return r
}
// What stands and hangs in the kitchen. It is fused like the other rooms, but
// uses the scene's own lights because the kitchen shows from the table.
function kitchenThings(p,left){
  const r={g:group(p),colors:new Map(),plain:new T.MeshStandardMaterial({vertexColors:true,roughness:.6}),cloth:new T.MeshStandardMaterial({vertexColors:true,roughness:.8,side:T.DoubleSide})}
  const c=color=>Room.prototype.color.call(r,color),{g}=r,steel=c(0xb7b1a8),dark=c(0x242225)
  const end=group(g,left,0,-1.75)
  end.rotation.y=pi/2
  // By the stove: a crock of utensils and a knife block, then a coffee maker.
  cyl(end,c(0xefeae0),.52,.985,.2,.058,.14,.066);tube(end,c(0xefeae0),[[.585,1.03,.2],[.63,1.02,.2],[.625,.95,.2],[.58,.94,.2]],.009)
  for(const [x,z,lean,color] of [[-.02,0,.16,0x9a6a3c],[.015,.02,-.12,0x2a2628],[0,-.02,.03,0xb98a52],[.025,-.01,-.24,0x8f8d8a]]){
    const o=group(end,.52+x,1.04,.2+z);o.rotation.z=lean
    cyl(o,c(color),0,.09,0,.006,.18);ball(o,c(color),0,.19,0,.024,.034,.009)
  }
  const knives=group(end,.76,.915,.2);knives.rotation.set(-.22,-.3,0)
  box(knives,c(0xa8662f),0,.115,0,.11,.22,.13,.006)
  for(let i=0;i<6;i++)box(knives,dark,-.032+i%3*.032,.255,-.03+Math.floor(i/3)*.05,.016,.075,.022)
  const brew=group(end,-.72,.915,.2)
  box(brew,dark,0,.02,.02,.19,.04,.24,.01);box(brew,dark,0,.16,-.07,.19,.28,.08,.01);box(brew,dark,0,.29,.02,.19,.09,.22,.015)
  cyl(brew,c(0x4c3a30),0,.115,.045,.066,.14,.05);tube(brew,dark,[[.06,.17,.045],[.12,.16,.06],[.115,.08,.06],[.066,.07,.045]],.008)
  // A patterned towel hangs from the oven door.
  const print=texture(220,240,(k,w,h)=>{
    k.fillStyle='#efeae0';k.fillRect(0,0,w,h);k.strokeStyle='#77706a';k.lineWidth=3
    for(let y=30;y<h;y+=46)for(let x=30;x<w;x+=54){k.beginPath();k.arc(x+(y%92?0:26),y,15,0,2*pi);k.moveTo(x-13,y);k.lineTo(x+13,y+8);k.stroke()}
    grain(k,w,h,10)
  })
  const cloth=new T.MeshStandardMaterial({map:print,roughness:.9,side:T.DoubleSide})
  const towel=box(end,cloth,.02,.58,.682,.34,.25,.012,.005);towel.rotation.z=.03
  // An opener on the pantry's side, switches, outlets and a clock.
  box(g,dark,left+.45,1.36,-2.698,.045,.15,.014,.005);cyl(g,steel,left+.45,1.4,-2.69,.014,.01).rotation.x=pi/2
  const back=group(g,0,0,-3.5)
  lightSwitch(back,c,-2.42);outlet(back,c,.1,.4);outlet(back,c,-.55,.4)
  const clock=group(g,.12,2.34,-.112);clock.rotation.y=pi
  cyl(clock,c(0x4a443f),0,0,.012,.13,.026).rotation.x=pi/2;cyl(clock,c(0xf1ece0),0,0,.022,.113,.012).rotation.x=pi/2
  for(let i=0;i<12;i++)box(clock,dark,Math.sin(i*pi/6)*.095,Math.cos(i*pi/6)*.095,.029,i%3?.005:.009,i%3?.005:.018,.002)
  box(clock,dark,-.018,.022,.03,.007,.06,.002).rotation.z=.7;box(clock,dark,.03,.018,.031,.005,.085,.002).rotation.z=-1.1
  // Along the window counter: a toaster oven, dish soap, a sponge and jars.
  const sink=group(g,-3.1,0,-.11);sink.rotation.y=pi
  box(sink,steel,-1.17,1.045,.25,.4,.21,.27,.012);box(sink,dark,-1.2,1.045,.387,.28,.15,.006);cyl(sink,steel,-1.2,1.11,.402,.006,.26).rotation.z=pi/2
  for(const y of [1,1.045,1.09])cyl(sink,dark,-1.01,y,.388,.013,.014).rotation.x=pi/2
  for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]])cyl(sink,dark,-1.17+x*.16,.928,.25+z*.1,.012,.026)
  bottle(sink,c,.37,.915,.1,0x6fae6a,.2,.028);box(sink,c(0xe0c24a),.25,.927,.1,.09,.024,.055,.006)
  for(const [y,row] of [[1.49,[0x6f8f8d,0xc98a3d]],[1.76,[0xb4432f,0x4f5f3e]],[2.03,[0xd9cfb8,0x3d5a75]]])row.forEach((color,i)=>{
    cyl(sink,c(color),-.7+i*.08,y+.05,.13,.024,.1,.021);cyl(sink,c(0x3a2f28),-.7+i*.08,y+.107,.13,.02,.014)})
  // The refrigerator's dispenser faces the kitchen, with a badge above it.
  const fridge=group(g,-1.17,0,-.53)
  box(fridge,c(0x3a393b),.235,1.12,-.405,.2,.34,.012,.004);box(fridge,c(0x161618),.235,1.07,-.412,.155,.2,.004);box(fridge,c(0x6d7a80),.235,1.235,-.412,.15,.05,.004)
  box(fridge,c(0x8a8782),.3,1.66,-.405,.05,.018,.004)
  Room.prototype.fuse.call(r)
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
  const tiles=texture(1400,360,(c,w,h)=>{
    c.fillStyle='#cfc6b8';c.fillRect(0,0,w,h)
    for(let y=0;y<h;y+=15)for(let x=-Math.random()*70;x<w;){
      const long=36+Math.random()*90
      c.fillStyle=['#5d4a40','#a3927e','#3b3532','#d8cdbb','#87908f','#6f6a68','#b9b3a9'][Math.floor(Math.random()*7)];c.fillRect(x,y,long-2,13);x+=long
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
  kitchenThings(p,left)
  solids.push([left,left+.68,-2.7,-.11],[left,-1.6,-.76,-.11],[left,left+.64,-3.5,-2.68],[-1.65,-.69,-1,-.11],
    // The entry wall, with the doorway to the poker room: that one is only for sitting down.
    [left-.2,1.3,-.14,.05],[left-.2,left,-3.6,0],[1.15,1.25,-.75,0],[1.15,1.25,-3.6,-1.55],
    // The back wall, its counter, the white cabinet and the stools.
    [left,-2.2,-3.63,-3.5],[-1.35,1.25,-3.63,-3.5],[-.77,1.02,-3.86,-3.12],[-1.37,-.75,-3.5,-2.62],[-.52,-.12,-3.28,-2.9],[.3,.7,-3.28,-2.9])
  rooms.push({name:'Kitchen',bounds:[left,1.2,-3.56,0]})
}
export function buildHouse(p){
  const all=[frontHall,livingRoom,office,corridor,bathroom,blueRoom,redRoom,coralRoom].map(build=>build(p))
  joinLight(all[0],all[3],[-2.4,-2.4,-4.7,-3.63])
  for(const r of all)r.fuse()
  // Keeps the poker room's key light, which comes from above, out of the kitchen.
  const lid=mesh(p,new T.BoxGeometry(),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}),-1,2.68,-4.8)
  lid.scale.set(6,.04,2.6);lid.castShadow=true
  return Object.fromEntries(all.map(r=>[r.name,r.g]))
}
