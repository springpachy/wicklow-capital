import * as T from 'three'
import {group,box,cyl,ring,ball,material,basic,pi,texture,plane} from './model.js'
import {matthew,limb} from './actors.js'
import {avatarSize} from './layout.js'
import {house,places} from './room.js'
import {solids} from './house.js'
import {join} from './sight.js'

const V=(...xyz)=>new T.Vector3(...xyz)
const counterX=.125
export function watchKitchen(camera){
  // Look from the kitchen straight through the serving hatch. Keep both
  // skillets in the picture on tall phones as well as landscape screens.
  const narrow=camera.aspect<1
  camera.position.set(-counterX+.09,1.75,narrow?4.39:5.22)
  camera.lookAt(-counterX,1.445,6.72)
}

function steaks(){
  const cut=new T.Shape()
  cut.moveTo(-.08,-.025)
  cut.bezierCurveTo(-.072,-.077,-.006,-.044,.034,-.052)
  cut.bezierCurveTo(.092,-.065,.106,.028,.058,.049)
  cut.bezierCurveTo(.02,.067,-.094,.044,-.08,-.025)
  const shape=new T.ExtrudeGeometry(cut,{depth:.026,bevelSize:.006,bevelThickness:.005,bevelSegments:2,curveSegments:7})
  const finish=texture(256,192,(c,w,h)=>{
    c.fillStyle='#b9552d';c.fillRect(0,0,w,h)
    for(let i=0;i<700;i++){
      c.fillStyle=i%2?'#ec915662':'#61231752'
      c.fillRect(Math.random()*w,Math.random()*h,5,3)
    }
    c.translate(w/2,h/2);c.rotate(.4)
    for(let i=-2;i<=2;i++){
      c.fillStyle='#542216'
      c.fillRect(i*39-4,-68,9,136)
    }
  })
  const {position,uv}=shape.attributes
  for(let i=0;i<uv.count;i++)uv.setXY(i,.5+position.getX(i)*4.9,.5+position.getY(i)*6.6)
  const seared=material(0xffffff,{map:finish,roughness:.52})
  shape.rotateX(-pi/2)
  shape.translate(0,-.013,0)
  return new T.Mesh(shape,[seared,material(0x81331b)])
}

export function buildKitchen(){
  // Local +Z faces the poker room. Stand on the dining side of the
  // existing stone counter, in the gap between the two stools.
  const stage=group(house,counterX,0,-4.085)
  solids.push([counterX-.385,counterX+.385,-4.29,-3.85])
  const cook=group(stage)
  cook.scale.setScalar(avatarSize)
  const pose=matthew(cook)
  const steel=material(0xd7d4cd,{metalness:.34,roughness:.23})
  const black=0x17191d,hot=basic(0xff481b)
  const top=group(stage,0,1.06,.59)
  box(top,black,0,.023,0,.865,.046,.444,.015)
  box(top,steel,0,.022,.22,.824,.036,.008)
  for(const x of [-.21,.21]){
    ring(top,hot,x,.048,0,.139,.007)
    for(const dx of [-.03,.03])ball(top,hot,x+dx,.025,.226,.006)
  }
  function skillet(x){
    const pan=group(top,x,.052,0)
    cyl(pan,black,0,.025,0,.162,.052,.187)
    ring(pan,steel,0,.051,0,.186,.005)
    const handle=group(pan)
    handle.rotation.y=x>0?2.52:-2.05
    box(handle,steel,0,.049,.217,.037,.019,.103,.004)
    box(handle,black,0,.054,.313,.054,.04,.166,.016)
    return pan
  }
  const meat=skillet(-.21),eggs=skillet(.21)
  const cut=steaks()
  const pieces=[]
  function stack(parent,x,y,z,n){
    for(let i=0;i<n;i++){
      const at=parent.position.clone()
      at.add(V(x+.016*Math.cos(i*3),y+i*.035,z+.01*Math.sin(i*2)))
      pieces.push(new T.Matrix4().makeRotationY(i*2.44).setPosition(at))
    }
  }
  stack(meat,-.066,.073,.046,3)
  stack(meat,.071,.073,.042,2)
  const flying=group(meat,0,.081,-.081)
  flying.add(cut)
  for(let i=0;i<4;i++){
    const a=.31+i*pi/2,x=.102*Math.cos(a),z=.102*Math.sin(a)
    ball(eggs,0xf2c88b,x,.056,z,.077,.006,.071)
    ball(eggs,0xfffbe7,x,.06,z,.075,.01,.069)
    ball(eggs,material(0xff9f00,{roughness:.23}),x,.069,z,.034,.024,.034)
    ball(eggs,basic(0xffffd3),x-.012,.089,z+.009,.005,.002,.004)
  }
  const pot=group(top,-.617,0,.029)
  cyl(pot,steel,0,.107,0,.135,.214)
  ring(pot,steel,0,.216,0,.136,.009)
  cyl(pot,0x381b12,0,.217,0,.129,.005)
  for(const s of [-1,1])box(pot,black,s*.154,.165,0,.051,.029,.077,.01)
  stack(pot,-.018,.231,.035,9)
  stack(pot,.024,.232,-.06,6)
  const pile=new T.InstancedMesh(cut.geometry,cut.material,pieces.length)
  pieces.forEach((at,i)=>pile.setMatrixAt(i,at))
  top.add(pile)
  const carton=group(top,.606,0,.036)
  box(carton,0xaa9472,0,.032,0,.279,.064,.205,.019)
  for(const x of [-.082,0,.082])for(const z of [-.044,.044]){
    ball(carton,0xffedce,x,.073,z,.036,.051,.036)
  }
  const vapor=texture(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32)
    g.addColorStop(0,'#fff2dd');g.addColorStop(1,'#fff2dd00')
    c.fillStyle=g;c.fillRect(0,0,64,64)
  })
  const steam=Array.from({length:10},()=>plane(top,basic(0xfff2dd,{map:vapor,transparent:true,depthWrite:false}),0,0,0,.113,.233))
  const tool=limb(stage,steel,.011)
  const blade=box(stage,steel,0,0,0,.088,.009,.102,.004)
  stage.traverse(o=>o.castShadow=false)
  join(top,[flying,eggs])
  join(eggs)
  // The hands meet the cookware, so scale their targets back up for the cook.
  const hand=V(),wrist=V(),tip=V(),grip=V(.392,1.184,.335).divideScalar(avatarSize)
  return (t,glance)=>{
    stage.visible=places.Kitchen.visible || places['Dining and living room'].visible
    if(!stage.visible)return
    // Toss with an initial push, then let gravity carry the steak back.
    const phase=t%3.4, flight=Math.min(1,phase/.55)
    const lift=4*flight*(1-flight)
    const push=Math.max(0,1-Math.abs(phase-.095)*5)
    const sweep=Math.sin(t*3.8)*(1-lift)
    hand.set(-.266+sweep*.06,1.326+.12*push,.315)
    tip.set(-.21+sweep*.031,1.177+push*.13,.509)
    pose(t,wrist.copy(hand).divideScalar(avatarSize),grip,lift,glance)
    tool(hand,tip)
    blade.position.copy(tip)
    blade.rotation.x=.217-push*.27
    flying.position.y=.089+lift*.368
    flying.position.x=sweep*.031
    flying.rotation.x=flight*2*pi
    eggs.rotation.z=.036*Math.sin(t*3.7)
    steam.forEach((p,i)=>{
      const f=(t*.72+i*.31)%1
      p.position.set((i%2?.201:-.201)+.055*Math.sin(i+t),.155+f*.372,.063*Math.sin(i*4+f*3))
      p.scale.setScalar(.56+f*1.28)
      p.material.opacity=.165*Math.sin(f*pi)
    })
  }
}

// Small inharmonic resonances make each utensil strike sound different.
// Browser audio starts on the first user gesture, like the existing chime.
export function cookware(audio,output=audio.destination){
  const master=audio.createGain()
  master.gain.value=0
  master.connect(output)
  const buffer=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate)
  const samples=buffer.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=(Math.random()-.5)*(Math.random()<.006?1:.068)
  const fry=audio.createBufferSource(),filter=audio.createBiquadFilter()
  fry.buffer=buffer;fry.loop=true
  filter.type='highpass';filter.frequency.value=3200
  fry.connect(filter).connect(master)
  fry.start()
  function strike(time,base){
    for(const ratio of [1,1.56,2.47,3.08,4.61]){
      const osc=audio.createOscillator(),gain=audio.createGain()
      osc.frequency.value=base*ratio
      gain.gain.setValueAtTime(.13/ratio,time)
      gain.gain.exponentialRampToValueAtTime(.00001,time+.68/Math.sqrt(ratio))
      osc.connect(gain).connect(master)
      osc.start(time);osc.stop(time+.7)
    }
  }
  let next=0,last
  return volume=>{
    const now=audio.currentTime
    if(last!==volume)master.gain.setTargetAtTime(volume,now,.025)
    last=volume
    if(volume && now>=next){
      strike(now,360+Math.random()*475)
      if(Math.random()<.65)strike(now+.112,580+Math.random()*302)
      next=now+1.65+Math.random()*3.4
    }
  }
}
