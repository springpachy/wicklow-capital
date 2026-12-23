import * as T from 'three'
import {scene} from './model.js'
import {slider} from './room.js'
import {seats,visitDuration,balcony} from './layout.js'
import {person} from './actors.js'
import {buildCat} from './cat.js'
import {buildKitchen,watchKitchen} from './kitchen.js'
import {patrol,trail,walkToDoor,roomOf} from './patrol.js'
import {DEN} from './sight.js'

const V=(...xyz)=>new T.Vector3(...xyz)
const smooth=(time,a,b)=>T.MathUtils.smoothstep(time,a,b)

export function roomEffects(){
  const kitchen=buildKitchen(),cat=buildCat(),opener=person(scene)
  const {body}=opener
  body.visible=cat.root.visible=false
  body.traverse(o=>o.castShadow=false)
  const catBounds=new T.Sphere(new T.Vector3(),.62)
  let event,route,epoch=0,watch='',paused=false,cameraRoom
  let glance=0
  const caption=document.getElementById('sceneNote')
  const title=document.getElementById('sceneTitle')
  const detail=document.getElementById('sceneDetail')
  const progress=document.getElementById('sceneTime')
  const setCaption=(a,b)=>{
    if(title.textContent!==a)title.textContent=a
    if(detail.textContent!==b)detail.textContent=b
  }
  function update(g){
    if(g.cat?.started!==event?.started){
      event=g.cat
      if(event)route=walkToDoor(event.seat)
    }
    epoch=performance.now()-(g.now-(event?.started??g.now))
    paused=!!event && g.now-event.started<visitDuration
    if(paused)watch=''
    document.body.classList.toggle('visiting',paused)
    if(paused){
      for(const d of document.querySelectorAll('dialog[open]'))d.close()
      setCaption('The Wicklow cat',g.cat.seat===g.you?'You’re on door duty':g.cat.name+' is on door duty')
    }
    caption.hidden=!paused && !watch
    progress.hidden=!paused
  }
  function follow(which){
    watch=which
    caption.hidden=!which
    progress.hidden=true
    if(which==='kitchen')setCaption('NMatthew','More meat. Still no seasoning.')
    if(which==='cat')setCaption('The Wicklow cat','On patrol')
  }
  function animate(camera,now){
    const t=(now-epoch)/1000
    cameraRoom=undefined
    glance=0
    cat.root.visible=!!event
    body.visible=paused
    slider.position.x=0
    if(event){
      let speed=0,distance=0,look=0
      if(t<11){
        const arrive=smooth(t,0,1.7),enter=smooth(t,6.1,9.75)
        distance=.68*arrive+1.09*enter
        speed=Math.min(1,4*(arrive*(1-arrive)+enter*(1-enter)))
        // The balcony floor is 45 mm below the room. Step over the track.
        const track=smooth(enter,.08,.39)
        cat.root.position.set(3.66-distance,-.045*(1-track)+.064*Math.sin(track*Math.PI),-.62)
        cat.root.rotation.y=-Math.PI/2
        look=.47*smooth(t,.9,2.2)-.39*smooth(t,5.4,6.5)+.23*smooth(t,8.9,10.3)
      }else{
        const elapsed=t-11
        const motion=patrol(elapsed,cat.root.position)
        speed=motion.speed
        const dir=trail.getTangentAt(motion.u)
        cat.root.rotation.y=T.MathUtils.lerp(-Math.PI/2,Math.atan2(dir.x,dir.z),smooth(elapsed,0,.7))
        distance=motion.distance+1.77
        look=.04+.27*(1-speed)*Math.cos(t-11)
        // The cat watches the meat and Matthew checks who is waiting for it.
        const p=cat.root.position
        const counter=p.z>4.18 && p.z<5.25 && p.x>-.18 && p.x<.26
        if(counter){
          const attention=smooth(p.z,4.18,4.56)*(1-smooth(p.x,0,.26))
          look=T.MathUtils.lerp(look,.58+.045*Math.cos(4*t),attention)
          glance=attention*(1-speed)
        }
        if(watch==='cat' && !paused){
          if(counter){
            camera.position.set(camera.aspect<1?-.57:-.95,.57,3.08)
            camera.lookAt(-.11,.83,5.47)
          }else{
            // Lead along the same path to keep the lens clear of door frames.
            const ahead=(motion.u+1.05/trail.getLength())%1
            trail.getPointAt(ahead,camera.position)
            const clearance=camera.position.distanceTo(p)
            camera.position.y=(camera.aspect<1?.84:.65)+.72*(1.05-clearance)
            camera.lookAt(p.x,.285,p.z)
          }
          cameraRoom=roomOf(camera.position)
          setCaption('The Wicklow cat',roomOf(p) || 'On patrol')
        }
      }
      cat.pose(t,distance,speed,look)
    }
    if(paused){
      cameraRoom=DEN
      const slide=smooth(t,4.7,6.1)-smooth(t,9.9,11.1)
      slider.position.x=slide
      const rise=smooth(t,0,.83)-smooth(t,14.22,15)
      const u=smooth(t,.65,4.65)-smooth(t,11.1,14.46)
      const dir=route.getTangentAt(u)
      body.position.copy(route.getPointAt(u))
      const reach=smooth(t,4,4.68)-smooth(t,11.1,11.65)
      body.position.z+=slide*.94
      const [x,z]=seats[event.seat]
      const seated=Math.atan2(-x,-z)
      const turn=Math.atan2(dir.x,dir.z)+(t>11?Math.PI:0)
      const angle=turn+(Math.PI/2-turn)*reach
      const delta=angle-seated
      body.rotation.y=seated+Math.atan2(Math.sin(delta),Math.cos(delta))*rise
      const step=Math.sin(route.getLength()*u*5.8)*Math.min(1,u*15,(1-u)*15)+.36*Math.sin(2*Math.PI*slide)
      const hand=V(-.268,.982,.115).lerp(V(-.17-.06*slide,1.025,.42),reach)
      opener.pose(step,rise,reach?[hand]:[])
      opener.head.rotation.x=.47*reach
      const seconds=Math.max(0,Math.ceil(visitDuration/1000-t))
      const countdown='Play paused · '+seconds+'s'
      if(progress.textContent!==countdown)progress.textContent=countdown
      progress.style.setProperty('--left',Math.max(0,1-t*1000/visitDuration))
      // Cut from the walk to the handle, then to a low lens by the threshold.
      const narrow=camera.aspect<1
      if(t<3.9 || t>11.65){
        const p=body.position
        // Frame the player at their seat, then pull back to show the walk.
        const close=1-smooth(u,.18,.61)
        camera.position.set(p.x*.48+.12,2.33,event.seat>=2 && event.seat<=6?1.47:-1.67)
        camera.position.lerp(V(p.x+1.1*Math.sin(seated),1.45,p.z+1.1*Math.cos(seated)),close)
        camera.lookAt(p.x,1.14+.35*rise*close,p.z)
      }else if(t<5.85 || t>10.55){
        camera.position.set(narrow?.43:.79,1.37,narrow?.93:.47)
        camera.lookAt(balcony[0]-.17,1.025,-.83)
      }else{
        const p=cat.root.position
        const clearance=smooth(t,7.5,9.5)
        camera.position.set(p.x-(narrow?.91:.75),.428+clearance*.164,p.z-.34-clearance*.18)
        camera.lookAt(p.x-.063,.295,p.z)
      }
    }else if(watch==='kitchen'){
      cameraRoom='Kitchen'
      watchKitchen(camera)
    }
    return paused || !!watch
  }
  function inView(frustum,seen){
    if(paused || watch)return true
    if(!event)return false
    patrol((performance.now()-epoch)/1000-11,catBounds.center)
    const room=roomOf(catBounds.center)
    return (!seen || !room || seen.has(room)) && frustum.intersectsSphere(catBounds)
  }
  return {update,animate,follow,inView,cook:t=>kitchen(t,glance),get paused(){return paused},get watching(){return watch},get cameraRoom(){return cameraRoom}}
}
