import * as T from 'three'
import {slider} from './room.js'
import {visitDuration,balcony,avatarSize,standingHip} from './layout.js'
import {seatPose} from './avatars.js'
import {buildCat} from './cat.js'
import {buildKitchen,watchKitchen} from './kitchen.js'
import {patrol,trail,walkToDoor,roomOf} from './patrol.js'
import {DEN} from './sight.js'

const smooth=(time,a,b)=>T.MathUtils.smoothstep(time,a,b)

export function roomEffects(){
  const kitchen=buildKitchen(),cat=buildCat()
  cat.root.visible=false
  const catBounds=new T.Sphere(new T.Vector3(),.62)
  let event,route,epoch=0,watch='',paused=false,cameraRoom,doorDuty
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
    if(which==='kitchen')setCaption('Matthew','More meat. Still no seasoning.')
    if(which==='cat')setCaption('The Wicklow cat','On patrol')
  }
  function animate(camera,now){
    const t=(now-epoch)/1000
    cameraRoom=undefined
    glance=0
    cat.root.visible=!!event
    doorDuty=undefined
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
      const atSeat=t<.9 || t>14.1
      const u=smooth(t,.9,4.65)-smooth(t,11.1,14.1)
      const dir=route.getTangentAt(u)
      const reach=smooth(t,4,4.68)-smooth(t,11.1,11.65)
      const {location,direction:seated}=seatPose(event.seat)
      const seatHip=location.y
      const p=atSeat?location:route.getPointAt(u)
      p.z+=slide
      p.y=T.MathUtils.lerp(seatHip,standingHip,rise)
      const turn=Math.atan2(dir.x,dir.z)+(t>11?Math.PI:0)
      const yaw=atSeat?seated:turn+(Math.PI/2-turn)*reach
      const step=.47*Math.sin(route.getLength()*u*5.8)*Math.min(1,u*15,(1-u)*15)+.18*Math.sin(2*Math.PI*slide)
      doorDuty={seat:event.seat,position:p,yaw,rise,step,reach}
      const seconds=Math.max(0,Math.ceil(visitDuration/1000-t))
      const countdown='Play paused · '+seconds+'s'
      if(progress.textContent!==countdown)progress.textContent=countdown
      progress.style.setProperty('--left',Math.max(0,1-t*1000/visitDuration))
      // Cut from the walk to the handle, then to a low lens by the threshold.
      const narrow=camera.aspect<1
      if(atSeat){
        camera.position.set(p.x+1.1*Math.sin(seated),1.45,p.z+1.1*Math.cos(seated))
        camera.lookAt(p.x,p.y+.67*avatarSize,p.z)
      }else if(t<3.9 || t>11.65){
        if(event.seat>=2 && event.seat<=6)camera.position.set(p.x*.64+.12,2.35,1.47)
        else camera.position.set(.42,2.22,-1.89)
        camera.lookAt(p.x,1.15,p.z)
      }else if(t<5.85 || t>10.55){
        // Film from the aisle, clear of the player at the window end.
        camera.position.set(1.48,1.27,1.36+slide*.52)
        camera.lookAt(balcony[0]-.19,1.18,-.87+slide*.45)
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
  return {update,animate,follow,inView,cook:t=>kitchen(t,glance),get doorDuty(){return doorDuty},
    get paused(){return paused},get watching(){return watch},get cameraRoom(){return cameraRoom}}
}
