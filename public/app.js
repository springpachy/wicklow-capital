import {pokerUI,look as outfit,setProfile} from './poker.js'
import {careerPanel} from './career.js'
import {sessionBook} from './book.js'
import {chips,BUY_IN,money,validAmount,defaults,blinds,gameLabel,validRules} from './stakes.js'
import * as T from 'three'
import {scene} from './model.js'
import {walker,stick,press as pressKey,halt,start as startWalk,step,roomAt} from './walk.js'
import {closetDoor,closetOpening,closetOpen} from './house.js'
import {buildRoom,kitchenDoorway,doorwayLight,outdoors,places,den,divider,lights,tableArea,laundryHinge,laundryOpening,doorOpen,flames,burn,slider} from './room.js'
import {buildTable,syncTable,syncDrink,hitsDrink,slideChips,angle,gameParts,facing,focusOnCards,potLabel,roomyFelt} from './table.js'
import {DEN,roomsInView,inPart,join} from './sight.js'
import {reactions} from './social.js'
import {seats,opponents} from './layout.js'
import {roomEffects} from './effects.js'
import {cookware} from './kitchen.js'

const $=id=>document.getElementById(id)
const canvas=$('view')
const camera=new T.PerspectiveCamera(54,1,.02,26)
// Most lamps don't reach most of what's drawn. Skip the shading for those that
// don't, which would only add nothing. Three writes this loop out once per lamp.
const lamp='getPointLightInfo( pointLight, geometryPosition, directLight );', shade='RE_Direct( directLight,'
const loop=T.ShaderChunk.lights_fragment_begin, from=loop.indexOf(shade,loop.indexOf(lamp))
if(loop.includes(lamp) && from>0)T.ShaderChunk.lights_fragment_begin=loop.slice(0,from)+'if( directLight.visible ) '+loop.slice(from)
const renderer=new T.WebGLRenderer({canvas,antialias:true})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.shadowMap.autoUpdate=false
buildRoom()
buildTable()
// Lamps stay on when their room isn't drawn, since their light reaches the next one.
scene.updateMatrixWorld(true)
for(const room of [den,...Object.values(places)]){
  const lamps=[]
  room.traverse(o=>{if(o.isLight)lamps.push(o)})
  for(const o of lamps)lights.attach(o)
}
// Join everything that stays still, wall by wall, so views to one side stay cheap.
{
  const door=kitchenDoorway.parent,keep=[outdoors,laundryHinge,flames,slider,...gameParts]
  join(laundryHinge);join(door);join(outdoors);join(divider,[door]);join(places.Kitchen)
  const groups=den.children.filter(o=>o.isGroup)
  for(const o of groups)join(o,keep)
  join(den,groups)
}
// What the camera can see now, by room. See sight.js.
let seen=new Map()
const farRooms=['Bathroom',"Maxwell's Man Cave"]
function drawOnlySeen(){
  const from=effects.cameraRoom ?? (roaming?place3d:DEN)
  seen=roomsInView(camera,from)
  // The painted trees stand where the far rooms are, so only one of them shows.
  const far=farRooms.some(name=>seen.has(name)),atHome=from===DEN || from==='Kitchen' || from===undefined
  outdoors.visible=seen.has(DEN) && (atHome || !far)
  if(outdoors.visible)for(const name of farRooms)seen.delete(name)
  for(const name in places)places[name].visible=seen.has(name)
  // Shadows fall from everything in these two, seen or not, whenever they change.
  den.visible=seen.has(DEN) || renderer.shadowMap.needsUpdate
  if(renderer.shadowMap.needsUpdate)places.Kitchen.visible=true
}
const inSight=()=>[den,divider,...Object.values(places)].filter(o=>o.visible)
// Everything out of view gets ready on the graphics card in idle moments after the
// first picture, one piece at a time, so turning around or opening up a new room
// doesn't stall.
let warmed=false
function warm(){
  if(warmed)return
  warmed=true
  const groups=[...Object.values(places),divider,den],maps=new Set(),later=window.requestIdleCallback || (run=>setTimeout(run,60))
  for(const g of groups)g.traverse(o=>{for(const m of [o.material].flat())for(const map of [m?.map,m?.bumpMap])if(map)maps.add(map)})
  const jobs=[...[...maps].map(map=>()=>renderer.initTexture(map)),...groups.map(g=>()=>rehearse(g,groups)),
    ()=>renderer.initTexture(roomyFelt())]
  const next=()=>{
    // A shadow waiting to be redrawn needs the usual picture first.
    if(!renderer.shadowMap.needsUpdate)jobs.shift()()
    if(jobs.length)later(next)
  }
  later(next)
}
// The first time something is drawn is slow, whatever was loaded. So draw this
// group, seen or not, then the real picture over it before anyone sees.
function rehearse(group,groups){
  for(const g of groups)g.visible=g===group
  const culled=[]
  group.traverse(o=>{if(o.frustumCulled){o.frustumCulled=false;culled.push(o)}})
  renderer.render(scene,camera)
  for(const o of culled)o.frustumCulled=true
  for(const g of groups)g.visible=true
  drawOnlySeen()
  renderer.render(scene,camera)
}
const effects=roomEffects()
let kitchenAudio

let overview=false, glide, closeView=false, pledge
function tableFocus(on){
  closeView=on
  $('focusTable').setAttribute('aria-pressed',on)
  $('focusTable').title=on?'Return to player view (B)':'Closer table view (B)'
  $('focusTable').ariaLabel=on?'Return to player view':'Closer table view'
  document.body.classList.toggle('closeView',on)
  measureBar()
  setFov()
  draw()
}
const poker=pokerUI({send,draw,freeMouse,takeMouse,getState:()=>state,focus:()=>tableFocus(!closeView)})
let state, yaw=0, pitch=0, zoom=1, drag, press, frame, socket, audio, muted=false
// Roaming is walking around the house, with the seat at the table kept. Touring
// is the same before joining, so there is no seat yet.
let roaming=false, touring=false, seatZoom=1, stepped=0, place3d, awayUntil=0, clockUntil=0
let room=location.hash.slice(1), name=localStorage.getItem('nickname')||''
// Pasting a room link into an existing game tab changes only the fragment.
addEventListener('hashchange',()=>{
  const code=location.hash.slice(1)
  if(code!==room && /^[a-f0-9]{24}$/.test(code))location.reload()
})
const ledger=sessionBook(send)
const career=careerPanel({freeMouse,takeMouse,halt})
const seatKey=code=>'wicklow-seat-'+code
let token=sessionStorage.getItem(seatKey(room)) || Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
let buyIn=BUY_IN
const pretty=money
function markers(g,i,parent){
  if(g.dealer===i)parent.append(el('span','D','marker'))
  if(g.zyn===i)parent.append(el('span','ZYN','marker zyn'))
}
for(const chip of chips){
  const item=el('span')
  item.style.setProperty('--chip',chip.color)
  item.append(el('b'),chip.label,el('small',chip.name))
  $('legend').append(item)
}
const tags=[]
function el(tag,text,cls){
  const e=document.createElement(tag)
  if(text!==undefined) e.textContent=text
  if(cls) e.className=cls
  return e
}
function place(e,x,y,z){
  const v=new T.Vector3(x,y,z).add(tableArea.position).project(camera)
  // Something just past the side keeps its label, held at the edge of the screen.
  e.hidden=Math.abs(v.x)>1.4 || Math.abs(v.y)>.96 || v.z>1
  const pad=e.offsetWidth/2+6
  e.style.left=Math.max(pad,Math.min(innerWidth-pad,(v.x+1)*innerWidth/2))+'px'
  // Stay above the player's own name and stack along the bottom.
  e.style.top=`min(${(1-v.y)*50}%,100% - 108px)`
}
// In table view the players sit outside the picture, so their labels keep to its edge.
function placeClose(e,x,z){
  // The labels of the players on this side go beside the player's own cards.
  if(z*facing(state.you)>.3)x=x?Math.sign(x)*.82:-facing(state.you)*(state.trigger?.53:.4)
  // The far middle seat's label goes on the side without its chips.
  else if(!x)x=facing(state.you)*(e.querySelector('.marker')?.3:.21)
  // A narrow window has no room beside the table, so the end players' go above the board.
  else if(innerWidth<=700 && Math.abs(x)>1)z=-facing(state.you)*.24
  // The corners past the far players' cards and chips are free.
  else if(z*facing(state.you)<-.3)x=Math.sign(x)
  const v=new T.Vector3(x,.8,z).add(tableArea.position).project(camera)
  // The last action hangs below the label, and may be wider.
  const act=e.querySelector('.did')
  const across=Math.max(e.offsetWidth,act?.offsetWidth||0)/2+8,down=e.offsetHeight/2+8
  const hang=act?act.offsetTop+act.offsetHeight-e.offsetHeight:0
  const x2=Math.max(across,Math.min(innerWidth-across,(v.x+1)*innerWidth/2))
  // Stay below the top bar and above the player's own controls.
  const wide=innerWidth>700
  const free=!wide || x2-across>bar[0] && x2+across<bar[1]
  const top=!wide?64:free?0:80,y=(1-v.y)*innerHeight/2
  e.hidden=false
  e.style.left=x2+'px'
  e.style.top=Math.max(top+down,Math.min(innerHeight-$('controls').parentElement.offsetHeight-40-down-hang,y))+'px'
}
// Table view hides the players, so their emotes show beside their names instead.
const emoting=new Map()
function wearEmote(tag,seat){
  tag.querySelector('.emote')?.remove()
  const now=emoting.get(seat)
  if(now)tag.append(el('span',now.icon,'emote'))
}
function showEmote({seat,id}){
  if(!reactions[id])return
  clearTimeout(emoting.get(seat)?.timer)
  const update=()=>{
    const tag=seat===state.you?$('player'):tags.find(([i])=>i===seat)?.[1]
    if(tag)wearEmote(tag,seat)
  }
  emoting.set(seat,{icon:reactions[id][0],timer:setTimeout(()=>{emoting.delete(seat);update()},2400)})
  update()
}
// The gap in the top bar between the title and the buttons.
let bar=[0,0]
function measureBar(){
  bar=[document.querySelector('.brand').getBoundingClientRect().right,document.querySelector('nav').getBoundingClientRect().left]
}
// Where the camera sits around the table, as an angle. Eases between seats after a move.
function seatAngle(){
  const to=angle(seats[state?.you||0])
  if(!glide)return to
  const t=(performance.now()-glide.start)/450
  if(t>=1){
    glide=null
    return to
  }
  const turn=Math.atan2(Math.sin(to-glide.from),Math.cos(to-glide.from))
  return glide.from+turn*t*t*(3-2*t)
}
// Doors move on a stiff spring. Every click turns one around at once, even in
// mid-swing, and it bounces when it hits the frame or its stop. The laundry room
// door swings on its hinge, and the closet door slides.
const doors=[
  {room:DEN,leaf:laundryHinge,opening:laundryOpening,open:doorOpen,give:.09,push:7,of:laundryHinge.rotation,axis:'y',shadows:true,shut:false},
  {room:"Matthew's Gooning Room",leaf:closetDoor,opening:closetOpening,open:closetOpen,give:.01,push:4,of:closetDoor.position,axis:'x',slides:true,shut:true},
]
let lastSlap, overDoorway=false
const pointer=new T.Raycaster()
function onDrink(e){
  if(!state || roaming || overview || closeView || glide || effects.paused || effects.watching)return false
  pointer.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera)
  return hitsDrink(pointer.ray,state.you)
}
// The door under the pointer, if there is one.
function onDoor(e){
  // The door moves out from under the pointer, so more clicks in the same spot
  // count until the pointer or the view moves away.
  if(lastSlap && Math.hypot(e.clientX-lastSlap.x,e.clientY-lastSlap.y)<30 && Math.hypot(yaw-lastSlap.yaw,pitch-lastSlap.pitch)<.06)return lastSlap.door
  lastSlap=null
  pointer.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera)
  return doors.find(({leaf,opening,room})=>{
    if(!seen.has(room))return false
    // Check the door and its doorway first, then that nothing stands in front.
    const hit=pointer.intersectObjects([leaf,opening])[0]
    const own=o=>o===opening || o.parent===leaf
    return hit && !pointer.intersectObjects(inSight()).some(({distance,object})=>distance<hit.distance-.001 && !own(object) && !object.material.transparent)
  })
}
// The kitchen doorway leads out of the poker room, and back to the table.
function onDoorway(e){
  if(roaming && place3d!=='Kitchen')return false
  pointer.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera)
  const hit=pointer.intersectObject(kitchenDoorway)[0]
  return !!hit && !pointer.intersectObjects(inSight()).some(({distance,object})=>distance<hit.distance-.001 && object!==laundryOpening && object.parent!==kitchenDoorway.parent && !object.material.transparent)
}
function pointAtDoorway(on){
  if(on===overDoorway || (on && state?.ledger.closed && !roaming))return
  overDoorway=on
  draw()
}
function slapDoor(door,e){
  door.shut=!door.shut
  lastSlap={door,x:e.clientX,y:e.clientY,yaw,pitch}
  door.swing??={speed:0,at:performance.now()}
  door.swing.landed=false
  doorMoves(door.shut,door.slides)
  // The push gets it moving on the very next frame.
  door.swing.speed=door.shut?door.push:-door.push
  draw()
}
// Doors are shut at 0 and open at a negative angle or distance.
function moveDoors(){
  for(const door of doors){
    const {swing,open,give,of,axis}=door
    if(!swing)continue
    const now=performance.now(),to=door.shut?0:open
    let time=Math.min(.05,(now-swing.at)/1000),place=of[axis],{speed}=swing
    swing.at=now
    for(;time>0;time-=.002){
      speed+=((to-place)*430-speed*19)*.002
      place+=speed*.002
      const past=place>0?0:place<open-give?open-give:null
      if(past===null)continue
      if(!swing.landed){swing.landed=true;doorLands(door.shut,Math.abs(speed))}
      place=past
      speed*=-.38
    }
    swing.speed=speed
    if(Math.abs(to-place)<.002 && Math.abs(speed)<.05){place=to;door.swing=null}
    of[axis]=place
    if(door.shadows)renderer.shadowMap.needsUpdate=true
  }
}
const doorsMoving=()=>doors.some(door=>door.swing)
// The fire keeps moving while it's in view, at a calm frame rate to save power.
const still=matchMedia('(prefers-reduced-motion: reduce)')
// Place the room first, or the fire is measured as if it were at the middle of it.
scene.updateMatrixWorld(true)
const hearth=new T.Box3().setFromObject(flames)
let flicker
burn(2)
function keepBurning(){
  if(flicker || still.matches || !seen.has(DEN) || !inPart(hearth,camera,seen.get(DEN)))return
  flicker=setTimeout(()=>{flicker=null;draw()},45)
}
function render(){
  frame=null
  moveDoors()
  if(!still.matches)burn(performance.now()/1000%3600)
  const a=seatAngle()
  const narrow=innerWidth/innerHeight<1
  if(roaming && !effects.paused && !effects.watching)walkOn()
  if(roaming){
    camera.position.set(-walker.x,walker.eye,2.8-walker.z)
    camera.rotation.set(pitch,yaw,0,'YXZ')
  }else if(closeView && state){
    // Square to the table from the player's side, so the board reads the same from every seat.
    const side=facing(state.you)
    camera.position.set(0,2.4,side*.563).add(tableArea.position)
    camera.rotation.set(-1.352,side<0?Math.PI:0,0,'YXZ')
  }else if(overview){
    // From the fireplace/window corner looking diagonally toward the side wall.
    camera.position.set(narrow?1.94:1.44,2.38,narrow?-1.88:-1.18)
    camera.rotation.set(-.534+pitch,(narrow?2.31:2.46)+yaw,0,'YXZ')
  }else{
    // Leaning in over the rail. The ends of the table are farther from its middle.
    const end=Math.sin(a)**4
    const distance=narrow?1.22+end*.36:1.1+end*.45
    // A narrower field of view looks down more, to keep the player's own cards in it.
    const down=(narrow?.7:.63)+Math.max(0,72-baseFov())*.004
    camera.position.set(Math.sin(a)*distance,narrow?1.67:1.62,Math.cos(a)*distance).add(tableArea.position)
    camera.rotation.set(pitch-down,a+yaw,0,'YXZ')
  }
  const now=performance.now()
  const opened=slider.position.x
  const viewing=effects.animate(camera,now)
  const moved=slider.position.x
  if(moved!==opened){
    if(opened===0 || opened===1)doorMoves(moved<opened,true)
    if(moved===0 || moved===1)doorLands(moved===0,5)
  }
  // The players step out of table view, so nothing covers the cards.
  const cardsOnly=closeView && !!state && !roaming && !viewing
  if(focusOnCards(cardsOnly))renderer.shadowMap.needsUpdate=true
  if(slideChips(now))draw()
  if(poker.animate(camera,overview || viewing,still.matches,effects.doorDuty,pledge,cardsOnly))draw()
  camera.updateMatrixWorld()
  drawOnlySeen()
  effects.cook(now/1000)
  renderer.render(scene,camera)
  warm()
  if(viewing)return
  aim()
  if(roaming){
    showDoorway()
    if(doorsMoving())draw()
    keepBurning()
    return
  }
  for(const [i,tag] of tags){
    const [sx,sz]=seats[i]
    if(closeView)placeClose(tag,sx,sz)
    else place(tag,sx,.978,sz)
  }
  showDoorway()
  if(state?.pot){
    const [x,z]=potLabel()
    place($('pot'),x,closeView?.77:.82,z)
  }
  if(glide || doorsMoving())draw()
  keepBurning()
}
function draw(){if(!frame) frame=requestAnimationFrame(render)}
// A field of view chosen in the table menu, in degrees, kept on this device.
// Without one, the default depends on the shape of the window.
const validFov=n=>n>=50 && n<=100
let savedFov=Number(localStorage.getItem('fov'))
const baseFov=()=>validFov(savedFov)?savedFov:camera.aspect<1?82:Math.max(72,Math.min(82,110/camera.aspect))
function setFov(){
  // End seats have more rail to frame. Keep the camera below the ceiling.
  if(effects.paused || effects.watching)camera.fov=camera.aspect<1?70:58
  else if(closeView){
    camera.fov=Math.max(48,2*Math.atan(.684/(1.65*camera.aspect))*180/Math.PI)
  }else camera.fov=baseFov()*zoom
  camera.updateProjectionMatrix()
}
// Leave an idle table still when both animated subjects are out of view.
const frustum=new T.Frustum(),projection=new T.Matrix4()
const kitchenBounds=new T.Box3(new T.Vector3(-.94,.9,6),new T.Vector3(.68,2.14,7.15))
setInterval(()=>{
  if(document.hidden)return
  frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  if(effects.inView(frustum,seen) || ['Kitchen','Dining and living room'].some(name=>
    seen.has(name) && inPart(kitchenBounds,camera,seen.get(name))))draw()
},1000/24)
function resize(){
  camera.aspect=innerWidth/innerHeight
  setFov()
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  renderer.setSize(innerWidth,innerHeight,false)
  measureBar()
  draw()
}
addEventListener('resize',resize)
resize()
canvas.onpointerdown=e=>{
  if(effects.paused || effects.watching)return
  if(closeView){tableFocus(false);return}
  if(aiming()){press=[e.clientX,e.clientY];return}
  canvas.setPointerCapture(e.pointerId)
  drag=[e.clientX,e.clientY,yaw,pitch]
  press=[e.clientX,e.clientY]
}
canvas.onpointermove=e=>{
  if(effects.paused || effects.watching)return
  if(aiming())return
  if(!drag){
    if(following && roaming && e.pointerType==='mouse')follow(e)
    const leaving=onDoorway(e)
    canvas.style.cursor=leaving || onDrink(e) || onDoor(e)?'pointer':''
    pointAtDoorway(leaving)
    return
  }
  // Once the pointer has moved this far, it's a look around and not a click.
  if(press && Math.hypot(e.clientX-press[0],e.clientY-press[1])>8){
    press=lastSlap=null
    canvas.style.cursor=''
  }
  // Turn less per pixel when zoomed in, so the view stays easy to aim.
  const turn=Math.min(1,zoom)
  yaw=drag[2]+(e.clientX-drag[0])*.005*turn
  pitch=Math.min(roaming?1.3:1.36,Math.max(roaming?-1.3:-.91,drag[3]+(e.clientY-drag[1])*.004*turn))
  offCenter()
  draw()
}
canvas.onpointerup=e=>{
  if(effects.paused || effects.watching)return
  const click=press && e.button===0,at=aiming()?middle():e
  // Someone dragging with the mouse wants to look around, so it takes over from there.
  const dragged=!press && drag && e.button===0 && e.pointerType==='mouse'
  press=null
  if(dragged)takeMouse(true)
  if(!click)return
  if(onDrink(at)){poker.chooseDrink();return}
  const door=!onDoorway(at) && onDoor(at)
  if(door)slapDoor(door,at)
  else if(onDoorway(at))roaming?sitDown():getUp()
  else if(e.pointerType==='mouse')takeMouse(true)
}
canvas.onlostpointercapture=()=>drag=press=null
// The doorway stays lit while the pointer is on its label.
canvas.onpointerleave=e=>{edge=0;if(!aiming() && !$('doorway').contains(e.relatedTarget))pointAtDoorway(false)}
$('doorway').onpointerleave=e=>{if(e.relatedTarget!==canvas)pointAtDoorway(false)}
// Scroll up narrows the field of view, scroll down widens it. A trackpad pinch
// arrives as ctrl+wheel with small deltas.
canvas.addEventListener('wheel',e=>{
  e.preventDefault()
  if(!e.deltaY || effects.paused || effects.watching)return
  if(closeView)tableFocus(false)
  const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1)
  const step=Math.max(-120,Math.min(120,pixels))*(e.ctrlKey?.01:.001)
  const base=baseFov()
  lastSlap=null
  zoom=Math.min(100/base,Math.max(20/base,zoom*Math.exp(step)))
  setFov()
  if(drag)drag=[e.clientX,e.clientY,yaw,pitch]
  draw()
},{passive:false})
function changeView(wide){
  effects.follow('')
  if(closeView)tableFocus(false)
  else setFov()
  overview=wide
  lastSlap=null
  yaw=pitch=0
  document.body.classList.toggle('overview',wide)
  $('reset').replaceChildren(wide?'Return to seat':'↺ Center view',el('kbd','Z'))
  $('reset').hidden=!wide
  draw()
}
function center(){
  if(effects.paused)return
  if(roaming && effects.watching){
    const look=[yaw,pitch]
    changeView(false)
    yaw=look[0];pitch=look[1]
  }else changeView(false)
  takeMouse()
}

// Walking around the house. The poker room itself is only for sitting: its
// doorway, or the Return to seat button, puts the player back in their chair.
const touch=matchMedia('(pointer: coarse)')
// The mouse turns the view directly, as in a first-person game, at the table and
// while walking. The browser hides the cursor for that, so a crosshair shows what
// a click hits, and Q brings the cursor back for the buttons. Where the browser
// refuses, dragging still turns the view. While walking, it then follows the
// visible cursor, and keeps turning while the cursor is near the left or right edge.
const aiming=()=>document.pointerLockElement===canvas
const middle=()=>({clientX:innerWidth/2,clientY:innerHeight/2})
let runTip=0, hadMouse=false, following=false, edge=0
// Whether the player wants the mouse to turn the view. Menus free the cursor
// without changing this, so the view comes back when they close.
let mouseLook=false, letGo=false
let mouseSpeed=Number(localStorage.getItem('mouseSpeed'))
if(!(mouseSpeed>=25 && mouseSpeed<=300))mouseSpeed=100
function takeMouse(asked){
  if(effects.paused || effects.watching)return
  if(asked===true)mouseLook=true
  if(!mouseLook || !(roaming || state) || touch.matches || aiming() || !canvas.requestPointerLock || document.querySelector('dialog[open]'))return
  // Older browsers return nothing here and only report a refusal as an event.
  try{canvas.requestPointerLock()?.catch?.(()=>{})}catch{}
}
function freeMouse(){
  if(!aiming())return
  letGo=true
  document.exitPointerLock()
}
const keyed=(...pairs)=>pairs.map((text,i)=>el(i%2?'span':'kbd',text))
// A short note on the keys that have no button at the table. Buttons show their own.
function lookHint(){
  const on=aiming()
  $('lookHint').hidden=roaming || touch.matches || !state
  $('lookHint').replaceChildren(...keyed('Q',on?'cursor':'look','C','seats'))
}
function walkHint(){
  $('walkHint').hidden=false
  $('walkHint').textContent=touch.matches?'Use the stick to walk and drag to look.':
    aiming()?'Walk with W A S D. Press Q for the cursor or M for the menu.':
    hadMouse?'Click the view or press Q to look around with the mouse.':
    following?'Walk with W A S D. Move the mouse to look, and to a side to keep turning.':'Walk with W A S D or the arrow keys. Drag to look.'
}
document.addEventListener('pointerlockchange',()=>{
  const on=aiming()
  // It can arrive after the player already sat down or opened a menu.
  if(on && (effects.paused || effects.watching || !(roaming || state) || document.querySelector('dialog[open]'))){freeMouse();return}
  if(on){
    hadMouse=true;following=false;edge=0
    // A button left in focus would also answer to the keys.
    if(document.activeElement!==document.body)document.activeElement.blur()
  }else if(!letGo)mouseLook=false
  letGo=false
  document.body.classList.toggle('aiming',on)
  drag=press=lastSlap=null
  canvas.style.cursor=''
  lookHint()
  if(!on)pointAtDoorway(false)
  if(!roaming){draw();return}
  walkHint()
  walkNote()
  draw()
})
document.addEventListener('pointerlockerror',()=>{
  // Right after Esc a browser may refuse for a moment. The next click works.
  if(hadMouse || !roaming)return
  following=true
  walkHint()
})
document.addEventListener('mousemove',e=>{if(aiming())look(e)})
function follow(e){
  look(e)
  const side=e.clientX/innerWidth*2-1
  edge=Math.sign(side)*Math.max(0,Math.abs(side)-.7)/.3
}
// Center view is offered once the player has turned well away. With the mouse
// turning the view it would otherwise never leave the screen.
const away=()=>Math.cos(yaw)<.8 || Math.abs(pitch)>.5
function offCenter(){
  if(roaming || overview)return
  $('reset').hidden=aiming()?!away():!yaw && !pitch
}
function look(e){
  if(closeView)return
  // Some browsers report a huge jump now and then. Nobody moves that far at once.
  if(Math.abs(e.movementX)>400 || Math.abs(e.movementY)>400)return
  const turn=.0022*mouseSpeed/100*Math.min(1,zoom)
  yaw-=e.movementX*turn
  pitch=Math.min(roaming?1.3:1.36,Math.max(roaming?-1.3:-.91,pitch-e.movementY*turn))
  offCenter()
  draw()
}
// Walking changes what the crosshair is on too, so it's checked as pictures are
// drawn. That takes a while, so at most about twelve times a second. A click
// always checks for itself.
let aimed=0, aimLater
function aim(){
  if(!aiming() || aimLater)return
  const wait=80-(performance.now()-aimed)
  if(wait>0){aimLater=setTimeout(()=>{aimLater=null;aim()},wait);return}
  aimed=performance.now()
  const at=middle(),leaving=onDoorway(at)
  pointAtDoorway(leaving)
  $('crosshair').classList.toggle('on',leaving || onDrink(at) || !!onDoor(at))
}
function blink(){
  if(!still.matches)$('fade').animate([{opacity:1},{opacity:1,offset:.25},{opacity:0}],{duration:420,easing:'ease-out'})
}
function setRoaming(on){
  if(roaming===on)return
  roaming=on
  poker.resetWalk()
  startWalk()
  edge=0
  stepped=0
  if(on){seatZoom=zoom;zoom=1}
  else zoom=seatZoom
  setFov()
  changeView(false)
  // Facing away from the poker room, into the kitchen.
  if(on)yaw=Math.PI+.3
  place3d=on?'Kitchen':undefined
  document.body.classList.toggle('roaming',on)
  $('walk').hidden=$('stick').hidden=!on
  $('stick').hidden=!on || !touch.matches
  $('doorway').hidden=true
  overDoorway=false
  $('roam').hidden=on
  // Getting up asks for the mouse. Sitting down keeps it as it was.
  if(on)takeMouse(true)
  lookHint()
  // The run tip stays for a while of walking, or until the player has run.
  runTip=on && !touch.matches?10:0
  $('runHint').hidden=!runTip
  canvas.style.cursor=''
  canvas.ariaLabel=on?'The house. Move the mouse or drag to look around. Use the W, A, S and D keys or the arrow keys to walk.':'Poker room. Move the mouse or drag to look around, scroll to zoom.'
  setLevel('fire')
  if(on){
    walkHint()
    $('roomName').textContent=place3d
    walkNote()
  }
  blink()
}
function getUp(){
  if(roaming || state?.ledger.closed)return
  send('away',{away:true})
  setRoaming(true)
  canvas.focus({preventScroll:true})
}
function sitDown(){
  if(!state){joinTable();return}
  send('away',{away:false})
  setRoaming(false)
}
function walkOn(){
  const now=performance.now(),seconds=stepped?Math.min(.1,(now-stepped)/1000):1/60
  const walked=step(seconds,yaw),turning=following && !drag && edge
  const moving=walked.moving || !!turning,turn=walked.turn-(turning?edge*1.8*seconds*mouseSpeed/100:0)
  stepped=moving?now:0
  yaw+=turn
  poker.walk(walker,yaw)
  // Turning by key during a drag carries on from the new angle.
  if(drag)drag[2]+=turn
  const name=roomAt()
  if(name && name!==place3d){
    place3d=name
    $('roomName').textContent=name
    setLevel('fire')
  }
  if(runTip>0 && walked.moving){
    runTip-=walked.running?seconds*8:seconds
    if(runTip<=0)$('runHint').hidden=true
  }
  if(moving){
    if(Math.hypot(walker.x,walker.z+1.15)>2 && (aiming() || !hadMouse))$('walkHint').hidden=true
    draw()
  }
}
// The buttons float in the doorway while it's in view and nothing covers it.
// From a seat, they show once the player looks around or points at the doorway.
const fridge=[-1.65,-.69,-1,0]
function showDoorway(){
  // The labels stay at one spot in the doorway, wherever the player points. Only
  // when that spot leaves the screen do they wait at its edge.
  const v=new T.Vector3(0,1.1,2.8).project(camera)
  const inView=y=>{const p=new T.Vector3(0,y,2.8).project(camera);return p.z<1 && Math.abs(p.x)<.95 && Math.abs(p.y)<.8}
  let seen=v.z<1 && (overDoorway || [1.1,1.5,1.9,.6].some(inView)) && (roaming?place3d==='Kitchen':
    !overview && !glide && !!state && !state.ledger.closed && (overDoorway || !!yaw || !!pitch))
  for(let i=0;roaming && seen && i<=20;i++){
    const x=walker.x*i/20,z=-.1+(walker.z+.1)*i/20
    seen=!(x>fridge[0] && x<fridge[1] && z>fridge[2] && z<fridge[3])
  }
  $('doorway').hidden=!seen
  // Touch screens can't hover, so there the frame is lit whenever it's in view.
  const lit=touch.matches?seen:overDoorway
  if(lit!==doorwayLight.visible){doorwayLight.visible=lit;draw()}
  if(!seen)return
  // The labels name the keys that do the same.
  const keys=!touch.matches
  $('enter').textContent=(!roaming?'Leave the table':state?'Take your seat':'Take a seat')+(keys?' (E)':'')
  $('pick').textContent='Choose a seat'+(keys?' (C)':'')
  $('pick').hidden=!roaming || !state || !!state.ledger.closed
  $('doorway').style.left=Math.max(105,Math.min(innerWidth-105,(v.x+1)*innerWidth/2))+'px'
  $('doorway').style.top=(1-Math.max(-.6,Math.min(.62,v.y)))*50+'%'
}
function walkNote(){
  if(!roaming)return
  const me=state?.players[state.you],turn=!!me && state.turn===state.you
  const left=Math.max(0,Math.ceil((awayUntil-performance.now())/1000))
  $('walk').classList.toggle('playing',turn)
  $('sit').textContent=(me?'Return to seat':'Take a seat')+(aiming()?' (R)':'')
  $('walkNote').textContent=!me?'You haven’t joined the table yet.':
    state.ledger.closed?'The session is closed.':
    turn?state.room?`It’s your turn. You’ll ${state.options.call?'fold':'check'} in ${left}s.`:'It’s your turn. The table is waiting for you.':
    inHand(state) && me.cards.length && !me.folded?'You’re still in this hand.':
    'Your seat and chips are kept. You sit out new hands until you’re back.'
}
setInterval(()=>{if(roaming && awayUntil)walkNote()},500)
$('roam').onclick=getUp
$('sit').onclick=sitDown
$('enter').onclick=()=>roaming?sitDown():getUp()
function openSeats(){
  halt()
  freeMouse()
  seatPlan()
  $('seatMap').showModal()
}
$('pick').onclick=openSeats
const typing=e=>e.target.closest?.('input,select,textarea')
// The key that opens each of these also closes it.
const menuKeys={KeyC:'seatMap',KeyG:'effects',KeyM:'dialog',KeyT:'reactions',KeyP:'wardrobe',KeyO:'estimate'}
addEventListener('keydown',e=>{
  if(e.ctrlKey || e.metaKey || e.altKey)return
  if(effects.paused)return
  if(effects.watching){
    if(['KeyZ','Escape'].includes(e.code)){e.preventDefault();center()}
    return
  }
  const open=document.querySelector('dialog[open]')
  if(open){
    // Other windows share the table menu's dialog, and M didn't open those.
    const own=open.id===menuKeys[e.code] && (open!==dialog || $('title').textContent==='Table menu')
    if(own && !e.repeat && (!typing(e) || e.target.type==='range')){e.preventDefault();open.close()}
    return
  }
  if(typing(e)){
    // Enter in the amount sets it. Another Enter then makes the bet.
    if(e.target===$('size') && e.code.endsWith('Enter')){e.preventDefault();$('size').blur()}
    if(e.target!==$('amount') || /^(Arrow|Digit|Numpad)/.test(e.code))return
  }
  if(!e.repeat){
    if(e.code==='KeyG' && state){$('openEffects').click();return}
    if(e.code==='KeyQ'){
      if(aiming()){mouseLook=false;freeMouse()}
      else takeMouse(true)
      return
    }
    if(e.code==='KeyM'){$('settings').click();return}
  }
  if(!roaming){
    if(playKey(e))e.preventDefault()
    return
  }
  if(!e.repeat){
    if(e.code==='KeyE' && !$('doorway').hidden || e.code==='KeyR' && aiming()){sitDown();return}
    if(e.code==='KeyC' && !$('doorway').hidden && !$('pick').hidden){$('pick').click();return}
  }
  if(!pressKey(e.code,true))return
  e.preventDefault()
  draw()
})
// Playing by key. Each betting button names its key. Folding and going all in
// take a second press, and keys rest for a moment as a turn begins, so a press
// meant for something else can't act.
const shortcuts=new Map()
let turnAt=0, armed
// A button with a widest text keeps room for it, so other amounts don't resize it.
// Digits differ in width, so that text is tried with each one.
function label(button,text){
  if(button.widest){
    text=el('span',text,'steady')
    text.dataset.widest=Array.from('0123456789',n=>button.widest.replace(/\d/g,n)).join('\n')
  }
  button.replaceChildren(text,...button.key?[el('kbd',button.key)]:[])
}
function disarm(){
  if(!armed)return
  clearTimeout(armed.timer)
  label(armed.button,armed.text)
  armed=null
}
function pressButton(button){
  if(performance.now()-turnAt<450)return
  const sure=button.sure?.()
  if(sure && armed?.button!==button){
    disarm()
    armed={button,text:button.firstChild.textContent,at:performance.now(),timer:setTimeout(disarm,3000)}
    label(button,sure)
    return
  }
  if(sure && performance.now()-armed.at<200)return
  disarm()
  button.click()
}
let tabbing=false
addEventListener('keydown',e=>{if(e.code==='Tab')tabbing=true},true)
addEventListener('pointerdown',()=>tabbing=false,true)
function playKey(e){
  const {code}=e
  if(code==='KeyZ' && !$('reset').hidden){if(!e.repeat)center();return true}
  if(overview || !state)return false
  const tool={KeyB:'focusTable',KeyT:'react',KeyP:'profile',KeyO:'odds',KeyH:'extend'}[code]
  if(tool && !$(tool).hidden){if(!e.repeat)$(tool).click();return true}
  if(code==='KeyE' && !$('doorway').hidden){if(!e.repeat)getUp();return true}
  if(code==='KeyC'){if(!e.repeat && !state.ledger.closed)openSeats();return true}
  if(!$('raiseBox').hidden){
    if(code==='KeyR'){if(!e.repeat)shortcuts.get('X')?.click();return true}
    const way={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[code]
    if(way){
      disarm()
      $('amount').value=+$('amount').value+way*state.rules.big*(e.shiftKey?5:1)
      $('amount').oninput()
      return true
    }
    if(code==='KeyA'){disarm();$('all').click();return true}
    // Typing a number goes straight into the amount.
    if(/^(Digit|Numpad)\d$/.test(code) && !e.shiftKey){
      disarm()
      $('size').value='';$('size').focus()
      return false
    }
  }
  const enter=code==='Enter' || code==='NumpadEnter'
  // A button reached with Tab answers to Enter by itself. One that was only clicked
  // keeps the focus too, but there Enter still means the bet or the next hand.
  if(enter && tabbing && e.target.closest?.('button,summary,a'))return false
  const button=shortcuts.get(enter?'Enter':code==='Escape' && !$('raiseBox').hidden?'X':code.replace('Key',''))
  if(!button?.isConnected)return false
  if(!e.repeat)pressButton(button)
  return true
}
addEventListener('keyup',e=>pressKey(e.code,false))
addEventListener('blur',halt)
$('stick').onpointerdown=e=>{
  $('stick').setPointerCapture(e.pointerId)
  moveStick(e)
}
function moveStick(e){
  if(!$('stick').hasPointerCapture(e.pointerId))return
  const box=$('stick').getBoundingClientRect(),reach=box.width/2-18
  let x=(e.clientX-box.left-box.width/2)/reach,y=(e.clientY-box.top-box.height/2)/reach
  const long=Math.max(1,Math.hypot(x,y))
  x/=long;y/=long
  stick.x=Math.abs(x)<.12?0:x;stick.y=Math.abs(y)<.12?0:-y
  $('stick').firstChild.style.transform=`translate(${x*reach}px,${y*reach}px)`
  draw()
}
$('stick').onpointermove=moveStick
$('stick').onlostpointercapture=()=>{
  stick.x=stick.y=0
  $('stick').firstChild.style.transform=''
}
function showMouseSpeed(){
  $('mouseSpeed').value=mouseSpeed
  $('mouseSpeedLevel').textContent=mouseSpeed+'%'
  $('mouseSpeed').ariaValueText=mouseSpeed+' percent'
}
$('mouseRow').hidden=touch.matches
$('mouseSpeed').oninput=()=>{
  mouseSpeed=Number($('mouseSpeed').value)
  localStorage.setItem('mouseSpeed',mouseSpeed)
  showMouseSpeed()
}
showMouseSpeed()
function showFov(){
  $('fov').value=Math.round(baseFov())
  $('fovValue').textContent=$('fov').value+'°'
  $('fov').ariaValueText=$('fov').value+' degrees'
  $('fovReset').hidden=!validFov(savedFov)
  $('zoomReset').hidden=zoom===1
}
function chooseFov(degrees){
  savedFov=degrees
  if(degrees)localStorage.setItem('fov',degrees)
  else localStorage.removeItem('fov')
  zoom=1
  setFov()
  showFov()
  draw()
}
// The Audio tab shows only sound controls. The view, seat and practice buttons
// go with the View tab, which is where the menu always opens.
const prefTabs=[$('viewTab'),$('audioTab')]
function openTab(tab){
  for(const t of prefTabs){
    const on=t===tab
    t.ariaSelected=on
    t.tabIndex=on?0:-1
    $(t.getAttribute('aria-controls')).hidden=!on
  }
  const audioOpen=tab===$('audioTab')
  $('dialog').classList.toggle('audioOpen',audioOpen)
  // Otherwise Enter on a slider would press a button that isn't showing.
  $('primary').disabled=audioOpen || $('primary').hidden
}
for(const tab of prefTabs){
  tab.onclick=()=>openTab(tab)
  tab.onkeydown=e=>{
    const last=prefTabs.length-1,at=prefTabs.indexOf(tab)
    const to={ArrowRight:at<last?at+1:0,ArrowLeft:at?at-1:last,Home:0,End:last}[e.key]
    if(to===undefined)return
    e.preventDefault()
    openTab(prefTabs[to])
    prefTabs[to].focus()
  }
}
openTab(prefTabs[0])
// Clear the menu out of the way while the slider moves, so the room shows.
let fovHeld=false, fovTimer
function previewFov(){
  clearTimeout(fovTimer)
  dialog.classList.add('previewing')
  if(!fovHeld)fovTimer=setTimeout(()=>dialog.classList.remove('previewing'),700)
}
$('fov').onpointerdown=()=>{fovHeld=true}
$('fov').onpointerup=$('fov').onpointercancel=()=>{
  fovHeld=false
  if(dialog.classList.contains('previewing'))previewFov()
}
$('fov').oninput=()=>{
  chooseFov(Number($('fov').value))
  previewFov()
}
// Undo any scroll zoom and go back to the default field of view.
$('zoomReset').onclick=()=>{
  zoom=1
  setFov()
  showFov()
  draw()
  previewFov()
  $('fov').focus()
}
$('fovReset').onclick=()=>{
  chooseFov(0)
  previewFov()
  $('fov').focus()
}
$('corner').onclick=()=>{dialog.close();changeView(true)}
$('reset').onclick=center
// Every sound is made in code. They all pass through one volume control, so the
// menu's mute button silences them together.
let mix, hiss, slam
// Each kind of sound has its own level from 0 to 100, kept on this device. At 50
// it plays as designed.
const levels={fire:50,door:50,chime:50,kitchen:50}, channels={}
for(const kind in levels){
  const saved=localStorage.getItem('volume-'+kind)
  if(saved!==null && saved>=0 && saved<=100)levels[kind]=+saved
}
// The fire only plays while the game is the window in use. The others still play
// in the background, so a player hears that it's their turn.
let focused=document.hasFocus()
// Away from the poker room the fire fades with distance.
const heard=()=>!roaming?1:place3d==='Kitchen'?.4:place3d==='Dining and living room'?.12:0
const loudness=kind=>kind==='fire' && (!focused || document.hidden)?0:levels[kind]/50*(kind==='fire'?heard():1)
function noise(seconds,shape){
  const buffer=audio.createBuffer(1,Math.round(seconds*audio.sampleRate),audio.sampleRate)
  shape(buffer.getChannelData(0),audio.sampleRate)
  return buffer
}
// A low rumble with scattered crackles and a few bigger pops. Crackles wrap from
// the end to the start and the rumble is blended there, so the loop has no seam.
function crackle(data,rate){
  const n=data.length,blend=rate>>1,bed=new Float32Array(n+blend)
  let low=0,slow=0
  for(let i=0;i<bed.length;i++){
    low+=(Math.random()*2-1-low)*.035
    slow+=(Math.random()-.5-slow)*.0004
    bed[i]=low*(.8+slow*25)
  }
  for(let i=0;i<n;i++){
    const t=Math.min(1,i/blend)
    data[i]=(i<blend?bed[i]*Math.sqrt(t)+bed[n+i]*Math.sqrt(1-t):bed[i])*.55
  }
  const pop=(at,size,length)=>{
    let last=0
    const tone=.25+Math.random()*.6
    for(let i=0;i<length*6;i++){
      last+=(Math.random()*2-1-last)*tone
      data[(at+i)%n]+=last*size*Math.exp(-i/length)*Math.min(1,i/6)
    }
  }
  for(let t=0;t<n/rate;t+=-Math.log(1-Math.random())/9)pop(Math.floor(t*rate),.06+Math.random()**3*.3,rate*(.0008+Math.random()*.0025))
  for(let t=1;t<n/rate;t+=1.2+Math.random()*2.6)pop(Math.floor(t*rate),.28+Math.random()*.17,rate*(.004+Math.random()*.005))
}
function wakeSound(){
  if(!audio){
    audio=new AudioContext()
    const limit=audio.createDynamicsCompressor()
    limit.threshold.value=-10;limit.ratio.value=8;limit.attack.value=.002;limit.release.value=.12
    mix=audio.createGain()
    // Loud peaks round off below full scale, so the slam can't distort when turned up.
    const half=audio.createGain(),ceiling=audio.createWaveShaper()
    half.gain.value=.5
    ceiling.curve=Float32Array.from({length:2049},(_,i)=>{
      const x=i/512-2,over=Math.abs(x)-.6
      return over>0?Math.sign(x)*(.6+.35*Math.tanh(over/.35)):x
    })
    mix.connect(limit).connect(half).connect(ceiling).connect(audio.destination)
    for(const kind in levels){
      channels[kind]=audio.createGain()
      channels[kind].gain.value=loudness(kind)
      channels[kind].connect(mix)
    }
    hiss=noise(1,data=>{for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1})
    const fire=audio.createBufferSource(),level=audio.createGain()
    fire.buffer=noise(14,crackle);fire.loop=true
    level.gain.setValueAtTime(0,audio.currentTime)
    level.gain.linearRampToValueAtTime(.12,audio.currentTime+1.5)
    fire.connect(level).connect(channels.fire);fire.start()
    kitchenAudio=cookware(audio,channels.kitchen)
    ambience()
    setVolume()
  }
  if(audio.state!=='running')audio.resume()
}
function setVolume(){mix?.gain.setTargetAtTime(muted?0:1,audio.currentTime,.015)}
function setLevel(kind){
  const gain=channels[kind]?.gain
  if(!gain)return
  gain.cancelScheduledValues(audio.currentTime)
  if(kind==='fire' || kind==='kitchen')gain.setTargetAtTime(loudness(kind),audio.currentTime,.03)
  else gain.setValueAtTime(loudness(kind),audio.currentTime)
}
addEventListener('blur',()=>{focused=false;setLevel('fire')})
addEventListener('focus',()=>{focused=true;setLevel('fire')})
function ambience(){
  if(!kitchenAudio)return
  // Sound carries through the serving window and fades farther down the hall.
  const from=effects.cameraRoom ?? (roaming?place3d:DEN)
  const volume=from==='Kitchen' || from==='Dining and living room'?.46:
    from===DEN?.13:from==='Front hall' || from==='Office'?.09:.025
  kitchenAudio(focused && !document.hidden && !muted?volume:0)
}
setInterval(ambience,200)
document.addEventListener('visibilitychange',()=>{setLevel('fire');ambience()})
// A burst of filtered noise that slides from one pitch to another.
function brush(out,at,length,type,from,to,size,q=1){
  const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),level=audio.createGain()
  source.buffer=hiss;filter.type=type;filter.Q.value=q
  filter.frequency.setValueAtTime(from,at);filter.frequency.exponentialRampToValueAtTime(to,at+length)
  level.gain.setValueAtTime(0,at)
  level.gain.linearRampToValueAtTime(size,at+Math.min(.004,length*.2))
  level.gain.exponentialRampToValueAtTime(.0001,at+length)
  source.connect(filter).connect(level).connect(out)
  source.start(at,Math.random()*.6,length+.02)
}
function knock(out,at,length,from,to,size){
  const osc=audio.createOscillator(),level=audio.createGain()
  osc.frequency.setValueAtTime(from,at);osc.frequency.exponentialRampToValueAtTime(to,at+length*.6)
  level.gain.setValueAtTime(0,at)
  level.gain.linearRampToValueAtTime(size,at+.003)
  level.gain.exponentialRampToValueAtTime(.0001,at+length)
  osc.connect(level).connect(out)
  osc.start(at);osc.stop(at+length+.02)
}
// The handle clicks and the door swishes the moment it's clicked.
function doorMoves(shutting,slides){
  if(!mix || muted)return
  const at=audio.currentTime,pitch=.92+Math.random()*.16
  if(slides){
    // Rollers rumble along the track.
    brush(channels.door,at,.2,'lowpass',shutting?340:260,shutting?520:420,.5)
    brush(channels.door,at,.17,'bandpass',900*pitch,1500*pitch,.16,1.4)
    return
  }
  if(!shutting){
    brush(channels.door,at,.018,'bandpass',2600*pitch,1900*pitch,.8,3)
    brush(channels.door,at+.028,.02,'bandpass',1500*pitch,1200*pitch,.6,3)
    knock(channels.door,at,.05,320*pitch,190*pitch,.16)
  }
  else knock(channels.door,at,.045,240*pitch,150*pitch,.13)
  brush(channels.door,at,.13,'bandpass',shutting?500:380,shutting?1300:850,shutting?.2:.24,.8)
}
// The slam comes when the door really lands. A new one cuts off the last, so
// fast clicking stays crisp.
function doorLands(shut,speed){
  if(!mix || muted)return
  const at=audio.currentTime,force=Math.min(1,speed/14)*.6,pitch=.94+Math.random()*.12
  slam?.gain.setTargetAtTime(0,at,.008)
  slam=audio.createGain();slam.gain.value=force;slam.connect(channels.door)
  if(shut){
    knock(slam,at,.26,150*pitch,52*pitch,.95)
    knock(slam,at,.09,310*pitch,170*pitch,.35)
    brush(slam,at,.09,'lowpass',2400*pitch,300,.75)
    brush(slam,at+.022,.016,'bandpass',2300*pitch,1700*pitch,.55,3)
  }else{
    knock(slam,at,.13,190*pitch,95*pitch,.4)
    brush(slam,at,.05,'lowpass',900*pitch,250,.3)
  }
}
function chime(){
  if(!mix || muted)return
  const osc=audio.createOscillator(),vol=audio.createGain()
  osc.connect(vol).connect(channels.chime)
  osc.frequency.value=620
  vol.gain.setValueAtTime(.08,audio.currentTime)
  vol.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.18)
  osc.start();osc.stop(audio.currentTime+.19)
}
// Browsers keep sound off until the first click, tap or key press.
for(const type of ['pointerdown','pointerup','keydown'])addEventListener(type,wakeSound,true)
function mute(on){
  muted=on
  ambience()
  setVolume()
  $('muteAll').textContent=muted?'Turn sound on':'Mute all sounds'
}
$('muteAll').onclick=()=>{
  mute(!muted)
  chime()
}
for(const kind in levels){
  const slider=$(kind+'Volume')
  const show=()=>{
    $(kind+'Level').textContent=levels[kind]?levels[kind]+'%':'Off'
    slider.ariaValueText=$(kind+'Level').textContent
  }
  slider.value=levels[kind]
  show()
  slider.oninput=()=>{
    levels[kind]=+slider.value
    localStorage.setItem('volume-'+kind,levels[kind])
    show()
    // Moving a slider is asking to hear something, so it ends the overall mute.
    if(muted && levels[kind])mute(false)
    setLevel(kind)
  }
  // Let go to hear a sample. The fire is always playing.
  slider.onchange=()=>{
    if(kind==='door')doorLands(true,14)
    if(kind==='chime')chime()
  }
}

function send(type,extra={}){
  if(['join','create','practice'].includes(type))extra.look=outfit
  if(socket.readyState===1) socket.send(JSON.stringify({type,...extra}))
}
function action(text,click,primary=false,key='',sure){
  const b=el('button',undefined,primary?'gold':'')
  Object.assign(b,{key,sure})
  label(b,text)
  if(key)shortcuts.set(key,b)
  b.onclick=click
  $('actions').append(b)
  return b
}
// A choice made before the player's turn. It only counts for the betting round and
// the price it was made for, so nobody pays more than they saw.
let early
function toCall(g){
  const me=g.players[g.you]
  return Math.min(g.price-me.bet,me.stack)
}
function choose(kind){
  const {number,street,price}=state
  early=early?.kind===kind?undefined:{kind,number,street,price}
  controls(state)
}
// Returns whether it acted.
function playEarly(g){
  if(!early)return false
  const {kind,number,street,price}=early
  if(g.number!==number || g.street!==street || g.turn<0 && !g.pending || g.players[g.you].folded){early=undefined;return false}
  if(kind==='call' && g.price!==price){
    early=undefined
    notice(price?'The bet went up, so your call was canceled.':'Someone bet, so your check was canceled.')
    return false
  }
  if(g.turn!==g.you || effects.paused)return false
  early=undefined
  send(kind==='fold' && g.options.call?'fold':'call')
  return true
}
function notice(text){
  $('toast').textContent=text
  setTimeout(()=>{if($('toast').textContent===text)$('toast').textContent=''},5000)
}
// The action on each seat's label, to tell when it changes.
const shownActions=new Map()
// What a player last did in this betting round, in words.
function lastAction(p,g){
  if(p.won)return 'Won '+money(p.won)
  if(!p.cards.length)return ''
  if(p.folded)return 'Folded'
  if(!inHand(g))return ''
  const amount=p.bet?' '+money(p.bet):''
  if(!p.stack && !p.npc)return 'All in'+amount
  return {Raise:'Raised to'+amount,Bet:'Bet'+amount,Call:'Called'+amount,Check:'Checked'}[p.action] ?? (p.action?p.action+amount:'')
}
const inHand=g=>g.turn>=0 || !!g.pending

// Seconds left on a turn, or until the next hand. The numbers change once a second.
let shownLeft, dealButton
function tick(){
  const left=clockUntil?Math.max(0,Math.ceil((clockUntil-performance.now())/1000)):undefined
  if(left===shownLeft)return
  shownLeft=left
  const text=left===undefined?'':left+'s'
  for(const e of document.querySelectorAll('.left')){
    e.textContent=text
    e.classList.toggle('low',left<=10)
  }
  $('left').textContent=text && state?.turn===state?.you?text+' left':''
  $('left').classList.toggle('low',left<=10)
  if(dealButton?.isConnected && text)label(dealButton,'Next hand · '+text)
  if(left===10 && state?.turn===state?.you && !effects.paused)chime()
}
setInterval(tick,250)
$('extend').onclick=()=>{$('extend').blur();send('extend')}
$('sitOut').onclick=()=>{
  dialog.close()
  send('sitOut',{on:!state.players[state.you].sitOut})
}
$('keepPlaying').onclick=()=>send('sitOut',{on:false})
function timing(g){
  const me=g.players[g.you],mine=g.turn===g.you
  const show=!!g.room && !g.ledger.closed && !effects.paused
  const left=me.extensions
  $('extend').hidden=!show || !mine
  $('extend').disabled=!left
  $('extend').replaceChildren(left?'+30s · '+left+' left':'No extensions left',...left?[el('kbd','H')]:[])
  $('sitOut').textContent=me.sitOut?'Play the next hand':'Sit out next hand'
  // Once the hand is over, the I'm back button takes the note's place.
  $('resting').hidden=!show || !me.sitOut || !(inHand(g) && me.cards.length)
  $('left').hidden=!show || !mine
  $('timing').hidden=$('extend').hidden
}
// The turn whose controls are showing. An update from someone else, such as a new
// arrival, must not close a bet the player is still sizing.
let sizing
function controls(g){
  const turnKey=[g.room,g.number,g.street,g.turn,g.price].join()
  const kept=sizing===turnKey && !$('raiseBox').hidden?+$('amount').value:undefined
  sizing=turnKey
  dealButton=undefined
  $('actions').replaceChildren()
  shortcuts.clear()
  disarm()
  $('controls').classList.toggle('turn',!g.ledger.closed && g.turn===g.you)
  const raise=$('raiseBox')
  raise.hidden=true
  timing(g)
  if(effects.paused)return
  if(g.ledger.closed){
    $('status').textContent='Session closed'
    action('Final ledger',openLedger,true,'Enter')
    return
  }
  const online=g.players.filter(p=>p?.online).length
  const me=g.players[g.you]
  const funded=g.players.filter(p=>p?.online && !p.away && !p.sitOut && (p.stack || p.npc || (!g.room && p!==me))).length
  const busted=!me.stack && (!inHand(g) || !me.cards.length)
  let status=g.street+'  ·  '
  if(g.pending){
    status=g.pending==='street'?g.street:g.pending==='runout'?g.street+'  ·  All in':'Showdown'
    if(busted)action('Buy back in',rebuy,true,'Enter')
  }else if(g.turn<0){
    status=g.result || online+' of 8 seated'
    if(busted)action('Buy back in',rebuy,true,'Enter')
    else if(me.sitOut)action('I’m back',()=>send('sitOut',{on:false}),true,'Enter')
    else if(online<2) action('Invite friends',invite,true,'Enter')
    else if(funded<2)status+=g.players.some(p=>p?.online && p.away)?' · Waiting for players to sit down':
      g.players.some(p=>p?.online && p.sitOut)?' · Waiting for players to come back':' · Waiting for buy-in'
    else{
      const button=action(g.number?'Next hand':'Deal cards',()=>send('deal'),true,'Enter')
      if(clockUntil){
        dealButton=button
        button.widest='Next hand · 8s'
        action('Pause',()=>send('pause'))
      }else if(g.room && g.number)status+='\nDealing is paused'
      if(g.room && g.ledger.viewer===0 && g.rules.mode!=='rotation'){
        const plo=g.rules.mode==='plo'
        action(plo?'Switch to Hold’em':'Switch to PLO',()=>send('rules',{rules:{...g.rules,mode:plo?'holdem':'plo'}}))
      }
    }
  }else if(g.you!==g.turn){
    status+=g.players[g.turn].name+' to act'
    if(!me.cards.length)status=busted || me.sitOut?'Sitting out':'Joining next hand'
    if(busted)action('Buy back in',rebuy,true,'Enter')
    else if(me.sitOut && !me.cards.length)action('I’m back',()=>send('sitOut',{on:false}),true,'Enter')
    else if(me.cards.length && !me.folded && me.stack){
      // Nothing to plan for once the player has matched the bet in this round.
      const due=toCall(g),acted=['Check','Call','Bet','Raise'].includes(me.action)
      if(due || !acted){
        const fold=action(due?'Fold':'Check/fold',()=>choose('fold'),false,'F')
        const call=action(due?'Call '+money(due):'Check',()=>choose('call'),false,'V',
          ()=>due>=me.stack && early?.kind!=='call' && 'All in? Press again')
        fold.setAttribute('aria-pressed',early?.kind==='fold')
        call.setAttribute('aria-pressed',early?.kind==='call')
        fold.title=call.title='Plays by itself when your turn comes. Press again to cancel.'
      }
    }
  }else{
    status+='Your turn'
    const {call,min,max,raise:canRaise}=g.options
    action('Fold',()=>send('fold'),false,'F',()=>'Fold? Press again')
    action(call?'Call '+money(call):'Check',()=>send('call'),!canRaise,'V',()=>call>=me.stack && 'All in? Press again')
    if(canRaise){
      const verb=g.price?'Raise':'Bet'
      const button=action(verb,()=>{
        if(raise.hidden){
          raise.hidden=false
          button.widest=verb+' '+money(max)
          // The same buttons now confirm or cancel, each with a key of its own.
          for(const [b,to,text] of [[button,'Enter',verb+' '+money(min)],[check,'X','Cancel']]){
            shortcuts.delete(b.key);b.key=to;shortcuts.set(to,b);label(b,text)
          }
          check.sure=null
        }else send('raise',{to:+$('amount').value})
      },true,'R',()=>!raise.hidden && +$('amount').value>=me.stack+me.bet && 'All in? Press again')
      const check=$('actions').children[1]
      check.onclick=()=>{
        if(raise.hidden) send('call')
        else controls(g)
      }
      const slider=$('amount'),size=$('size')
      slider.min=min;slider.max=max
      size.min=min/100;size.max=max/100
      label(Object.assign($('all'),{key:'A'}),max<me.stack+me.bet?'Pot':'All in')
      const set=n=>{
        const value=Math.round(Math.max(min,Math.min(max,n)))
        slider.value=value
        size.value=(value/100).toFixed(2)
        disarm()
        label(button,verb+' '+money(value))
      }
      const used=new Set([max])
      Array.from($('sizes').children).forEach((b,i)=>{
        const n=g.options.sizes[i]
        b.hidden=used.has(n) || n===min && min===max
        used.add(n)
        b.title=money(n)
        // A size left in focus would take the Enter that confirms the bet.
        b.onclick=()=>{set(n);b.blur()}
      })
      slider.value=min
      size.value=(min/100).toFixed(2)
      slider.oninput=()=>set(+slider.value)
      size.onchange=()=>set(+size.value*100)
      $('all').onclick=()=>{set(max);$('all').blur()}
      if(kept!==undefined){
        button.click()
        set(kept)
      }
    }
  }
  $('status').textContent=status
  shownLeft=undefined
  tick()
}
function showShuffle(g){
  const source=g.shuffleSource
  const cams=source?.cameras || []
  const hawaii=cams.filter(id=>id.endsWith('cam'))
  const locations=cams.filter(id=>!id.endsWith('cam'))
  if(hawaii.length)locations.unshift('Kīlauea, Hawaii ('+hawaii.join(', ')+')')
  const count=cams.length+(cams.length===1?' camera':' cameras')
  $('shuffleTitle').textContent=!g.number?'How cards are shuffled':
    'Hand '+g.number+' · '+(!source?'Shuffle details unavailable':cams.length?count+' + server':'Server randomness')
  $('shuffleDetail').textContent=cams.length
    ? locations.join(' · ')+'. Each hand gets fresh random picks, even when the images repeat.'
    : 'The server uses fresh random picks to shuffle all 52 cards. Recent webcam snapshots from around the world are mixed in when available.'
  if(g.players.some(p=>['sathvik','aarush'].includes(p?.npc)))
    $('shuffleDetail').textContent+=' Harmful effects can change cards after the shuffle.'
  $('frameHash').textContent=cams.length?'Frame fingerprint · '+source.fingerprint:''
}

function show(g){
  showShuffle(g)
  if(state?.room!==g.room || touring){
    touring=false
    setRoaming(false)
    center()
  }
  const wasPaused=effects.paused
  const newTurn=g.turn===g.you && (state?.turn!==g.you || state.street!==g.street || state.number!==g.number)
  if(effects.watching && (newTurn || g.ledger.closed || !state?.cat && g.cat))center()
  effects.update(g)
  if(effects.paused && !wasPaused){
    halt()
    freeMouse()
    edge=0
    drag=press=null
    pointAtDoorway(false)
  }
  if(wasPaused!==effects.paused)setFov()
  clockUntil=g.clock===undefined?0:performance.now()+g.clock
  const acted=playEarly(g)
  if(!acted && !effects.paused && (newTurn || wasPaused && g.turn===g.you)){
    turnAt=performance.now()
    chime()
  }
  if(!roaming && state && state.room===g.room && state.you!==g.you && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    glide={from:seatAngle(),start:performance.now()}
  }
  if(g.room && state?.room===g.room){
    const prev=state.nextRules||state.rules,next=g.nextRules||g.rules
    if(prev.mode!==next.mode || prev.small!==next.small || prev.big!==next.big)
      notice('Next deal · '+describeRules(next))
  }
  state=g
  showEffects(g)
  if(closeView)setFov()
  poker.sync(g)
  awayUntil=g.turn===g.you?clockUntil:0
  walkNote()
  lookHint()
  if(g.room){
    sessionStorage.setItem(seatKey(g.room),token)
    localStorage.setItem(seatKey(g.room),token)
  }
  $('invite').hidden=!!g.ledger.closed
  if(g.ledger.closed && dialog.open)dialog.close()
  ledger.update(g)
  const me=g.players[g.you]
  const mine=lastAction(me,g)
  $('who').textContent=me.name+(mine?' · '+mine:'')
  markers(g,g.you,$('who'))
  $('stack').textContent=pretty(me.stack)

  const playingPLO=inHand(g)?g.trigger:g.rules.mode==='plo'
  $('stakes').textContent=playingPLO?'PLO · 50¢ ante':blinds(g.rules)
  $('boardReadout').textContent=g.nextRules?'Next deal · '+describeRules(g.nextRules):
    inHand(g) && g.trigger?'Double-board PLO · '+g.trigger:
    g.queued?'Suited flop · PLO bomb pot next':!inHand(g) && g.rules.mode!=='rotation'?'Next deal · '+gameLabel(g.rules):''
  $('mode').textContent=g.room?'Private table':'Practice'
  $('moving').hidden=me.moving===undefined
  if($('seatMap').open)seatPlan()
  $('pot').hidden=!g.pot
  $('pot').replaceChildren('Pot',el('b',pretty(g.pot)))

  $('labels').replaceChildren()
  tags.length=0
  g.players.forEach((p,i)=>{
    // In table view the player's own seat needs a label too, unless it's the one below the cards.
    const own=i===g.you
    if(!p||own && !seats[i][0])return
    const tag=el('div',undefined,'tag'+(own?' own':'')+(i===g.turn?' playing':'')+(p.won?' won':'')+(p.folded?' folded':''))

    const desc=!p.online?'Away':p.away?'In the house':p.sitOut && !p.cards.length?'Sitting out':pretty(p.stack)
    const did=lastAction(p,g)
    const detail=el('div',own?'You':p.name+(p.npc?' ✦':''))
    markers(g,i,detail)
    detail.append(el('small',desc))
    if(i===g.turn && clockUntil)detail.append(el('small','','left'))
    if(did){
      // Table view colors each kind of action, and pops it when it changes.
      const act=el('small',did,'did '+did.split(' ')[0].toLowerCase())
      if(shownActions.get(i)!==did)act.classList.add('fresh')
      detail.append(act)
    }
    shownActions.set(i,did)
    tag.append(detail)
    wearEmote(tag,i)
    tags.push([i,tag])
    $('labels').append(tag)
  })
  controls(g)
  if(acted){
    shortcuts.clear()
    $('actions').replaceChildren()
  }
  pledge=syncTable(g)
  renderer.shadowMap.needsUpdate=true
  draw()
}

const dialog=$('dialog')
const describeRules=r=>r.mode==='plo'?'Double-board PLO · 50¢ ante':blinds(r)+' · '+gameLabel(r)
const small=$('smallBlind'),big=$('bigBlind')
let manual=false,chosen='holdem'
function readRules(){
  return {small:Math.round(small.valueAsNumber*100),big:Math.round(big.valueAsNumber*100),mode:manual?chosen:'rotation'}
}
function refreshRules(){
  const r=readRules()
  big.setCustomValidity(r.small>r.big?'The big blind must be at least the small blind.':
    big.value && small.value && !validRules(r)?'Enter positive amounts in dollars and cents.':'')
  for(const b of document.querySelectorAll('[data-small]'))
    b.setAttribute('aria-pressed',+b.dataset.small===r.small && r.big===2*r.small)
  for(const b of document.querySelectorAll('[data-mode]'))
    b.setAttribute('aria-pressed',manual===(b.dataset.mode==='manual'))
  for(const b of document.querySelectorAll('[data-game]'))
    b.setAttribute('aria-pressed',chosen===b.dataset.game)
  $('manualChoice').hidden=!manual
  $('ruleHint').textContent=manual?
    'Stay on the selected game until you switch. PLO costs 50¢ each. ZYN and suited flops are off.':
    'Play Hold’em. A suited flop or the dealer reaching ZYN triggers a double-board PLO bomb pot for 50¢ each.'
}
function setBlinds(s,b){
  small.value=(s/100).toFixed(2)
  big.value=(b/100).toFixed(2)
  refreshRules()
}
small.oninput=big.oninput=refreshRules
$('tableRules').onclick=e=>{
  const {small:s,mode,game}=e.target.dataset
  if(s)setBlinds(+s,2*s)
  if(mode)manual=mode==='manual'
  if(game)chosen=game
  refreshRules()
}
$('editRules').onclick=()=>modal('Game settings','Changes start with the next deal. Everyone at the table will see them.','Save for next deal',()=>{
  send('rules',{rules:readRules()})
  dialog.close()
},{rules:state.nextRules||state.rules})
function modal(title,desc,primary,submit,opts={}){
  halt()
  freeMouse()
  const menu=title==='Table menu'
  $('editRules').hidden=!menu || !state?.room || state.ledger.viewer!==0 || !!state.ledger.closed
  $('tableRules').hidden=$('tableRules').disabled=!opts.rules
  if(opts.rules){
    manual=opts.rules.mode!=='rotation'
    chosen=manual?opts.rules.mode:'holdem'
    setBlinds(opts.rules.small,opts.rules.big)
  }
  $('shuffleInfo').hidden=!menu
  $('shuffleInfo').open=false
  $('corner').hidden=!menu || roaming
  $('sitOut').hidden=!menu || roaming || !state?.room || !!state.ledger.closed
  $('tour').hidden=!opts.tour
  $('prefs').hidden=!menu
  $('primary').hidden=!primary
  openTab($('viewTab'))
  showFov()
  // Keyboards have C for this. Phones have no quicker way.
  $('switchSeat').hidden=!menu || !touch.matches || !state || !!state.ledger.closed
  $('bombPractice').hidden=!menu || !!room
  $('buyRow').hidden=!opts.buy
  $('buy').disabled=!opts.buy
  $('buy').value=(buyIn/100).toFixed(2)
  $('legend').hidden=!menu && !opts.buy
  $('title').textContent=title
  $('desc').textContent=desc
  $('primary').textContent=primary
  $('link').hidden=!opts.share
  $('link').value=location.href
  career.prompt(opts.name || opts.login)
  $('nameRow').hidden=!opts.name
  $('name').required=!!opts.name
  $('name').value=name
  $('other').hidden=!opts.other
  $('other').textContent=opts.other||''
  $('other').onclick=opts.run||null
  $('form').onsubmit=e=>{
    e.preventDefault()
    if(opts.buy){
      const cents=Math.round(Number($('buy').value)*100)
      if(!validAmount(cents))return
      buyIn=cents
    }
    if(opts.name){
      name=$('name').value.trim()
      if(!name)return
      localStorage.setItem('nickname',name)
    }
    submit()
  }
  if(!dialog.open)dialog.showModal()
  if(opts.name)$('name').focus()
}
function rebuy(){
  modal('Buy back in','Choose a fresh stack for the next deal.','Buy in',()=>{
    send('rebuy',{buyIn})
    dialog.close()
  },{buy:true})
}
function practice(bomb=false,npcs=[]){
  room=''
  history.replaceState(null,'',location.pathname)
  dialog.close()
  send('practice',{token,name:'You',buyIn,bomb:bomb===true,npcs,catOff:!state?.room && !!state?.catOff})
}
$('close').onclick=()=>dialog.close()
dialog.onclose=()=>{
  if(!state && !touring && socket.readyState===1)practice()
  takeMouse()
}
$('seatMap').onclose=()=>takeMouse()
function invite(){
  if(room){
    const local=['127.0.0.1','localhost'].includes(location.hostname)
    modal('Invite friends',local?'This link works on this computer only. Host the game online to invite remote players.':'Anyone with this link can take an open seat. Up to eight players can join.', 'Copy invite link',async()=>{
      try{await navigator.clipboard.writeText(location.href);$('primary').textContent='Copied!'}
      catch{$('link').select();$('primary').textContent='Select and copy link'}
    },{share:true})
  }else{
    modal('Start a private table','Invite up to seven friends. Everyone chooses their own buy-in.','Create table',()=>send('create',{name,token,buyIn,rules:readRules()}),{name:true,buy:true,rules:defaults})
  }
}
$('invite').onclick=invite
// The ledger frees the cursor like the other menus, and gives it back.
function openLedger(){halt();freeMouse();ledger.open()}
$('openBook').onclick=openLedger
$('book').addEventListener('close',()=>takeMouse())
function freshPractice(bomb){
  const npcs=room || !state?[]:state.players.filter(p=>p?.npc).map(p=>p.npc)
  modal(bomb?'Practice PLO':'Practice Hold’em',bomb?'Four hole cards, two boards and two pinks per player. Use exactly two hole cards on each board.':'Play against '+(3+npcs.length)+' computer players at 10¢ / 20¢.', 'Start practice',()=>{setRoaming(false);practice(bomb,npcs)},{buy:true})
}
$('bombPractice').onclick=()=>freshPractice(true)
$('settings').onclick=()=>modal('Table menu',describeRules(state?.nextRules||state?.rules||defaults)+
  ((state?.nextRules||state?.rules||defaults).mode==='rotation'?'. Suited flops and ZYN trigger double-board PLO for 50¢ each.':'. The host chooses the game.'),roaming?state?'Return to seat':'Take a seat':'',()=>{
  dialog.close()
  sitDown()
},{other:room?'Leave for practice':'New practice hand',run:()=>freshPractice(false)})
function seatPlan(){
  const {players,you}=state,turn=inHand(state)?0:-1
  const mine=players[you].moving
  const closed=!!state.ledger.closed
  let open=0
  $('seatPlan').replaceChildren(el('div',undefined,'felt'),el('small','Fireplace','far'),el('small','Glass doors','side'))
  // The seats go evenly around an outline of the table, on the sides where they really are.
  players.forEach((p,i)=>{
    const [across,down]=[[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1],[1,0],[1,1]][i]
    const corner=across && down
    const reserved=!p && players.find(q=>q?.moving===i)
    const free=!p && !reserved && !closed
    if(free)open++
    const b=el('button',undefined,i===you?'mine':i===mine?'next':free?'free':'')
    b.type='button'
    b.append(el('span',p?p.name:reserved?reserved.name:'Open'))
    const note=i===you?'Your seat':i===mine?'Next hand':reserved?'Reserved':p && !p.online?'Away':p?.away?'In the house':''
    if(note)b.append(el('small',note))
    b.style.left=`calc(50% + ${across}*var(${corner?'--corner-x':'--end'}))`
    b.style.top=`calc(50% + ${down}*var(${corner?'--corner-y':'--side'}))`
    b.disabled=!free && !(i===mine && turn<0) && !(roaming && i===you)
    b.onclick=()=>{
      if(i!==you)send('seat',{to:i})
      $('seatMap').close()
      if(roaming)sitDown()
    }
    $('seatPlan').append(b)
  })
  $('seatTitle').textContent=roaming?'Choose a seat':'Switch seat'
  $('seatHint').textContent=!open?'Every other seat is taken right now.':roaming?
    turn<0?'Sit in your own seat, or tap an open one to take it.':'Sit in your own seat. If you tap an open one, you move there when the next hand is dealt.':
    turn<0?'Tap an open seat to move there now.':'Tap an open seat. You will move when the next hand is dealt.'
}
$('switchSeat').onclick=()=>{
  dialog.close()
  openSeats()
}
$('seatClose').onclick=()=>$('seatMap').close()
$('stay').onclick=()=>send('seat',{to:state.you})
function joinTable(){
  halt()
  send('tableInfo',{room})
  const savedSeat=localStorage.getItem(seatKey(room))
  modal('Take a seat','Choose your play stack.','Join table',()=>send('join',{room,name,token,buyIn}),{
    name:true,buy:true,tour:!touring,other:savedSeat?'Resume last seat':'',
    run:()=>{token=savedSeat;send('join',{room,name,token,buyIn,resume:true})}
  })
}
// Anyone with a table's link can see the house before choosing a name and a stack.
$('tour').onclick=()=>{
  touring=true
  dialog.close()
  $('mode').textContent='Private table'
  setRoaming(true)
}
function connect(){
  socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host)
  socket.onopen=()=>{
    poker.resetWalk()
    $('toast').textContent=''
    if(!room) practice()
    else if(sessionStorage.getItem(seatKey(room)))send('join',{room,name,token,buyIn,resume:true,away:roaming})
    else if(!touring)joinTable()
    // Someone who lost the connection while walking around is still walking.
    if(roaming && state)send('away',{away:true})
  }
  socket.onmessage=e=>{
    const g=JSON.parse(e.data)
    if(g.tableInfo){
      if(g.room===room && $('title').textContent==='Take a seat')$('desc').textContent=describeRules(g.tableInfo)
      return
    }
    if(g.sessionStats){ledger.stats(g.sessionStats);return}
    if(g.type==='emote'){ledger.refreshStats();showEmote(g)}
    if(['look','pose','emote'].includes(g.type)){
      poker.message(g)
      if(g.type==='look' && state?.players[g.seat]){
        syncDrink(g.seat,state.players[g.seat])
        renderer.shadowMap.needsUpdate=true
      }
      return
    }
    if(g.history){ledger.csv(g.history);return}
    if(g.notice){
      notice(g.notice)
      if(panel.open){showEffects(state);$('npcHint').textContent=g.notice}
      return
    }
    if(g.error){
      modal('Table unavailable',g.error,'Play practice',practice,{login:g.login})
      return
    }
    const created=!room && !!g.room
    if(created||!state)dialog.close()
    room=g.room
    if(created)history.replaceState(null,'','#'+room)
    show(g)
    if(created)invite()
  }
  socket.onclose=e=>{
    if(e.code===4002 || e.code===4003){
      $('toast').textContent=e.code===4002?'Signed out. Reload to sign in again.':'Open the configured game address.'
      $('actions').replaceChildren()
      return
    }
    if(e.code===4001 || e.code===4004){
      $('toast').textContent=e.code===4004?'This room has expired.':'Your seat is open in another tab.'
      $('actions').replaceChildren()
      return
    }
    $('toast').textContent='Reconnecting…'
    $('actions').replaceChildren()
    setTimeout(connect,1600)
  }
}
const panel=$('effects')
$('openEffects').onclick=()=>{
  if(!state || effects.paused)return
  halt()
  freeMouse()
  panel.showModal()
}
$('closeEffects').onclick=()=>panel.close()
panel.addEventListener('close',()=>takeMouse())
function watch(which){
  panel.close()
  overview=true
  document.body.classList.add('overview')
  $('reset').hidden=false
  $('reset').replaceChildren(roaming?'Back to the house':'Return to seat',el('kbd','Z'))
  effects.follow(which)
  setFov()
  draw()
}
$('kitchen').onclick=()=>watch('kitchen')
$('catView').onclick=()=>{
  if(state.cat)watch('cat')
  else {panel.close();send('visit')}
}
$('cutscene').onclick=()=>send('cutscene',{on:!!state.catOff})
function showEffects(g){
  $('openEffects').hidden=false
  const active=g.players.filter(p=>p?.npc)
  const ids=active.map(p=>p.npc)
  const status=$('effectStatus')
  status.hidden=!active.length
  const pledge=active.find(p=>p.npc==='steven')?.pledges?.at(-1)
  status.textContent='✦ Harmful · '+active.map(p=>p.name).join(' · ')
  if(pledge)status.append(el('div','Steven put down his '+pledge.item.toLowerCase()+' · '+money(pledge.amount)))
  $('catView').hidden=!g.cat && (!!g.room || !!g.ledger.closed || g.catOff)
  $('catView').textContent=g.cat?'Follow':'Preview'
  $('catView').disabled=!g.cat && roaming
  $('catHint').textContent=g.cat?'Exploring the house.':g.catOff?'Staying outside while the cutscene is off.':roaming?'Take a seat to let the cat in.':'The closest player opens the balcony door. Play pauses for 15 seconds.'
  // A private table gets one visit, so the setting has nothing left to change after it.
  $('cutsceneRow').hidden=!!g.ledger.closed || !!g.room && !!g.cat
  $('cutscene').setAttribute('aria-checked',!g.catOff)
  $('cutsceneHint').textContent=(g.catOff?'Off':'On')+(g.room?' for everyone. Any player can change it.':'. New practice hands keep this setting.')
  const restart=!g.room && inHand(g)
  const available=g.players.some((p,i)=>!p && !g.players.some(q=>q?.moving===i))
  const locked=g.ledger.closed || g.ledger.viewer!==0 || (g.room && inHand(g))
  $('npcHint').textContent=g.ledger.closed?'Session closed.':restart?
    'Adding or removing an NPC restarts this practice session.':
    'Only the host can change these seats between hands. NPCs use play credit and can change the deal.'
  $('opponents').replaceChildren()
  for(const {id,name,rule} of opponents){
    const row=el('div',undefined,'effect'),text=el('div',name)
    const on=ids.includes(id)
    text.append(el('small',rule))
    const button=el('button',on?'Remove':'Add',on?'active':'')
    button.disabled=!!locked || (!on && !available)
    button.setAttribute('aria-label',button.textContent+' '+name)
    button.onclick=()=>{
      button.disabled=true
      if(restart){
        setRoaming(false)
        practice(!!g.trigger,on?ids.filter(k=>k!==id):ids.concat(id))
      }
      else send('npc',{npc:id})
    }
    row.append(text,button)
    $('opponents').append(row)
  }
}
career.init().then(profile=>{
  if(profile){
    name=profile.nickname||name
    setProfile(profile)
  }
  connect()
})
