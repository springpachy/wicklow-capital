import * as T from 'three'
import {group,box,ball,cyl,shadow,texture,plane,basic,pi,mesh,material} from './model.js'
import {join} from './sight.js'

const up=new T.Vector3(0,1,0)
export function limb(parent,color,width,end=width){
  const part=cyl(parent,color,0,0,0,width,1,end,12)
  const delta=new T.Vector3()
  return (a,b)=>{
    delta.subVectors(b,a)
    part.scale.y=delta.length()
    part.position.lerpVectors(a,b,.5)
    part.quaternion.setFromUnitVectors(up,delta.normalize())
  }
}

const V=(...xyz)=>new T.Vector3(...xyz)
export function person(parent){
  const body=group(parent),skin=0xc88259,hair=0x251815,shirt=0x284655
  const torso=group(body,0,.93,0)
  const head=group(torso,0,.716,.014)
  const trousers=0x1d2233
  ball(torso,trousers,0,0,0,.193,.135,.134)
  cyl(torso,shirt,0,.278,0,.172,.518,.225).scale.z=.65
  ball(torso,shirt,0,.502,0,.239,.082,.143)
  cyl(torso,skin,0,.574,0,.074,.14)
  ball(head,skin,0,.008,0,.139,.169,.136)
  ball(head,hair,0,.07,-.034,.149,.137,.137)
  for(const s of [-1,1]){
    ball(head,skin,.135*s,0,0,.027,.04,.025)
    ball(head,0xffedcf,.052*s,.018,.124,.022,.022,.011)
    ball(head,0x221319,.052*s,.018,.134,.012,.017,.007)
    ball(head,0xffffff,.052*s-.004,.025,.14,.004)
    ball(head,hair,.054*s,.054,.119,.034,.009,.012).rotation.z=-s*.14
    ball(head,hair,.123*s,.06,.052,.023,.052,.026)
  }
  ball(head,skin,0,-.01,.137,.019,.024,.022)
  ball(head,hair,0,-.057,.127,.035,.006,.006)
  cyl(head,shirt,0,.123,-.008,.157,.1,.13)
  ball(head,shirt,0,.08,.139,.147,.014,.103)
  ball(head,shirt,0,.169,0,.13,.045,.129)
  const limbs=[-1,1].map(s=>{
    const upper=limb(body,shirt,.076,.066), lower=limb(body,skin,.055,.036)
    const hand=ball(body,skin,0,0,0,.046,.062,.05)
    const thigh=limb(body,trousers,.094,.073), shin=limb(body,trousers,.076,.055)
    const shoe=box(body,0x322521,0,0,0,.135,.105,.254,.042)
    const knee=ball(body,trousers,0,0,0,.076)
    return (step,rise,wrist)=>{
      const swing=step*s
      const shoulder=V(s*.206,torso.position.y+.48,0)
      const elbow=V(s*.29,shoulder.y-.293,.05-swing*.1)
      const end=wrist || V(s*.268,shoulder.y-.55,.115-swing*.2)
      upper(shoulder,elbow);lower(elbow,end)
      hand.position.copy(end)
      const hip=V(s*.098,torso.position.y,0)
      knee.position.set(hip.x,.478+.039*Math.abs(swing),.38*(1-rise)+swing*.145)
      const ankle=V(hip.x,.09+.093*Math.max(0,swing),.35*(1-rise)+swing*.25)
      thigh(hip,knee.position);shin(knee.position,ankle)
      shoe.position.copy(ankle).add(V(0,-.032,.057))
    }
  })
  shadow(body,0,.01,0,.93,.66)
  function pose(step=0,rise=1,hands=[]){
    torso.position.y=.602+rise*.328-.023*Math.abs(step)
    limbs.forEach((update,i)=>update(step,rise,hands[i]))
  }
  pose()
  return {body,head,pose}
}

// NMatthew has his own proportions. Each arm is a shoulder-elbow-wrist
// chain. The hands follow the cookware and the elbows flare out to flex.
export function matthew(parent){
  const skin=0xe5a170,hair=0x17151c,ink=0x161925,gold=0xf0ad53
  function curve(p,m,r,...points){
    const path=new T.CatmullRomCurve3(points.map(x=>V(...x)))
    return mesh(p,new T.TubeGeometry(path,16,r,7),m)
  }
  const core=group(parent)
  shadow(core,0,.008,0,.92,.62)
  ball(core,ink,0,.94,0,.23,.162,.164)
  for(const s of [-1,1]){
    cyl(core,ink,s*.129,.48,0,.092,.884,.132)
    box(core,0xeee5d8,s*.129,.067,.044,.166,.123,.305,.049)
    box(core,ink,s*.129,.096,.067,.173,.089,.254,.04)
  }
  const vest=0x173e3b
  cyl(core,vest,0,1.206,0,.194,.504,.351).scale.z=.515
  cyl(core,skin,0,1.581,0,.153,.19,.107)
  ball(core,skin,0,1.498,.01,.348,.106,.162)
  for(const s of [-1,1]){
    ball(core,skin,.156*s,1.551,-.026,.172,.07,.116).rotation.z=-s*.32
    ball(core,vest,.143*s,1.394,.051,.196,.135,.163)
    // Carry a flat band of jersey over the entire shoulder, with the
    // neckline piping following exactly the same arc as its inner edge.
    const strap=new T.CatmullRomCurve3([
      V(s*.148,1.402,.205),V(s*.162,1.46,.206),V(s*.18,1.524,.168),
      V(s*.189,1.588,.102),V(s*.191,1.632,.002),V(s*.189,1.612,-.107),
      V(s*.174,1.549,-.158),V(s*.168,1.424,-.176),V(s*.167,1.365,-.105)
    ])
    const band=[],triangles=[]
    strap.getPoints(24).forEach((point,i)=>{
      for(const dx of [-.048,.048])band.push(point.x+dx,point.y,point.z)
      const n=2*i
      if(i)triangles.push(n-2,n-1,n,n,n-1,n+1)
    })
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(band,3))
    geo.setIndex(triangles)
    geo.computeVertexNormals()
    mesh(core,geo,material(vest,{side:T.DoubleSide}))
    mesh(core,new T.TubeGeometry(strap,24,.006,7),gold,-s*.046,0,0)
  }
  const logo=texture(768,256,c=>{
    c.fillStyle='#143333';c.fillRect(0,0,768,256)
    c.strokeStyle='#e2ab61';c.lineWidth=8;c.strokeRect(6,6,756,244)
    c.fillStyle='#fff6d9';c.textAlign='center';c.font='italic 900 123px Arial'
    c.fillText('NMatthew',384,155,708)
    c.fillStyle='#f7b55e';c.font='bold 37px Arial';c.fillText('W I C K L O W   ♠   G Y M',384,213)
  })
  box(core,vest,0,1.291,.188,.431,.307,.069,.034)
  plane(core,material(0xffffff,{map:logo}),0,1.35,.224,.39,.13)
  // Clean-cut jaw, side-parted black hair and a raised eyebrow.
  const head=group(parent,0,1.764,.056)
  ball(head,skin,0,.009,0,.159,.18,.153)
  box(head,skin,0,-.062,.021,.262,.202,.228,.076)
  ball(head,hair,0,.067,-.056,.17,.159,.145)
  const eyes=[]
  for(const s of [-1,1]){
    ball(head,skin,s*.153,-.015,0,.031,.048,.03)
    ball(head,0xc27b5a,s*.157,-.016,.024,.013,.026,.008)
    ball(head,hair,s*.14,.058,.013,.027,.089,.075)
    const eye=group(head,.059*s,.003,.14)
    eye.rotation.y=.26*s
    eyes.push(eye)
    ball(eye,0xfff6e7,0,0,0,.033,.019,.008)
    ball(eye,0x321d18,0,0,.004,.016,.018,.009)
    ball(eye,ink,0,-.002,.009,.01,.013,.006)
    ball(eye,basic(0xffffff),-.004,.005,.015,.004)
    curve(eye,hair,.004,[-.034,.003,0],[0,.017,.008],[.034,.005,0])
    const brow=group(head,s*.062,s===1?.055:.044,.132)
    brow.rotation.y=s*.31
    curve(brow,hair,.009,[-s*.037,-.008,0],[s*.009,.005,.004],[s*.039,-.001,-.008])
  }
  ball(head,skin,0,-.028,.142,.022,.026,.026)
  curve(head,0x68352c,.004,[-.039,-.079,.134],[.004,-.082,.138],[.043,-.069,.134])
  for(let i=0;i<4;i++){
    ball(head,hair,-.054-i*.016,.151-i*.015,.079-i*.024,.117,.062,.083).rotation.z=.33+i*.13
    ball(head,hair,.097+i*.009,.139-i*.01,.072-i*.02,.084,.058,.08).rotation.z=-.63
  }
  const arms=[-1,1].map(s=>{
    const shoulder=V(s*.329,1.447,.008)
    ball(core,skin,...shoulder,.151,.153,.156)
    const upper=group(parent),forearm=group(parent)
    // Layer the biceps over the triceps and taper the forearm to a gym wrap.
    cyl(upper,skin,0,.171,0,.092,.287,.082)
    ball(upper,skin,0,.174,-.047,.127,.182,.106)
    ball(upper,skin,0,.165,.057,.136,.177,.139)
    cyl(forearm,skin,0,.193,0,.083,.324,.052)
    ball(forearm,skin,0,.114,0,.101,.158,.103)
    cyl(forearm,ink,0,.296,0,.067,.074,.061)
    cyl(forearm,gold,0,.311,0,.065,.009)
    const elbow=ball(parent,skin,0,0,0,.094)
    const hand=group(parent)
    ball(hand,skin,0,0,0,.063,.065,.068)
    for(let i=0;i<4;i++)ball(hand,skin,(i-1.5)*.023,-.012,.045,.016,.038,.027)
    ball(hand,skin,-s*.047,.025,.024,.025,.026,.049).rotation.x=.55
    for(const bone of [upper,forearm,hand])join(bone)
    const axis=V(),bend=V(),alongArm=V(),forward=V(),cross=V(),basis=new T.Matrix4()
    return wrist=>{
      hand.position.copy(wrist)
      axis.subVectors(wrist,shoulder)
      const length=axis.length()
      axis.normalize()
      bend.set(s,-1.12,-.32)
      bend.addScaledVector(axis,-bend.dot(axis)).normalize()
      const along=(.34**2-.365**2+length**2)/(2*length)
      elbow.position.copy(shoulder).addScaledVector(axis,along)
        .addScaledVector(bend,Math.sqrt(Math.max(0,.34**2-along**2)))
      upper.position.copy(shoulder)
      alongArm.subVectors(elbow.position,shoulder).normalize()
      cross.crossVectors(alongArm,axis).normalize()
      forward.crossVectors(cross,alongArm)
      upper.quaternion.setFromRotationMatrix(basis.makeBasis(cross,alongArm,forward))
      forearm.position.copy(elbow.position)
      forearm.quaternion.setFromUnitVectors(up,axis.subVectors(wrist,elbow.position).normalize())
    }
  })
  join(core)
  join(head,eyes)
  for(const eye of eyes)join(eye)
  return (t,left,right,lift,glance)=>{
    arms[0](left);arms[1](right)
    head.rotation.set(.26-lift*.23+.03*Math.sin(3*t)+.32*glance,
      T.MathUtils.lerp(-.17+.22*Math.sin(t*1.2),-.04,glance),-.048*lift+.1*glance)
    for(const eye of eyes)eye.scale.y=1-.94*Math.pow(Math.max(0,Math.sin(t*1.7)),118)
  }
}

// Small objects on the felt represent Steven's current pledge.
export function collateral(parent){
  const display=group(parent,-.126,.003,-.145)
  const gold=0xdca74e
  const watch=group(display)
  box(watch,0x612d16,0,.006,0,.035,.011,.131,.005)
  cyl(watch,gold,0,.015,0,.032,.015)
  cyl(watch,0x102036,0,.023,0,.027,.003)
  for(let i=0;i<12;i++){
    const a=i*pi/6
    box(watch,gold,.022*Math.sin(a),.026,.022*Math.cos(a),.003,.002,.003)
  }
  for(const a of [.5,2.4])box(watch,gold,.008*Math.sin(a),.026,.008*Math.cos(a),.002,.002,.02).rotation.y=a
  const car=group(display)
  box(car,0xb42123,0,.025,0,.14,.037,.071,.012)
  box(car,0x252839,-.009,.047,0,.078,.034,.063,.014)
  box(car,0xb42123,-.009,.065,0,.062,.006,.062)
  for(const x of [-.044,.044])for(const z of [-.036,.036])
    cyl(car,0x141219,x,.017,z,.017,.011).rotation.x=pi/2
  const title=group(display)
  box(title,0xf6e9cb,0,.003,0,.121,.005,.084)
  for(let i=0;i<4;i++)box(title,0x5c473a,0,.006,i*.011-.023,.09,.001,.003)
  cyl(title,gold,.034,.008,.022,.014,.004)
  let previous,started
  return (pledges,number)=>{
    const item=pledges?.at(-1)?.item
    display.visible=!!item
    if(!item){previous=null;return}
    watch.visible=item==='Wristwatch'
    car.visible=item==='Car keys & title'
    title.visible=!watch.visible && !car.visible
    const key=number+'-'+pledges.length
    if(previous!==key){
      previous=key
      started=performance.now()
    }
    // Slide the pledge in over the rail and let it settle on the felt.
    return now=>{
      const t=T.MathUtils.clamp((now-started)/680,0,1)
      const drop=(1-t)**2
      display.position.set(-.126-.14*drop,.003+.12*drop+.093*Math.sin(pi*t),-.145+.41*drop)
      display.rotation.set(.36*drop,-.26+2.6*drop,.33*drop)
      return t<1
    }
  }
}
