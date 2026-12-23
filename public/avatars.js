import * as T from 'three'
import {scene,group,box,ball,cyl,texture} from './model.js'
import {join} from './sight.js'
import {seats,tableOrigin,visitDuration,avatarSize,standingHip} from './layout.js'
import {tones,colors,hairColors,defaultLook} from './social.js'

const ink=0x211e2a, cream=0xffefd2, denim=0x313852
const pi=Math.PI
// Use the same hip position and facing for the chair and the start of door duty.
// The hips sit just far enough forward and high for the hands to rest on the felt.
export function seatPose(i){
  const [x,z]=seats[i],dx=x-Math.max(-.553,Math.min(.553,x))
  const direction=Math.atan2(dx,z)
  return {location:new T.Vector3(tableOrigin[0]+x+.231*Math.sin(direction),.606,
    tableOrigin[1]+z+.231*Math.cos(direction)),direction:direction+pi}
}
// Local +Z faces forward. The hip is the pivot for both poses.
function figure(parent,look){
  const [tone,jersey,dye,cut,hat,fit]=look
  const skin=tones[tone],shirt=colors[jersey],hair=hairColors[dye]
  const trim=jersey===7?denim:cream
  const root=group(parent),body=group(root),head=group(body,0,.655,.025)
  const parts=[],arms=[],legs=[]
  function bake(part,exclude=[]){
    join(part,exclude)
    parts.push(part)
  }
  // Soft square face, ears, highlights, brows and a curved smile.
  box(head,skin,0,0,0,.352,.364,.317,.142)
  for(const s of [-1,1]){
    ball(head,skin,.173*s,-.012,0,.037,.051,.032)
    ball(head,ink,.073*s,.001,.158,.016,.023,.009)
    ball(head,0xffffff,.073*s-.004,.009,.167,.004)
    box(head,hair,s*.073,.05,.157,.052,.012,.01,.005).rotation.z=-s*.11
  }
  ball(head,skin,0,-.031,.162,.019,.017,.022)
  for(let i=-3;i<=3;i++)ball(head,0x632e29,i*.01,-.078+.001*i*i,.153,.009,.005,.005)
  if(cut!==4){
    ball(head,hair,0,.135,-.013,.19,.103,.182)
    box(head,hair,0,.066,-.088,.369,.248,.176,.076)
    for(const side of [-1,1]){
      box(head,hair,side*.163,.069,.006,.044,.144,.175,.02)
      if(cut===2)ball(head,hair,side*.16,-.065,-.083,.08,.24,.119)
    }
    if(cut===0 || cut===2){
      ball(head,hair,-.057,.133,.102,.134,.063,.076).rotation.z=.27
      ball(head,hair,.108,.119,.097,.075,.051,.063).rotation.z=-.48
    }
    if(cut===1)for(let i=0;i<10;i++){
      const a=i*pi/5
      ball(head,hair,.146*Math.sin(a),.153+.017*Math.cos(3*a),.129*Math.cos(a),.071,.073,.07)
    }
    if(cut===3 && hat<3)ball(head,hair,0,.233,-.095,.096,.092,.103)
  }
  if(hat===1 || hat===2){
    for(const side of [-1,1]){
      if(hat===1){
        const rim=new T.Mesh(new T.TorusGeometry(.054,.006,6,24),new T.MeshStandardMaterial({color:ink}))
        rim.position.set(side*.074,.004,.177)
        head.add(rim)
      }else{
        box(head,ink,side*.074,.002,.178,.131,.084,.019,.009)
        box(head,0x596479,side*.074-.017,.004,.189,.009,.061,.003).rotation.z=-.48
      }
      box(head,ink,side*.151,.017,.092,.013,.011,.18).rotation.y=.24*side
    }
    box(head,ink,0,.012,.177,.052,.011,.012)
  }
  if(hat===3 || hat===4){
    ball(head,shirt,0,.16,0,.219,hat===3?.134:.181,.206)
    cyl(head,hat===3?shirt:trim,0,.125,0,.222,.06)
    if(hat===3)ball(head,shirt,0,.105,.175,.2,.018,.132)
    else ball(head,trim,0,.342,0,.047)
    box(head,trim,0,.181,.207,.046,.044,.009).rotation.z=.785
  }
  bake(head)
  cyl(body,skin,0,.479,0,.09,.136)
  box(body,shirt,0,.24,0,.438,.528,.294,.116)
  cyl(body,trim,0,.481,0,.127,.043,.114)
  cyl(body,shirt,0,.5,0,.11,.024)
  if(fit===0){
    box(body,trim,0,.231,.146,.012,.396,.009)
    for(let i=0;i<4;i++)ball(body,ink,.002,.111+i*.085,.153,.007)
    box(body,trim,-.099,.338,.146,.06,.06,.009).rotation.z=.785
  }else if(fit===1){
    for(const y of [.18,.253])box(body,trim,0,y,.012,.444,.043,.274,.021)
  }else{
    for(const s of [-1,1])box(body,trim,s*.087,.34,.142,.18,.032,.014).rotation.z=.37*s
  }
  bake(body,[head])
  for(const side of [-1,1]){
    const arm=group(body,side*.235,.395,0)
    const elbow=group(arm,0,-.263,0)
    const sleeve=fit===0?trim:shirt
    cyl(arm,sleeve,0,-.135,0,.073,.27,.09)
    ball(arm,sleeve,0,0,0,.09)
    if(fit===2)cyl(arm,trim,0,-.136,0,.084,.032)
    ball(elbow,sleeve,0,0,0,.073)
    cyl(elbow,sleeve,0,-.112,0,.054,.223,.073)
    cyl(elbow,shirt,0,-.213,0,.058,.038)
    ball(elbow,skin,0,-.277,0,.06,.078,.053)
    ball(elbow,skin,-side*.045,-.259,.028,.027,.044,.023)
    bake(elbow);bake(arm,[elbow])
    arms.push({side,arm,elbow})
    const leg=group(root,side*.109,0,0),knee=group(leg,0,-.409,0)
    cyl(leg,denim,0,-.201,0,.088,.41,.108)
    ball(leg,denim,0,0,0,.109)
    ball(knee,denim,0,0,0,.089)
    cyl(knee,denim,0,-.198,0,.066,.398,.089)
    box(knee,cream,0,-.42,.048,.159,.126,.277,.05)
    box(knee,shirt,0,-.446,.05,.161,.032,.28,.015)
    bake(knee);bake(leg,[knee])
    legs.push({side,leg,knee})
  }
  function pose(standing=0,step,emote=-1,t=0,reach=0){
    const beat=Math.sin(t*16),wave=Math.sin(t*11)
    const seated=1-standing
    head.rotation.set(seated*.11+.47*reach,0,0)
    body.rotation.x=seated*.065
    if(emote===2)head.rotation.x=-.22+.11*beat
    if(emote===4)head.rotation.z=.18
    if(emote===5)head.rotation.x=.2*wave
    // Ease table gestures in and out over the 2.4-second caption.
    const lift=emote>=6?Math.min(1,t*4,(2.4-t)*4):0
    const sweep=Math.sin(t*6)
    if(emote===6)head.rotation.x+=lift*(.24+.09*sweep)
    if(emote===8)head.rotation.z=-.18*lift
    if(emote===9)head.rotation.z=.21*lift*sweep
    if(emote===10){
      body.rotation.x-=lift*(.15+.06*sweep)
      head.rotation.x-=lift*(.13+.09*sweep)
    }
    if(emote===11)head.rotation.x-=lift*(.17+.12*sweep)
    for(const {side,leg,knee} of legs){
      leg.rotation.x=side*step-1.54*seated
      knee.rotation.x=.12+Math.max(0,-side*step)*.6+1.43*seated
    }
    for(const {side,arm,elbow} of arms){
      arm.rotation.set(-side*step*.75-.94*seated,0,side*.08)
      elbow.rotation.set(-.22-.46*seated,0,-side*.23*seated)
      if(reach && side===-1){
        // At full reach the palm is 42 cm forward and 17.5 cm below the shoulder
        // at avatarSize, which puts it on the balcony door's handle.
        arm.rotation.x=T.MathUtils.lerp(arm.rotation.x,-.729,reach)
        arm.rotation.z*=1-reach
        elbow.rotation.x=T.MathUtils.lerp(elbow.rotation.x,-.873,reach)
      }
      if(emote===0 && side===-1){
        arm.rotation.z=side*1.88
        elbow.rotation.set(-.14,0,side*(1.05+.39*wave))
      }else if(emote===1){
        arm.rotation.x=-.88
        elbow.rotation.set(-1.28,0,-side*(.65+.22*beat))
      }else if(emote===3){
        arm.rotation.z=side*(2.4+.1*wave)
        elbow.rotation.set(0,0,side*1.35)
      }else if(emote===4 && side===1){
        arm.rotation.x=-.95
        elbow.rotation.set(-1.98,0,-.62)
      }else if(emote===6){ // Push both cards away.
        arm.rotation.x-=lift*(.34+.23*sweep)
        elbow.rotation.x+=lift*(.29+.23*sweep)
        elbow.rotation.z-=side*.18*lift
      }else if(emote===8 && side===1){ // Wave it off.
        arm.rotation.x-=.48*lift
        elbow.rotation.x-=.77*lift
        elbow.rotation.z+=lift*(.19+.74*sweep)
      }else if(emote===9){ // Shrug with both hands up.
        arm.rotation.z+=side*lift*(.8+.13*sweep)
        elbow.rotation.x-=1.23*lift
        elbow.rotation.z+=side*.6*lift
      }else if(emote===10){ // Throw both arms up and cheer.
        arm.rotation.x+=.78*lift
        arm.rotation.z+=side*lift*(2.09+.32*sweep)
        elbow.rotation.x+=.38*lift
        elbow.rotation.z+=side*lift*(1.08-.18*sweep)
      }else if(emote===11 && side===-1){ // Pump one fist above the shoulder.
        arm.rotation.x-=lift*(1.15+.43*sweep)
        arm.rotation.z+=side*.52*lift
        elbow.rotation.x-=lift*(.62-.29*sweep)
      }
    }
  }
  function putDown(pledge,t){
    const {arm,elbow}=arms[1]
    const smooth=T.MathUtils.smoothstep
    const pocket=smooth(t,0,.25)-smooth(t,.26,.58)
    const forward=smooth(t,.27,.58)-smooth(t,.62,1)
    arm.rotation.x+=.94*pocket-.42*forward
    arm.rotation.z+=.33*pocket
    elbow.rotation.x+=.38*pocket-.21*forward
    head.rotation.y=.48*pocket
    head.rotation.x+=.45*pocket+.18*forward
    pledge.place(t,elbow)
  }
  return {root,pose,putDown,dispose(){
    root.removeFromParent()
    for(const part of parts)for(const child of part.children)if(child.isMesh)child.geometry.dispose()
  }}
}

// A separate small scene keeps the dressing room independent of table lighting.
export function portrait(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.setSize(400,320,false)
  const stage=new T.Scene(),camera=new T.OrthographicCamera(-.52,.52,.416,-.416,.01,10)
  const key=new T.DirectionalLight(0xfff0d6,2.1)
  key.position.set(2,4,3)
  stage.add(key,new T.HemisphereLight(0xfff8ee,0xd1c9fc,1.9))
  camera.position.set(0,.64,3)
  camera.lookAt(0,.565,0)
  let model
  return look=>{
    model?.dispose()
    model=figure(stage,look)
    model.pose(false,0)
    model.root.rotation.y=.15
    renderer.render(stage,camera)
  }
}

function label(text){
  const map=texture(512,128,c=>{
    c.fillStyle='#191921eb'
    c.beginPath();c.roundRect(1,1,510,126,55);c.fill()
    c.fillStyle='#ffe4ae'
    c.textAlign='center';c.textBaseline='middle'
    c.font='bold 56px system-ui'
    c.fillText(text,256,65,455)
  })
  const sprite=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false}))
  // Keep the text its full size, just above the tallest hat.
  sprite.scale.set(.64/avatarSize,.16/avatarSize,1)
  sprite.position.y=1.05+.08/avatarSize
  return sprite
}
function removeLabel(o){
  if(!o)return
  o.removeFromParent()
  o.material.map.dispose()
  o.material.dispose()
}

export function cast(draw){
  const actors=new Map()
  let you,room,previous=0
  function remove(i){
    const a=actors.get(i)
    if(!a)return
    removeLabel(a.nameplate)
    a.model.dispose()
    actors.delete(i)
  }
  function sync(g){
    if(room!==g.room)for(const i of actors.keys())remove(i)
    room=g.room
    you=g.you
    g.players.forEach((p,i)=>{
      const opening=g.cat?.seat===i && g.now-g.cat.started<visitDuration
      if(!p || !p.online && !opening){remove(i);return}
      const look=p.look||defaultLook(p.name)
      const key=JSON.stringify([p.name,look])
      let a=actors.get(i)
      if(a?.key!==key){
        remove(i)
        const model=figure(scene,look)
        model.root.scale.setScalar(avatarSize)
        const nameplate=label(p.name)
        model.root.add(nameplate)
        a={model,nameplate,key,phase:0,stride:0}
        actors.set(i,a)
      }
      Object.assign(a,seatPose(i))
      if(a.away!==p.away || !p.away)a.snap=true
      a.away=p.away
      a.target=p.pose
    })
  }
  function message(msg){
    const a=actors.get(msg.seat)
    if(!a)return
    if(msg.type==='pose')a.target=msg.pose
    if(msg.type==='emote'){
      a.time=performance.now()
      a.emote=msg.id
    }
    draw()
  }
  function animate(camera,overview,reduced,doorDuty,pledge,cardsOnly){
    const now=performance.now(),dt=Math.min(.08,(now-previous)/1000)
    previous=now
    let moving=false
    for(const [i,a] of actors){
      const {root,pose}=a.model
      if(doorDuty?.seat===i){
        const {position,yaw,rise,step,reach}=doorDuty
        root.visible=true
        root.position.copy(position)
        root.rotation.y=yaw
        a.nameplate.visible=false
        a.snap=true
        pose(rise,step,-1,0,reach)
        continue
      }
      const target=a.target
      if(a.away && !target){root.visible=false;continue}
      const dest=a.away?new T.Vector3(-target.x,standingHip,2.8-target.z):a.location
      const yaw=a.away?target.yaw+pi:a.direction
      const delta=dest.distanceTo(root.position)
      const turn=Math.atan2(Math.sin(yaw-root.rotation.y),Math.cos(yaw-root.rotation.y))
      const alpha=a.snap || reduced || delta>1?1:1-Math.exp(-dt*18)
      root.position.lerp(dest,alpha)
      root.rotation.y+=turn*alpha
      root.visible=(i!==you || overview) && camera.position.distanceTo(new T.Vector3(root.position.x, camera.position.y,root.position.z))>.34
      a.snap=false
      a.nameplate.visible=a.away
      if(a.away && !reduced){
        a.stride+=(Math.min(1,delta*9)-a.stride)*alpha
        a.phase+=dt*10
        if(delta>.002 || Math.abs(turn)>.005 || a.stride>.02)moving=true
      }
      const elapsed=(now-a.time)/1000
      if(elapsed>2.4)a.emote=-1
      if(a.emote>=0 && !reduced)moving=true
      pose(a.away,reduced?0:Math.sin(a.phase)*a.stride*.49,reduced?-1:a.emote,elapsed)
      if(pledge?.seat===i){
        const t=reduced?1:Math.min(1,(now-pledge.started)/1100)
        a.model.putDown(pledge,t)
        if(t<1)moving=true
      }
    }
    // Out of the picture, but still in step for when they come back.
    if(cardsOnly)for(const {model} of actors.values())model.root.visible=false
    return moving
  }
  return {sync,message,animate}
}
