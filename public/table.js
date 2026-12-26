import * as T from 'three'
import {pi,group,texture,grain,material,mesh,box,cyl,ball,ring,plane,basic,shadow,timber} from './model.js'

import {tableArea,benchTop} from './room.js'

import {chips,counts,ANTE} from './stakes.js'

const top=.765, leather=material(0x26212a,{roughness:.54})
const silver=material(0xb4aba0,{metalness:.36,roughness:.32})

import {seats,cupPlaces,straight,line,lineWidth,chipRadius,chipGap,betPlace,potPlace,roomy,cardDepth,stackOffset,buttonPlaces,buttonRadius} from './layout.js'
import {collateral} from './actors.js'
import {drinkIndex} from './social.js'
import {drinkModel,drinkHeights} from './drinks.js'
export const angle=([x,z])=>Math.atan2(x,z)
const center=group(tableArea,0,top,0)
const spots=[]
// The board and its guides, which table view turns and enlarges as one.
const spread=group(center,0,0,0)
// Groups whose contents come and go with the game.
export const gameParts=[center]
const faces=new Map()
const back=texture(256,360,(c,w,h)=>{
  c.fillStyle='#fff4dc';c.fillRect(0,0,w,h)
  c.fillStyle='#8f2e26';c.fillRect(10,10,w-20,h-20)
  c.strokeStyle='#eaaa79';c.lineWidth=2
  for(let n=-360;n<=640;n+=17){
    c.beginPath();c.moveTo(n,0);c.lineTo(n+h,h);c.moveTo(n,h);c.lineTo(n+h,0);c.stroke()
  }
  c.fillStyle='#801f24';c.beginPath();c.arc(128,180,52,0,pi*2);c.fill();c.stroke()
  c.font='74px Georgia';c.textAlign='center';c.fillStyle='#f8ddb1';c.fillText('♠',128,203)
})
function face(code){
  if(faces.has(code)) return faces.get(code)
  const map=code?texture(256,360,(c,w,h)=>{
    c.fillStyle='#fffbef';c.fillRect(0,0,w,h)
    c.fillStyle='hd'.includes(code[1])?'#c22635':'#14182b'
    const suit='♠♥♣♦'['shcd'.indexOf(code[1])]
    c.textAlign='center'
    // Large indices remain legible at the far end and from either long rail.
    for(let i=0;i<2;i++){
      c.font='bold 114px Arial'
      c.fillText(code[0]==='T'?'10':code[0],73,102,117)
      c.font='96px Georgia';c.fillText(suit,190,95)
      c.translate(w,h);c.rotate(pi)
    }
    c.font='144px Georgia';c.fillText(suit,128,228)
  }):back
  const m=basic(0xffffff,{map})
  faces.set(code,m)
  return m
}
// The cards that won the hand get a gold edge, and the others dim.
const winner=basic(0xffc64d)
let lit=new Set()
function light(cards){
  lit=new Set(cards)
  for(const [code,m] of faces)if(code)m.color.set(lit.size && !lit.has(code)?0x8c8794:0xffffff)
}
function card(parent,x,z,width,rotation=0,up=.005){
  const g=group(parent,x,up,z)
  g.rotation.y=rotation
  const h=width*1.43
  box(g,0xfff6e3,0,0,0,width,.003,h,.0014)
  const f=plane(g,face(null),0,.0016,0,width-.001,h-.001,true)
  const edge=plane(g,winner,0,-.0008,0,width+.013,h+.013,true)
  shadow(g,.002,-.002,0,width*1.65,h*1.5)
  return code=>{
    g.visible=code!==undefined
    f.material=face(code??null)
    edge.visible=lit.has(code)
  }
}

const boardX=[-.292,-.16,-.028,.154,.286]
function capsule(radius){
  const s=new T.Shape()
  s.absarc(straight,0,radius,-pi/2,pi/2,false)
  s.absarc(-straight,0,radius,pi/2,pi*1.5,false)
  s.closePath()
  return s
}
function oval(m,r,y,depth,bevel){
  const geo=new T.ExtrudeGeometry(capsule(r),{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:6,curveSegments:64})
  const o=mesh(tableArea,geo,m,0,y,0)
  o.rotation.x=-pi/2
}

const cream='#fff2d6',gold='#ffc359'
function queen(c){
  c.strokeStyle=cream;c.lineWidth=2.5
  c.beginPath();c.roundRect(-153,-67,306,134,16);c.stroke()
  c.fillStyle=gold;c.font='bold 38px Georgia';c.fillText('Q',-118,-33)
  c.font='45px Georgia';c.fillText('♠',-118,10);c.fillText('♠',111,0)
  c.lineWidth=1.6
  function shape(path,color){
    const p=new Path2D(path)
    c.fillStyle=color;c.fill(p);c.stroke(p)
  }
  shape('M-37 -47 H22 L13 -26 L16 -17 L6 -5 L10 2 L4 14 L8 31 L38 53 H-47 Q-7 24 -37 -47Z','#232137')
  shape('M-39 -45 H-9 Q-22 -12 2 5 Q24 22 8 53 H-12 Q-2 29 -21 10 Q-43 -12 -39 -45Z',gold)
  shape('M-13 -45 H-5 Q-15 -16 8 4 Q28 22 15 53 H7 Q20 24 0 6 Q-22 -17 -13 -45Z',cream)
  shape('M-53 -55 H35 L23 -35 H-42Z M-46 52 L-29 35 H24 L43 52Z','#c44f34')
  c.stroke(new Path2D('M-44 -52 l11 14 12 -14 12 14 12 -14 12 14 11 -14'))
  c.fillStyle=gold;c.font='34px Georgia';c.fillText('✺',-63,16)
}

const feltRadius=.481
// Table view moves the print at either end outward, to make room for larger cards.
function feltPrint(out=0){
  return texture(3072,1440,(c,w,h)=>{
    const g=c.createRadialGradient(w/2,h/2,100,w/2,h/2,1560)
    g.addColorStop(0,'#403b67');g.addColorStop(.71,'#302e52');g.addColorStop(1,'#22203e')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    c.translate(w/2,h/2)
    // Draw the print in millimetres, using the same coordinates as the cards.
    c.scale(w/(2000*(straight+feltRadius)),h/(2000*feltRadius))
    c.textAlign='center';c.textBaseline='middle'
    c.strokeStyle=cream;c.lineWidth=lineWidth*1000
    const r=line.radius*1000,half=line.straight*1000+r
    c.beginPath();c.roundRect(-half,-r,half*2,r*2,r);c.stroke()
    c.fillStyle=cream;c.font='bold 45px Georgia'
    for(let j=0;j<2;j++){
      for(let i=-10;i<=10;i++)c.fillText('♠',i*56,-264)
      for(let i=-7;i<=7;i++){
        c.save();c.translate(597,0);c.rotate(i*pi/15+pi/2)
        c.fillText('♠',0,-264);c.restore()
      }
      c.rotate(pi)
    }
    for(const side of [-1,1]){
      c.save()
      c.setLineDash([4,5]);c.lineWidth=1.7
      c.beginPath();c.moveTo(side*(376+out),-211);c.lineTo(side*(376+out),211);c.stroke()
      c.setLineDash([])
      c.translate(side*((side>0?530:475)+out),0)
      c.rotate(-side*pi/2)
      queen(c)
      if(side>0){
        c.fillStyle=gold;c.font='900 55px Arial';c.fillText('POKER',0,-108)
      }
      c.restore()
    }
    c.fillStyle='#09051c66';c.fillRect(60,-500,4,1000)
    c.fillStyle='#ffffff1c';c.fillRect(64,-500,2,1000)
    grain(c,w,h,23)
  })
}
let feltTop
const feltMaps=[]
export const roomyFelt=()=>feltMaps[1]??=feltPrint(roomy.out*1000)
function felt(){
  const radius=feltRadius
  const map=feltMaps[0]=feltPrint()
  const geom=new T.ShapeGeometry(capsule(radius),80)
  const {position,uv}=geom.attributes
  for(let i=0;i<uv.count;i++) uv.setXY(i,.5+position.getX(i)/(2*(straight+radius)),.5+position.getY(i)/(2*radius))
  const fabric=mesh(tableArea,geom,material(0xffffff,{map}),0,top,0)
  fabric.rotation.x=-pi/2
  feltTop=fabric.material
}

// Align the board guides with the felt in both game modes.
function guides(bomb){
  const map=texture(1520,800,(c,w,h)=>{
    c.translate(w/2,h/2)
    c.scale(2,2)
    c.lineWidth=2.4;c.strokeStyle=cream
    c.textAlign='center';c.fillStyle=gold;c.font='bold 32px Arial'
    const half=bomb?55:59, height=bomb?154:168
    for(const z of bomb?[-79,79]:[0]){
      for(const x of boardX)c.strokeRect(x*1000-half,z-height/2,half*2,height)
      if(bomb){
        c.fillText(z<0?'A':'B',-360,z+11)
        c.save();c.rotate(pi);c.fillText(z<0?'A':'B',-358,11-z);c.restore()
      }
    }
  })
  return plane(spread,basic(0xffffff,{map,transparent:true,depthWrite:false}),0,.0006,0,.76,.4,true)
}
const guidesSingle=guides(false),guidesDouble=guides(true)

function chipMaterial(color,value){
  const cap=texture(128,128,c=>{
    c.fillStyle=color;c.fillRect(0,0,128,128)
    c.fillStyle=color===chips[0].color?'#614438':'#fff2cf';c.translate(64,64)
    for(let i=0;i<8;i++){c.fillRect(-7,-64,14,14);c.rotate(pi/4)}
    c.strokeStyle='#ffecc2';c.lineWidth=3;c.beginPath();c.arc(0,0,43,0,2*pi);c.stroke()
    c.textAlign='center';c.font='bold 37px Arial';c.fillText(value,0,13,77)
  })
  const edge=texture(256,24,c=>{
    c.fillStyle=color;c.fillRect(0,0,256,24);c.fillStyle='#fff0d6'
    for(let i=0;i<8;i++)c.fillRect(i*32+11,0,10,24)
    c.fillStyle='#0007';c.fillRect(0,21,256,3)
  })
  return [material(0xffffff,{map:edge}),material(0xffffff,{map:cap}),material(color)]
}
const chipSets=chips.map(({color,label})=>chipMaterial(color,label))
const chipShape=new T.CylinderGeometry(chipRadius,chipRadius,.0053,32)
function chipRack(parent,x,z,casts=true){
  // Cap the visible pile height. The balance always includes every cent.
  const stacks=chipSets.map((materials,j)=>{
    const stack=new T.InstancedMesh(chipShape,materials,20)
    const mat=new T.Matrix4()
    for(let i=0;i<20;i++){
      mat.makeRotationY(i*2.12)
      mat.setPosition(Math.sin(i)*.0009,i*.0053+.0028,0)
      stack.setMatrixAt(i,mat)
    }
    stack.castShadow=casts
    stack.receiveShadow=true
    parent.add(stack)
    const shade=shadow(parent,0,.0006,0,.09,.088)
    return count=>{
      stack.count=Math.min(20,count)
      stack.visible=shade.visible=!!count
      stack.position.set(x+j*chipGap,0,z)
      shade.position.set(stack.position.x,.0006,z)
    }
  })
  return amounts=>stacks.forEach((update,j)=>update(amounts[j]))
}

function buttonFace(zyn){
  const map=texture(512,512,c=>{
    c.translate(256,256)
    const disk=(r,color)=>{
      c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,pi*2);c.fill()
    }
    c.textAlign='center'
    if(zyn){
      disk(256,'#0c7542');disk(242,'#40bc64');disk(221,'#15844d')
      disk(212,'#f8faf2')
      c.fillStyle='#128043';c.font='900 173px Arial';c.fillText('ZYN',0,76,360)
      for(let i=-2;i<=2;i++)diskDot(i)
      function diskDot(i){
        c.beginPath();c.arc(i*35,-104,10,0,pi*2);c.fill()
      }
    }else{
      disk(256,'#ffd3bd');disk(240,'#241c1c')
      for(let i=0;i<28;i++){
        c.rotate(pi/14)
        c.fillStyle=i%2?'#f9f4ea':'#992c31'
        c.strokeStyle='#e9a78f';c.lineWidth=2.5
        const wedge=new Path2D('M-21 -230 H21 L14 -181 H-14 Z')
        c.fill(wedge);c.stroke(wedge)
      }
      disk(178,'#e4af99');disk(169,'#fff8f1')
      c.fillStyle='#211a1c';c.font='900 110px Arial';c.fillText('DEALER',0,36,296)
      c.font='bold 25px Arial';c.fillStyle='#bb8067';c.fillText('SLOWPLAY',0,104)
    }
  })
  return basic(0xffffff,{map})
}
const markerFaces=[buttonFace(false),buttonFace(true)]
function marker(place,zyn){
  const m=group(place,zyn?-.232:-.142,0,-.043)
  const height=zyn ? .029 : .014
  cyl(m,zyn?0x159450:0xe3ad95,0,height/2,0,buttonRadius,height)
  ring(m,zyn?0x4cd677:0xffceaf,0,height-.003,0,.042,.0015)
  const f=mesh(m,new T.CircleGeometry(.043,64),markerFaces[+zyn],0,height+.0003,0)
  f.rotation.x=-pi/2
  shadow(m,0,.001,0,.122,.122)
  return m
}
function chair(p,i){
  const dark=0x352b2b
  box(p,dark,0,.457,.235,.53,.103,.48,.048)
  if(i!==4){
    box(p,dark,0,.718,.437,.535,.53,.108,.052).rotation.x=.17
    box(p,0x493b3a,0,.73,.39,.47,.45,.09,.04).rotation.x=.17
    box(p,0x634a3a,0,.923,.348,.405,.007,.008,.003)
  }
  cyl(p,0x17151b,0,.225,.235,.044,.45)
  cyl(p,0x211e22,0,.04,.235,.236,.055,.21)
  shadow(p,0,.006,.23,.89,.89)
}

// The open chip case on the bench. Its lid leans toward the side wall.
function pokerCase(){
  const set=group(benchTop,.03,.001,.12)
  set.rotation.y=.07
  const w=.29,d=.46,foam=0x1d1b20,slot=basic(0x08070a)
  box(set,silver,0,.03,0,w,.06,d,.008)
  box(set,foam,0,.0605,0,w-.022,.004,d-.022)
  const lid=group(set,-w/2,.062,0)
  lid.rotation.z=.24
  box(lid,silver,-.014,w/2,0,.028,w,d,.008)
  box(lid,foam,.0005,w/2,0,.003,w-.024,d-.024)
  for(const z of [-.13,.13]){
    box(set,silver,w/2+.002,.05,z,.007,.034,.034,.002)
    cyl(set,silver,-w/2,.061,z,.006,.05).rotation.x=pi/2
  }
  const handle=ring(set,leather,w/2+.004,.03,0,.034,.006)
  handle.scale.set(.55,1.3,1)
  // Chips stand on edge, half sunk in the foam, in rows across the case. Some
  // slots are part empty.
  const turn=new T.Matrix4().makeRotationZ(pi/2),spin=new T.Matrix4(),length=46,start=-length*.0053/2
  const rows=[[0,46],[1,46],[1,31],[2,46],[2,19],[0,0],[3,14]]
  rows.forEach(([kind,count],i)=>{
    const z=-.193+i*.05
    box(set,slot,0,.0628,z,length*.0053+.006,.0006,.044)
    if(!count)return
    const row=new T.InstancedMesh(chipShape,chipSets[kind],count)
    for(let n=0;n<count;n++){
      const mat=spin.makeRotationY(n*2.12).premultiply(turn)
      mat.setPosition(start+(n+.5)*.0053,.063,z)
      row.setMatrixAt(n,mat)
    }
    row.castShadow=row.receiveShadow=true
    set.add(row)
  })
  for(const x of [-.055,.055]){
    box(set,0xfff6e3,x,.068,.172,.083,.016,.058,.002)
    plane(set,face(null),x,.0764,.172,.056,.081,true).rotation.z=pi/2
  }
  shadow(set,0,.001,0,.48,.66)
}

// Private cards sit on the rail in world space, visible only to their owner.
const pocket=group(tableArea),fan=group(pocket,0,.865,0),own=[]
gameParts.push(pocket)
fan.rotation.x=.48
for(let n=2;n<=4;n+=2){
  const groupCards=group(fan)
  own.push({groupCards,show:Array.from({length:n},(_,j)=>{
    const offset=j-(n-1)/2
    return card(groupCards,offset*.112,.007*Math.abs(offset),.126,-offset*.07,j*.003)
  })})
}
export function pocketAt(seat){
  const a=angle(seats[seat])
  const d=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a))
  const r=d>.001 && .521*s/d<=straight?.521/d:
    straight*s+Math.sqrt(Math.max(0,.521**2-(straight*d)**2))
  return new T.Vector3(Math.sin(a)*r,0,Math.cos(a)*r)
}
// Table view darkens everything past the edge of the table, but not the player's
// own cards, which are drawn after it.
const around=new T.Shape([[-9,-9],[9,-9],[9,9],[-9,9]].map(([x,y])=>new T.Vector2(x,y)))
around.holes.push(capsule(.579))
const dim=new T.Mesh(new T.ShapeGeometry(around,48),new T.MeshBasicMaterial({color:0x565064,toneMapped:false,
  blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,depthTest:false,depthWrite:false}))
dim.rotation.x=-pi/2
dim.position.y=.79
dim.renderOrder=1
dim.visible=false
tableArea.add(dim)
gameParts.push(dim)
pocket.traverse(o=>{o.renderOrder=2})
// Whose turn it is, as a glow on the felt around their cards.
const glow=basic(0xffffff,{transparent:true,depthWrite:false,map:texture(256,160,(c,w,h)=>{
  c.shadowColor='#ffc359';c.shadowBlur=26
  c.fillStyle='#ffc35970';c.strokeStyle='#ffd58c';c.lineWidth=5
  c.beginPath();c.roundRect(30,30,w-60,h-60,30);c.fill();c.stroke()
})})
let focused=false,seated=0,plo=false
// Table view always reads left to right from the player's side of the table.
export const facing=seat=>seats[seat][1]<0?-1:1
export function focusOnCards(on){
  if(on===focused)return false
  focused=on
  arrange()
  return true
}
function arrange(){
  const side=facing(seated),large=focused && !plo
  feltTop.map=large?roomyFelt():feltMaps[0]
  spread.rotation.y=focused && side<0?pi:0
  spread.scale.setScalar(large?roomy.scale:1)
  const [x,z]=large?roomy.pot:potPlace
  pot.position.set(x,0,z*side)
  dim.visible=focused
  if(focused){
    pocket.position.set(0,.02,side*.64)
    pocket.rotation.y=side<0?pi:0
  }else{
    pocket.position.copy(pocketAt(seated))
    pocket.rotation.y=angle(seats[seated])
  }
  fan.scale.setScalar(focused?1.37:1)
  spots.forEach(({glow},i)=>{glow.visible=focused && i===before?.turn})
}
// Where the pot's label goes, beside its chips.
export function potLabel(){
  const {x,z}=pot.position
  if(focused)return [x,z+.075*facing(seated)]
  // Just behind them, as the player sees it.
  const a=angle(seats[seated])
  return [x-Math.sin(a)*.12,z-Math.cos(a)*.12]
}
const board=[],double=[],pot=group(center)
const updatePot=chipRack(pot,-1.5*chipGap,0)
// Chips each player has bet in this round, in front of them. They slide to the
// pot when the round ends, and the pot slides to whoever wins it.
const bets=[]
function betSpot(i){
  const {at,turn}=betPlace(i),g=group(center,at[0],0,at[1])
  g.rotation.y=turn
  bets[i]={g,home:g.position.clone(),show:chipRack(g,-1.5*chipGap,0,false)}
}
const still=matchMedia('(prefers-reduced-motion: reduce)')
let slides=[],before
function slide(i,from,to,amount,ms){
  const {g,show}=bets[i]
  show(counts(amount))
  g.position.copy(from)
  slides.push({i,from,to,ms,start:performance.now()})
}
// Returns whether anything is still moving.
export function slideChips(now){
  slides=slides.filter(({i,from,to,ms,start})=>{
    const t=Math.max(0,Math.min(1,(now-start)/ms)),{g,show,home}=bets[i]
    g.position.lerpVectors(from,to,t*t*(3-2*t))
    if(t<1)return true
    show([0,0,0,0])
    g.position.copy(home)
  })
  return slides.length>0
}
function syncBets(g){
  const last=before?.number===g.number && before.room===g.room?before:undefined
  before={number:g.number,room:g.room,turn:g.turn,bets:g.players.map(p=>p?.bet||0),won:g.players.some(p=>p?.won)}
  const paid=before.won && last && !last.won
  // An update that changes nothing here must not cut a slide short.
  if(last && last.won===before.won && last.bets.join()===before.bets.join())return
  slides=[]
  bets.forEach(({g:chips,home,show},i)=>{
    const p=g.players[i]
    chips.position.copy(home)
    show(counts(p?.bet||0))
    if(still.matches || document.hidden)return
    if(paid && p?.won)slide(i,pot.position,home.clone().multiplyScalar(1.25),p.won,750)
    else if(last?.bets[i] && !p?.bet && !before.won)slide(i,home,pot.position,last.bets[i],420)
  })
}
export function buildTable(){
  oval(timber('#512f20'),.558,.66,.053,.012)
  oval(0x110f19,.49,.72,.033,.009)
  const rail=capsule(.558)
  rail.holes.push(capsule(.48))
  const railMesh=mesh(tableArea,new T.ExtrudeGeometry(rail,{depth:.039,bevelSize:.02,bevelThickness:.021,bevelSegments:6,curveSegments:64}),leather,0,.752,0)
  railMesh.rotation.x=-pi/2
  for(const side of [-1,1]){
    box(tableArea,0x121119,.062,.8125,side*.519,.006,.001,.093)
    box(tableArea,0x21191b,side*.57,.33,0,.086,.67,.59)
  }
  felt()
  pokerCase()
  for(const x of boardX)board.push(card(spread,x,0,.112))
  for(const z of [-.079,.079]){
    double.push(boardX.map(x=>card(spread,x,z,.105)))
  }
  shadow(tableArea,0,.009,0,3.6,2.3)
  for(const [x,z] of cupPlaces)cupHolder(x,z)
  seats.forEach(([x,z],i)=>{
    const pos=group(tableArea,x,0,z)
    const dx=x-Math.max(-straight,Math.min(straight,x))
    pos.rotation.y=angle([dx,z])
    if(i>=3 && i<=6) chair(pos,i)
    betSpot(i)
    const place=group(pos,0,top,cardDepth-Math.hypot(dx,z))
    gameParts.push(place)
    const cards=[card(place,-.043,0,.079,.13),card(place,.033,0,.079,-.12,.009)]
    const four=Array.from({length:4},(_,j)=>card(place,(j-1.5)*.038,0,.07,.13-j*.086,.004+j*.003))
    const stack=chipRack(place,...stackOffset(i))
    const mine=plane(place,glow,0,.0008,0,.29,.19,true)
    mine.visible=false
    spots.push({glow:mine,cards,four,stack,pledge:collateral(place),dealer:marker(place,false),zyn:marker(place,true)})
  })
}

const holders=[]
function cupHolder(x,z){
  const cup=group(tableArea,x,.813,z)
  ring(cup,silver,0,0,0,.045,.006)
  cyl(cup,0x423e3c,0,-.001,0,.044,.002)
  ring(cup,0x777273,0,.001,0,.035,.002)
  const slot=group(tableArea,x,.815,z)
  const [sx,sz]=seats[holders.length]
  // Face the label toward the person looking in from this seat.
  const scale=(1.1+.45*Math.sin(angle([sx,sz]))**4)/Math.hypot(sx,sz)
  slot.rotation.y=angle([scale*sx-x,scale*sz-z])
  gameParts.push(slot)
  holders.push(slot)
}

export function syncDrink(i,player){
  const slot=holders[i]
  const id=player?.online?player.look?.[drinkIndex]||0:0
  if(slot.userData.drink===id)return
  slot.userData.drink=id
  slot.clear()
  if(id)slot.add(drinkModel(id))
}

export function hitsDrink(ray,i){
  const holder=holders[i]
  const bottom=holder.getWorldPosition(new T.Vector3())
  const top=bottom.clone()
  top.y+=drinkHeights[holder.userData.drink]
  return ray.distanceSqToSegment(bottom,top)<.055**2
}

export function syncTable(g){
  let toss
  light((g.winning || []).flat())
  const me=g.players[g.you]
  for(const {groupCards,show} of own){
    groupCards.visible=!me.folded && me.cards.length===show.length
    show.forEach((set,j)=>set(groupCards.visible?me.cards[j]:undefined))
  }
  const bomb=!!g.trigger
  guidesSingle.visible=!bomb
  guidesDouble.visible=bomb
  board.forEach((set,i)=>set(bomb?undefined:g.board[i]))
  double.forEach((row,b)=>row.forEach((set,i)=>set(bomb?(b?g.second:g.board)[i]:undefined)))
  seated=g.you
  plo=bomb
  const dealt=g.players.filter(p=>p?.cards.length).length
  const middle=g.pot-g.players.reduce((sum,p)=>sum+(p?.bet||0),0)
  updatePot(bomb && middle===dealt*ANTE?[0,dealt*2,0,0]:counts(middle))
  syncBets(g)
  arrange()
  spots.forEach(({cards,four,stack,pledge,dealer,zyn},i)=>{
    const p=g.players[i]
    syncDrink(i,p)
    const animation=pledge(p?.pledges,g.number,i)
    if(animation)toss=animation
    stack(counts(p?.stack||0))
    dealer.visible=i===g.dealer
    zyn.visible=i===g.zyn
    const [near,far]=buttonPlaces(i)
    dealer.position.set(near[0],0,near[1])
    zyn.position.set(...dealer.visible?[far[0],0,far[1]]:[near[0],0,near[1]])
    const hand=p && !p.folded && i!==g.you?p.cards:[]
    for(const set of [cards,four])set.forEach((show,j)=>show(hand.length===set.length?hand[j]:undefined))
  })
  return toss
}
