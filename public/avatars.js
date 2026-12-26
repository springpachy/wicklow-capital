import * as T from 'three'
import {scene,group,mesh,box,ball,cyl,texture} from './model.js'
import {join} from './sight.js'
import {drinkModel,drinkHeights} from './drinks.js'
import {seats,tableOrigin,visitDuration,avatarSize,standingHip} from './layout.js'
import {tones,colors,hairColors,trims,pants,shoes,defaultLook,fullLook,drinkIndex} from './social.js'

const ink=0x211e2a, cream=0xffefd2, denim=0x313852, gold=0xe3b04b, white=0xf8f5ee
const pi=Math.PI
// Use the same hip position and facing for the chair and the start of door duty.
// The hips sit just far enough forward and high for the hands to rest on the felt.
export function seatPose(i){
  const [x,z]=seats[i],dx=x-Math.max(-.553,Math.min(.553,x))
  const direction=Math.atan2(dx,z)
  return {location:new T.Vector3(tableOrigin[0]+x+.231*Math.sin(direction),.597,
    tableOrigin[1]+z+.231*Math.cos(direction)),direction:direction+pi}
}
const blend=(a,b,amount)=>'#'+new T.Color(a).lerp(new T.Color(b),amount).getHexString()
// Local +Z faces forward. The hip is the pivot for both poses.
function figure(parent,look){
  const [tone,jersey,dye,cut,specs,fit,hat,beard,mouth,edge,legwear,footwear,extra]=fullLook(look)
  const skin=tones[tone],shirt=colors[jersey],hair=hairColors[dye]
  const trim=trims[edge]??(jersey===7 || jersey===9?denim:cream)
  const trousers=pants[legwear],shoe=shoes[footwear]
  // Visors and crowns are open on top. Other hats press the hair flat.
  const covered=hat>0 && hat!==4 && hat!==8
  const root=group(parent),body=group(root),head=group(body,0,.655,.025)
  const parts=[],arms=[],legs=[]
  function bake(part,exclude=[]){
    join(part,exclude)
    parts.push(part)
  }
  // Soft square face, ears, highlights, brows and a curved smile.
  box(head,skin,0,0,0,.34,.36,.317,.13)
  for(const s of [-1,1]){
    ball(head,skin,.168*s,-.012,0,.031,.047,.026)
    ball(head,ink,.073*s,.001,.158,.016,.023,.009)
    ball(head,0xffffff,.073*s-.004,.009,.167,.004)
    box(head,hair,s*.073,.05,.157,.052,.012,.01,.005).rotation.z=-s*.11
  }
  ball(head,skin,0,-.031,.162,.019,.017,.022)
  // A beard sits proud of the chin, so the mouth moves out with it.
  const lips=beard===4?.168:beard===1?.163:.156,lip=beard===4?0xd08274:0x632e29
  if(mouth===3){
    box(head,lip,0,-.083,lips-.002,.086,.036,.016,.007)
    box(head,white,0,-.077,lips+.002,.07,.014,.013,.004)
  }else for(let i=-3;i<=3;i++){
    const curve=mouth===1?0:mouth===2?.0014*i+.0004*i*i:.001*i*i
    ball(head,lip,i*.01,-.078+curve,lips,.009,.005,.005)
  }
  if(beard){
    const whiskers=beard===1?blend(skin,hair,.5):hair
    const thin=beard===1?.6:1
    for(const s of [-1,1])ball(head,whiskers,s*.029,-.057,.158,.034,.012*thin,.012*thin).rotation.z=-s*.2
    if(beard===3)box(head,whiskers,0,-.133,.144,.088,.07,.05,.022)
    if(beard===1 || beard===4){
      const full=beard===4?.012:0
      box(head,whiskers,0,-.108,0,.346+full,.18+full,.322+full,.08)
      for(const s of [-1,1])box(head,whiskers,s*.16,-.035,.035,.024+full,.13,.075,.011)
    }
  }
  if(cut!==4){
    const base=cut===8?blend(skin,hair,.45):hair
    ball(head,base,0,cut===8?.118:.135,-.013,.187,.095,.18)
    box(head,base,0,.066,-.082,.36,.24,.17,.066)
    for(const side of [-1,1]){
      box(head,base,side*.158,.069,.006,.044,.144,.175,.02)
      if(cut===2)ball(head,hair,side*.156,-.06,-.083,.06,.225,.098)
    }
    if(cut===0 || cut===2){
      ball(head,hair,-.057,.137,.104,.124,.047,.062).rotation.z=.27
      ball(head,hair,.108,.123,.099,.07,.041,.053).rotation.z=-.48
    }
    if(cut===1)for(let i=0;i<10;i++){
      const a=i*pi/5
      ball(head,hair,.146*Math.sin(a),.153+.017*Math.cos(3*a),.129*Math.cos(a),.059,.061,.058)
    }
    if(cut===3 && !covered)ball(head,hair,0,.235,-.09,.08,.074,.083)
    if(cut===5){
      if(!hat)ball(head,hair,0,.178,-.035,.25,.158,.222)
      for(const side of [-1,1])ball(head,hair,side*.165,.055,-.07,.075,.105,.12)
      ball(head,hair,0,.04,-.15,.18,.125,.09)
    }
    if(cut===6){
      ball(head,hair,.03,.135,.095,.14,.042,.068).rotation.z=-.2
      ball(head,trim,.12,.075,-.165,.04,.036,.034)
      ball(head,hair,.185,-.05,-.155,.06,.165,.055).rotation.z=.16
    }
    if(cut===7){
      for(let i=0;i<9;i++){
        const a=(i-4)*.5
        ball(head,hair,.187*Math.sin(a),-.04-.02*(i%2),-.045-.135*Math.cos(a),.029,.175,.031)
      }
      for(const x of [-.11,-.04,.04,.11])ball(head,hair,x,.135,.108,.037,.052,.052)
    }
    if(cut===8 && !hat)for(let i=0;i<6;i++){
      const a=i*.36-.75
      ball(head,hair,0,.12+.135*Math.cos(a),-.01-.2*Math.sin(a),.027,.068,.05).rotation.x=-a
    }
    if(cut===9){
      ball(head,hair,0,.137,.1,.158,.042,.062)
      if(!covered)for(let i=0;i<4;i++)ball(head,hair,-.105+i*.07,.192+.011*i,.072,.056,.058+.004*i,.1).rotation.z=-.35
    }
    if(cut===10){
      box(head,hair,0,.118,.13,.33,.07,.062,.028)
      box(head,hair,0,-.02,-.12,.36,.3,.11,.05)
      for(const side of [-1,1])box(head,hair,side*.172,-.02,-.035,.052,.3,.205,.024)
    }
  }
  if(specs){
    const frame=specs===4?gold:ink
    for(const side of [-1,1]){
      if(specs===1){
        const rim=new T.Mesh(new T.TorusGeometry(.054,.006,6,24),new T.MeshStandardMaterial({color:ink}))
        rim.position.set(side*.074,.004,.177)
        head.add(rim)
      }else if(specs===3){
        for(const s of [-1,1]){
          box(head,ink,side*.074,.004+s*.04,.176,.112,.011,.012)
          box(head,ink,side*.074+s*.051,.004,.176,.011,.09,.012)
        }
      }else if(specs===4){
        ball(head,gold,side*.074,-.005,.174,.063,.052,.008)
        ball(head,0x5b3a24,side*.074,-.005,.178,.057,.046,.008)
        box(head,gold,0,.031,.176,.06,.007,.008)
      }else{
        box(head,ink,side*.074,.002,.178,.131,.084,.019,.009)
        box(head,0x596479,side*.074-.017,.004,.189,.009,.061,.003).rotation.z=-.48
      }
      box(head,frame,side*.151,.017,.092,.013,.011,.18).rotation.y=.24*side
    }
    box(head,frame,0,.012,.177,.052,.011,.012)
  }
  if(hat>=1 && hat<=3){
    ball(head,shirt,0,.16,0,.219,hat===2?.17:.124,.206)
    cyl(head,hat===2?trim:shirt,0,.125,0,.222,.06)
    if(hat===1)ball(head,shirt,0,.105,.175,.2,.018,.132)
    if(hat===2)ball(head,trim,0,.335,0,.039)
    if(hat===3)ball(head,shirt,0,.105,-.175,.2,.018,.132)
    else box(head,trim,0,.181,.207,.046,.044,.009).rotation.z=.785
  }
  if(hat===4){ // An old card dealer's eyeshade.
    cyl(head,ink,0,.12,0,.215,.05)
    ball(head,0x2c8a58,0,.105,.17,.212,.016,.155)
  }
  if(hat===5){
    const felt=0x8d5e36
    ball(head,felt,0,.125,0,.335,.02,.27)
    for(const side of [-1,1])ball(head,felt,side*.275,.153,0,.075,.017,.2).rotation.z=side*.6
    cyl(head,felt,0,.2,0,.212,.17,.175)
    for(const side of [-1,1])ball(head,felt,side*.075,.285,0,.1,.05,.165)
    cyl(head,ink,0,.15,0,.216,.034,.213)
  }
  if(hat===6){
    const felt=0x3a3742
    cyl(head,felt,0,.122,0,.285,.018,.275)
    cyl(head,felt,0,.205,0,.212,.16,.172)
    for(const side of [-1,1])ball(head,felt,side*.07,.283,-.01,.1,.036,.16)
    cyl(head,trim,0,.155,0,.216,.045,.206)
  }
  if(hat===7){
    cyl(head,shirt,0,.115,0,.285,.075,.218)
    cyl(head,shirt,0,.205,0,.219,.13,.185)
    cyl(head,trim,0,.158,0,.223,.02)
  }
  if(hat===8){
    cyl(head,gold,0,.17,0,.2,.07,.206)
    for(let i=0;i<8;i++){
      const a=i*pi/4,x=.194*Math.sin(a),z=.194*Math.cos(a)
      cyl(head,gold,x,.24,z,.05,.085,.004,8)
      ball(head,i%2?0xb5382f:0x3d66ad,1.04*x,.172,1.04*z,.016,.016,.016)
    }
  }
  if(extra===1){
    const band=mesh(head,new T.TorusGeometry(.193,.014,8,28,pi),ink,0,.005,-.005)
    band.scale.y=1.29
    for(const side of [-1,1]){
      cyl(head,ink,side*.195,-.012,0,.06,.045).rotation.z=pi/2
      cyl(head,trim,side*.219,-.012,0,.042,.008).rotation.z=pi/2
    }
  }
  if(extra===3)for(const side of [-1,1])ball(head,gold,side*.194,-.054,.006,.013)
  bake(head)
  cyl(body,skin,0,.479,0,.08,.136)
  box(body,shirt,0,.24,0,.41,.52,.25,.075)
  const collar=fit===4?white:trim
  cyl(body,collar,0,.481,0,.115,.043,.102)
  cyl(body,fit===4?white:fit>=5?skin:shirt,0,.5,0,.098,.024)
  if(fit===0){
    box(body,trim,0,.231,.124,.012,.396,.009)
    for(let i=0;i<4;i++)ball(body,ink,.002,.111+i*.085,.131,.007)
    box(body,trim,-.099,.338,.124,.06,.06,.009).rotation.z=.785
  }else if(fit===1){
    for(const y of [.18,.253])box(body,trim,0,y,0,.416,.043,.256,.021)
  }else if(fit===2){
    for(const s of [-1,1])box(body,trim,s*.087,.34,.12,.18,.032,.014).rotation.z=.37*s
  }else if(fit===3){
    const fold=blend(shirt,ink,.22)
    ball(body,shirt,0,.475,-.095,.165,.085,.08)
    ball(body,fold,0,.505,-.075,.12,.05,.06)
    box(body,fold,0,.125,.12,.25,.13,.022,.01)
    box(body,shirt,0,.13,.125,.232,.118,.022,.01)
    for(const s of [-1,1]){
      box(body,trim,s*.042,.395,.127,.01,.13,.01)
      ball(body,trim,s*.042,.328,.128,.009,.014,.009)
    }
  }else if(fit===4){
    const lapel=blend(shirt,ink,.35),tie=edge?trim:0x9c2338
    box(body,white,0,.375,.119,.12,.23,.014)
    box(body,tie,0,.448,.127,.036,.032,.014,.006)
    box(body,tie,0,.35,.125,.03,.18,.012)
    for(const s of [-1,1])box(body,lapel,s*.062,.36,.126,.046,.25,.014).rotation.z=-s*.26
    box(body,lapel,0,.12,.124,.006,.24,.006)
    for(const y of [.13,.2])ball(body,ink,.02,y,.128,.009)
    box(body,trim,.13,.375,.124,.05,.026,.008)
  }else if(fit===5){
    box(body,trim,0,.29,.122,.41,.05,.008)
  }else{
    const leaf=blend(shirt,ink,.3)
    for(const [x,y,flower] of [[-.13,.4,1],[.12,.36,0],[-.06,.29,0],[.07,.23,1],[-.13,.17,0],[.14,.12,0],[-.05,.09,1],[.15,.27,1]]){
      if(flower){
        for(let i=0;i<5;i++){
          cyl(body,trim,x+.018*Math.sin(i*1.257),y+.018*Math.cos(i*1.257),.124,.013,.008,.013,8).rotation.x=pi/2
        }
        cyl(body,gold,x,y,.127,.008,.008,.008,8).rotation.x=pi/2
      }else for(const s of [-1,1])ball(body,leaf,x+s*.013,y,.122,.012,.034,.006).rotation.z=-s*.6
    }
    for(const s of [-1,1])box(body,shirt,s*.05,.447,.122,.075,.045,.016,.007).rotation.z=s*.5
    for(let i=0;i<4;i++)ball(body,white,0,.09+i*.09,.126,.007)
  }
  if(extra===2){
    mesh(body,new T.TorusGeometry(.09,.008,6,24,pi),gold,0,.445,.139).rotation.z=pi
    ball(body,gold,0,.342,.141,.021,.021,.008)
  }
  if(extra===4){
    cyl(body,trim,0,.49,.005,.145,.075,.125)
    box(body,trim,.075,.36,.142,.07,.24,.03,.012)
    box(body,blend(shirt,ink,.15),.075,.265,.143,.072,.022,.031)
  }
  bake(body,[head])
  for(const side of [-1,1]){
    const arm=group(body,side*.235,.395,0)
    const elbow=group(arm,0,-.263,0)
    const sleeve=fit===0?trim:shirt,lower=fit>=5?skin:sleeve
    cyl(arm,sleeve,0,-.135,0,.062,.27,.076)
    ball(arm,sleeve,0,0,0,.076)
    if(fit===2)cyl(arm,trim,0,-.136,0,.072,.032)
    ball(elbow,lower,0,0,0,.062)
    cyl(elbow,lower,0,-.112,0,.047,.223,.062)
    if(fit<5)cyl(elbow,fit===4?white:shirt,0,-.213,0,.051,.038)
    else cyl(arm,fit===5?trim:shirt,0,-.225,0,.072,.03,.073)
    ball(elbow,skin,0,-.277,0,.05,.074,.042)
    ball(elbow,skin,-side*.038,-.259,.022,.021,.041,.018)
    bake(elbow);bake(arm,[elbow])
    arms.push({side,arm,elbow})
    const leg=group(root,side*.109,0,0),knee=group(leg,0,-.409,0)
    cyl(leg,trousers,0,-.201,0,.077,.41,.096)
    ball(leg,trousers,0,0,0,.096)
    ball(knee,trousers,0,0,0,.078)
    cyl(knee,trousers,0,-.198,0,.058,.398,.078)
    box(knee,shoe,0,-.42,.048,.148,.118,.272,.036)
    box(knee,shirt,0,-.446,.05,.15,.032,.275,.015)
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
// It draws out of sight and copies each picture to where it belongs.
export function portrait(canvas){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
  const size=new T.Vector2()
  let queue=[],frame=0
  const stage=new T.Scene(),camera=new T.OrthographicCamera()
  const key=new T.DirectionalLight(0xfff0d6,2.1)
  key.position.set(2,4,3)
  stage.add(key,new T.HemisphereLight(0xfff8ee,0xd1c9fc,1.9))
  // Draws a look with its middle at height y, at least wide by high from there to each edge.
  function draw(onto,look,y,wide,high,turn,drink=false){
    const {width,height}=onto
    renderer.getSize(size)
    if(size.x!==width || size.y!==height)renderer.setSize(width,height,false)
    const aspect=width/height,tall=Math.max(high,wide/aspect)
    Object.assign(camera,{left:-tall*aspect,right:tall*aspect,top:tall,bottom:-tall,near:.01,far:10})
    const lift=look[drinkIndex]===2?1.52:.88
    camera.position.set(0,y+(drink?lift:.075),3)
    camera.lookAt(0,y,0)
    camera.updateProjectionMatrix()
    if(drink){
      const item=drinkModel(look[drinkIndex])
      item.rotation.y=turn
      stage.add(item)
      renderer.render(stage,camera)
      item.removeFromParent()
    }else{
      const model=figure(stage,look)
      model.pose(1,0)
      model.root.rotation.y=turn
      renderer.render(stage,camera)
      model.dispose()
    }
    const c=onto.getContext('2d')
    c.clearRect(0,0,width,height)
    c.drawImage(renderer.domElement,0,0)
  }
  function next(){
    frame=0
    const job=queue.shift()
    if(!job)return
    job()
    frame=requestAnimationFrame(next)
  }
  return {
    // Clothes show the whole figure. Everything else is closer up.
    show(look,whole,drink){
      const sharp=Math.min(2,devicePixelRatio)
      const width=Math.round(canvas.clientWidth*sharp),height=Math.round(canvas.clientHeight*sharp)
      if(!width || !height)return
      canvas.width=width;canvas.height=height
      if(drink)drawDrink(canvas,look)
      else if(whole)draw(canvas,look,.07,.42,1.02,.3)
      // A tall frame shows more below the head, not more space above it.
      else draw(canvas,look,Math.min(.63,1.07-.4*height/width),.4,.44,.15)
    },
    // Small pictures of one part, each [look, canvas], framed as [y, size]. One
    // is drawn per frame, so opening a part never stalls the page.
    tiles(pictures,[y,size]=[],drink=false){
      queue=pictures.map(([look,tile])=>()=>drink?drawDrink(tile,look):draw(tile,look,y,size,size,.15))
      if(!frame)frame=requestAnimationFrame(next)
    }
  }
  function drawDrink(onto,look){
    const id=look[drinkIndex]
    const height=drinkHeights[id]
    draw(onto,look,height/2,.071,Math.max(.07,height*.64),-.12,true)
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
      const key=JSON.stringify([p.name,look.slice(0,drinkIndex)])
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
