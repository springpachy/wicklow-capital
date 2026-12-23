import * as T from 'three'
import {group,ball,shadow,material,basic,mesh,pi} from './model.js'
import {limb} from './actors.js'

const white=0xfffaf0, charcoal=0x322c2a
const V=(...xyz)=>new T.Vector3(...xyz)

// Paint directly in local space so the split saddle and the blaze continue
// over the curved surfaces. The two flanks have different amounts of white.
function fur(parent,x,y,z,w,h,d,mask){
  const geo=new T.SphereGeometry(1,112,72),pos=geo.attributes.position
  const colors=[],color=new T.Color()
  for(let i=0;i<pos.count;i++){
    const X=pos.getX(i),Y=pos.getY(i),Z=pos.getZ(i)
    // A repeatable pattern for the same coat on every client.
    const strand=43758.5453*Math.sin(151.21*X+535.9*Y+84.4*Z)
    const noise=strand-Math.floor(strand)-.5
    const tabby=mask(X,Y,Z,noise*.05)
    color.set(tabby==null?white:tabby>.4?0x362f2c:tabby>-.2?0x544841:0x786a5c)
    color.multiplyScalar(1+noise*(tabby==null?.087:.52))
    colors.push(color.r,color.g,color.b)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const p=mesh(parent,geo,material(0xffffff,{vertexColors:true}),x,y,z)
  p.scale.set(w,h,d)
  return p
}

export function buildCat(){
  const root=group(),body=group(root,0,.233,0)
  const head=group(body,0,.086,.216)
  shadow(root,0,.008,0,.38,.81)
  fur(body,0,0,0,.104,.112,.237,(x,y,z,n)=>{
    const split=Math.abs(z-.05-.1*y+.04*x)<.059+n
    const edge=x>0?.17+.26*Math.cos(6*z):-.12+.32*Math.sin(11*z)
    if(y>edge+n && !split && z<.67+n && z>-.87+n)
      return Math.sin(z*48+Math.cos(y*6+x*2)*1.8+Math.sin(16*z+2*x)*1.4+9*n)
  })
  ball(body,white,0,.015,.149,.088,.106,.086)
  ball(body,white,0,.053,.178,.073,.092,.07)
  fur(head,0,0,0,.092,.084,.083,(x,y,z,n)=>{
    const blaze=z>.37+.085*Math.cos(x*11) && Math.abs(x)<.315-.19*y+n
    if(!blaze && y>-.295+.12*Math.cos(x*5)+n)
      return y>.33?Math.cos(x*23+Math.sin(4*y)*1.4+7*n):Math.sin(y*27+4*Math.abs(x)+9*n)
  })
  const eyes=[],ears=[]
  for(const s of [-1,1]){
    const ear=group(head,.054*s,.05,-.007)
    ear.rotation.z=-s*.27
    ears.push(ear)
    const geo=new T.ConeGeometry(.043,.094,10)
    const point=mesh(ear,geo,charcoal,0,.032,0)
    point.scale.z=.66
    const inner=new T.BufferGeometry()
    inner.setAttribute('position',new T.Float32BufferAttribute([-.025,0,.025,.025,0,.025,0,.061,.007],3))
    mesh(ear,inner,material(0xc08a81,{side:T.DoubleSide}))
    const eye=group(head,.038*s,.009,.071)
    eye.rotation.y=s*.38
    eyes.push(eye)
    ball(eye,0x1d1915,0,0,0,.019,.017,.009)
    ball(eye,0xdbca74,0,0,.002,.016,.014,.009)
    ball(eye,0x130f0c,0,0,.008,.006,.013,.004)
    ball(eye,basic(0xfffafa),-.005,.006,.011,.0029)
    ball(head,white,s*.017,-.025,.075,.028,.023,.024)
    for(let j=-1;j<=1;j++){
      const line=new T.QuadraticBezierCurve3(V(s*.026,-.023+j*.006,.095),
        V(s*.078,-.01+j*.017,.12),V(s*.124,-.043+j*.024,.104))
      mesh(head,new T.TubeGeometry(line,7,.00061,3),0xfff7e3)
    }
  }
  ball(head,white,0,-.045,.065,.03,.018,.024)
  ball(head,white,0,-.007,.079,.019,.026,.021)
  const nose=mesh(head,new T.ConeGeometry(.012,.014,3),0x955657,0,-.012,.1)
  nose.rotation.x=pi
  ball(head,0x442626,0,-.024,.098,.0012,.006,.001)
  const legs=[]
  for(const s of [-1,1])for(const front of [false,true]){
    const z=front?.139:-.146, x=s*.055
    const hip=ball(body,white,x,-.043,z,.043,.069,front?.044:.059)
    const upper=limb(root,!front && s===1?charcoal:white,.034,.023)
    const lower=limb(root,white,.023,.017)
    const paw=group(root)
    ball(paw,white,0,0,0,.025,.019,.031)
    for(const j of [-1,0,1])ball(paw,white,j*.014,-.005,.021-j*j*.004,.011,.014,.017)
    const joint=ball(root,white,0,0,0,.024)
    const thigh=front?null:limb(root,white,.037,.027)
    legs.push((phase,speed)=>{
      const a=phase+(s>0?pi:0)+(front?0:pi*.79)
      const lift=Math.max(0,Math.sin(a))*speed
      const swing=Math.cos(a)*speed
      hip.position.z=z-.015*swing
      paw.position.set(x,.019+.046*lift,z+.014-.078*swing)
      joint.position.set(x,.097+.026*lift,z+(front?-.026:-.041)-.022*swing)
      const knee=front?V(x,.196,hip.position.z):V(x,.151+.014*lift,z+.029-.044*swing)
      if(thigh)thigh(V(x,.205,hip.position.z),knee)
      upper(knee,joint.position)
      lower(joint.position,V(x,paw.position.y,paw.position.z-.01))
    })
  }
  const tail=[]
  let tip=group(body,0,.031,-.203)
  for(let i=0;i<14;i++){
    tip=group(tip,0,0,i?-.026:0)
    ball(tip,i>11 || i%3===0?charcoal:0x62564d,0,0,-.013,.021,.021,.029)
    tail.push(tip)
  }
  root.scale.setScalar(1.12)
  root.traverse(o=>o.castShadow=false)
  return {root,head,pose(t,distance,speed,look){
    const phase=distance*2*pi/.42
    body.position.y=.232+.003*Math.sin(t*3)+.006*Math.cos(phase*2)*speed
    body.rotation.z=.038*Math.cos(phase)*speed
    legs.forEach(update=>update(phase,speed))
    const sniff=(1-speed)*Math.max(0,-look)
    head.position.y=.086+.004*Math.cos(2*phase)*speed-.23*sniff
    head.rotation.set(-look+.045*Math.sin(t*2)+sniff*(1.35+.24*Math.sin(t*16)),
      .26*Math.sin(t*1.39),(.043+.088*(1-speed))*Math.cos(t*2.4))
    for(const eye of eyes)eye.scale.y=1-.96*Math.pow(Math.max(0,Math.cos(1.4*t)),120)
    ears.forEach((ear,i)=>ear.rotation.x=.31*Math.pow(Math.max(0,Math.sin(t*2.8+i*2)),10))
    tail.forEach((part,i)=>{
      part.rotation.x=i===0?.53+.1*Math.sin(t):i<9?.148:-.235
      part.rotation.y=.069*Math.cos(t*2-i*.3)
    })
  }}
}
