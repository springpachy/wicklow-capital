import * as T from 'three'
import {pi,scene,group,texture,grain,material,box,cyl,ball,plane,basic,shadow,glow,light,timber} from './model.js'

const oak=timber('#79472d'), walnut=timber('#412623'), trim=0xe8d8bd, metal=0x211919
const brass=material(0xc7934f,{metalness:.36,roughness:.38})
function landscape(wide){
  const map=texture(600,400,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h)
    g.addColorStop(0,wide?'#42607e':'#8b5444');g.addColorStop(.55,'#ffc183');g.addColorStop(1,'#983a24')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    c.fillStyle='#ffe9b2';c.beginPath();c.arc(370,138,46,0,pi*2);c.fill()
    for(let n=0;n<6;n++){
      c.fillStyle=['#b76b49','#9d5032','#76383a','#47313a','#232834','#121820'][n]
      c.beginPath();c.moveTo(0,h)
      for(let x=0;x<=w;x++) {
        const y=175+n*34+38*Math.sin(x/87+n*4)+15*Math.sin(x/34+3*n)+Math.random()*8
        c.lineTo(x,y-(n>2?Math.random()**9*32:0))
      }
      c.lineTo(w,h);c.fill()
    }
    grain(c,w,h,38)
  })
  return material(0xffffff,{map})
}
function art(p,x,y,w,h,wide=false){
  box(p,walnut,x,y,.032,w,h,.055)
  box(p,brass,x,y,.06,w-.035,h-.035,.015)
  box(p,trim,x,y,.07,w-.06,h-.06,.01)
  plane(p,landscape(wide),x,y,.077,w-.17,h-.17)
}
function plant(p,x,y,z,size){
  const holder=group(p,x,y,z)
  holder.scale.setScalar(size)
  cyl(holder,0xaf8060,0,.09,0,.092,.18,.124)
  cyl(holder,0x291c15,0,.182,0,.11,.005)
  for(let i=0;i<20;i++){
    const leaf=group(holder,0,.155,0)
    leaf.rotation.y=i*2.4
    ball(leaf,[0x344531,0x617349,0x54683a][i%3],0,.14+i*.006,.11,.044,.19,.025).rotation.x=.38+Math.sin(i)*.56
  }
}
function lamp(p,x,z,tuft=false) {
  cyl(p,metal,x,.03,z,.2,.06,.17)
  cyl(p,metal,x,.78,z,.018,1.54)
  cyl(p,basic(0xffe5af),x,1.58,z,tuft?.07:.275,tuft?.2:.36,tuft?.23:.22)
  light(p,0xffab53,2.4,x,1.56,z,3)
  glow(p,x,1.63,z,1.6,0xffab4d,.43)
}
function fireplace(p){
  const stone=0xd4bda0
  box(p,stone,0,1.36,.135,1.72,2.72,.27)
  box(p,trim,0,.055,.31,1.91,.11,.62,.02)
  box(p,metal,0,.516,.28,1.32,.84,.05)
  box(p,0x1a0e0b,0,.51,.313,1.19,.7,.02)
  for(let j=0;j<8;j++) {
    for(let i=0;i<4;i++) {
      if(j<6 && (i===1||i===2)) continue
      const x=[-.753,-.33,.33,.753][i]
      box(p,[0xdac6ab,0xdac2a5,0xead4b9][(j+i)%3],x,.18+.14*j,.287,i===0||i===3?.181:.651,.135,.038,.005)
    }
  }
  box(p,walnut,0,1.265,.31,1.95,.091,.46,.013)
  box(p,oak,0,1.195,.305,1.76,.055,.33)
  for(const s of [-1,1]) box(p,oak,s*.67,1.115,.36,.11,.19,.14,.015)
  const painting=group(p,0,0,.27)
  art(painting,0,1.86,.69,.56,true)
  plant(p,-.68,1.312,.39,.65)
  for(let i=0;i<3;i++){
    const x=.42+i*.106,h=.11+i*.043
    cyl(p,0xf2c88b,x,1.31+h/2,.4,.039,h)
    ball(p,basic(0xffe599),x,1.32+h,.4,.009,.026,.009)
    glow(p,x,1.35+h,.4,.23,0xffa03d)
  }
  for(let i=0;i<6;i++){
    const log=cyl(p,walnut,Math.sin(i)*.21,.185+i*.022,.405,.044,.54)
    log.rotation.z=pi/2+Math.sin(i)*.16;log.rotation.x=Math.sin(i)
  }
  const fire=texture(512,256,(c,w,h)=>{
    c.globalCompositeOperation='lighter'
    for(let i=0;i<70;i++){
      const x=55+Math.random()*400, tall=25+Math.random()**2*155
      const g=c.createLinearGradient(x,h-28,x,h-tall-45)
      g.addColorStop(0,'#ffa12faa');g.addColorStop(.45,'#fc4b0677');g.addColorStop(1,'#f8410000')
      c.fillStyle=g;c.beginPath();c.moveTo(x-21,h-25)
      c.quadraticCurveTo(x-12,h-tall*.7,x+15,h-tall-45)
      c.quadraticCurveTo(x-6,h-tall*.45,x+24,h-25);c.fill()
    }
  })
  plane(p,basic(0xffffff,{map:fire,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),0,.55,.45,1.15,.77)
  light(p,0xff671f,2.2,0,.49,.65,2.3)
  glow(p,0,.39,.53,1.65,0xff560c,.45)
  for(let i=-5;i<=5;i++) cyl(p,metal,i*.095,.205,.51,.007,.19)
  box(p,metal,0,.244,.51,1.06,.018,.02)
}
function farWall(p){
  fireplace(p)
  const tv=group(p,-1.67,0,.32)
  tv.rotation.y=.21
  box(tv,walnut,0,.5,0,1.06,1,.41,.025)
  for(const s of [-1,1]){
    box(tv,0x1a171c,s*.244,.5,.21,.445,.87,.01)
    for(let i=1;i<=3;i++) box(tv,oak,s*.244,.232*i,.225,.445,.028,.025)
    box(tv,oak,s*.244,.5,.225,.026,.87,.025)
    ball(tv,brass,s*.052,.52,.241,.019)
  }
  box(tv,metal,0,1.51,0,1.25,.726,.06,.025)
  const screen=texture(512,300,(c,w,h)=>{
    const g=c.createLinearGradient(0,h,w,0)
    g.addColorStop(0,'#070911');g.addColorStop(.64,'#1f1b21');g.addColorStop(.65,'#14151c');g.addColorStop(1,'#43322a')
    c.fillStyle=g;c.fillRect(0,0,w,h)
  })
  plane(tv,basic(0xffffff,{map:screen}),0,1.51,.031,1.207,.681)
  box(tv,metal,0,1.063,0,.14,.14,.09)
  const shelf=group(p,1.52,0,.28)
  for(const s of [-1,1]) box(shelf,walnut,s*.32,1.1,0,.062,2.29,.32).rotation.z=s*.245
  for(let j=0;j<5;j++){
    const y=.15+.394*j
    box(shelf,oak,0,y,0,1.39,.046,.36)
    if(j%2) for(let i=0;i<6;i++){
      const h=.19+Math.sin(i)*.046
      box(shelf,[0x8e4c36,0xc89b61,0x364949,0x4b2531][i%4],-.24+i*.048,y+h/2+.025,.053,.046,h,.181)
    }
  }
  plant(shelf,0,1.75,0,1.05)
  plant(shelf,.22,.965,0,.54)
  lamp(p,2.095,1.01)
}

function patio(p){
  const map=texture(1200,700,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h)
    g.addColorStop(0,'#909bc3');g.addColorStop(.46,'#ffcd8c');g.addColorStop(.81,'#9b5d42');g.addColorStop(1,'#432925')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    for(let j=0;j<55;j++){
      const x=Math.random()*w,y=Math.random()*420+135
      c.fillStyle='#38243288';c.fillRect(x,y,4+j*.12,h)
      for(let i=0;i<420;i++){
        const a=Math.random()*6.28,r=Math.random()*103
        c.fillStyle=['#101d23a0','#353425a6','#91392183','#4f33237a','#fb97462f'][i%5]
        c.beginPath();c.arc(x+Math.cos(a)*r,y+Math.sin(a)*r*1.45,2+Math.random()*10,0,2*pi);c.fill()
      }
    }
    grain(c,w,h,15)
  })
  plane(p,basic(0xffffff,{map}),0,1.2,.01,4.1,2.37)
  box(p,walnut,0,.89,.055,4.1,.075,.08)
  for(let i=-9;i<=9;i++) box(p,walnut,i*.21,.44,.046,.035,.9,.04)
  for(const x of [-2,0,2]) box(p,trim,x,1.2,.12,.084,2.4,.13)
  box(p,trim,0,2.36,.12,4.08,.08,.15)
  for(const s of [-1,1]) for(let i=0;i<9;i++)
    cyl(p,0xac9079,s*(1.67+i*.065),1.24,.24+Math.sin(i*3.5)*.046,.083,2.48,.073)
}
// The sofa floats in front of the kitchen doorway. The passage behind it
// connects the kitchen to the red door on the panelled side wall.
export const tableArea=group(scene,-.38,0,.14)
function couch(){
  const sofa=group(tableArea,-.19,0,1.155)
  sofa.rotation.y=pi
  const weave=texture(512,256,(c,w,h)=>{
    c.fillStyle='#77716d';c.fillRect(0,0,w,h)
    for(let i=0;i<w;i+=2){
      c.fillStyle='#00000010';c.fillRect(i,0,1,h)
      c.fillStyle='#ffffff11';c.fillRect(0,i,w,1)
    }
    grain(c,w,h,40)
  })
  const cloth=material(0xffffff,{map:weave})
  // The leg runs up the side wall. Its local axes match the main section:
  // x along the cushions, z toward the table.
  const leg=group(sofa,1.49,0,.64)
  leg.rotation.y=-pi/2
  const backCushion=(p,x,width)=>{
    const back=group(p,x,.723,-.226)
    back.rotation.x=-.17
    box(back,cloth,0,0,0,width,.575,.229,.073)
    box(back,0x574f49,0,.268,.035,width-.07,.009,.015,.004)
  }
  box(sofa,cloth,.335,.265,0,3.23,.285,.92,.065)
  box(leg,cloth,.33,.265,0,1.21,.285,.92,.065)
  box(sofa,cloth,.335,.582,-.386,3.22,.66,.182,.048)
  box(leg,cloth,0,.582,-.386,1.87,.66,.182,.048)
  box(sofa,cloth,-1.21,.458,0,.182,.615,.971,.045)
  box(sofa,cloth,-1.21,.751,0,.186,.046,.967,.022)
  for(const z of [-.35,.35])box(sofa,walnut,-1.14,.09,z,.088,.18,.088,.015)
  for(const z of [-.35,.35])box(leg,walnut,.84,.09,z,.088,.18,.088,.015)
  box(sofa,walnut,1.84,.09,-.35,.088,.18,.088,.015)
  for(let i=-1;i<=1;i++){
    backCushion(sofa,-.045+.717*i,.722)
    box(sofa,cloth,-.045+.717*i,.434,.105,.712,.173,.755,.061)
  }
  backCushion(sofa,1.33,.6)
  // One long cushion runs from the corner to the open end, which has no arm.
  box(leg,cloth,.025,.434,.105,1.87,.173,.755,.061)
  for(const x of [-.31,.5])backCushion(leg,x,.8)
  const pillow=box(sofa,0x7c2e31,1.36,.708,.05,.537,.474,.217,.097)
  pillow.rotation.set(-.36,-.62,.15)
  box(sofa,0xddc7a6,1.12,.66,.13,.41,.377,.196,.087).rotation.set(-.41,-.2,.16)
  // Fold a throw over the arm nearest the window.
  const throwGeo=new T.PlaneGeometry(.77,.72,64,48)
  const v=throwGeo.attributes.position
  for(let i=0;i<v.count;i++){
    const u=v.getX(i),z=v.getY(i)
    const edge=Math.max(0,Math.abs(u)-.117)
    const fold=.021*Math.sin(z*36+u*5)+.013*Math.cos(z*59-u*7)
    v.setXYZ(i,-1.205+Math.sign(u)*(Math.min(Math.abs(u),.117)+Math.sin(edge*6)*.051)+fold,
      .834-edge+fold+.016*Math.cos(z*14),z+.061)
  }
  throwGeo.computeVertexNormals()
  const blanket=new T.Mesh(throwGeo,material(0xc9bdb3,{side:T.DoubleSide}))
  blanket.castShadow=blanket.receiveShadow=true
  sofa.add(blanket)
  shadow(sofa,.335,.012,0,4.6,1.97)
  shadow(leg,.2,.013,0,2.9,1.97)
}
// A cloth-covered trunk closes off the open end of the couch's leg.
// The poker case sits on trunkTop.
const trunkSize=[.86,.45,.62]
export const trunkTop=group(tableArea,-1.68,trunkSize[1]+.012,-.765)
function trunk(){
  const [w,h,d]=trunkSize
  const chest=group(trunkTop,0,-trunkSize[1]-.012,0)
  box(chest,walnut,0,h/2,0,w,h,d,.018)
  for(const x of [-1,1])for(const z of [-1,1])box(chest,brass,x*(w/2-.03),.045,z*(d/2-.03),.075,.075,.075,.008)
  for(const z of [-1,1])box(chest,oak,0,.075,z*d/2,w-.09,.05,.014,.004)
  for(const x of [-1,1])box(chest,oak,x*w/2,.075,0,.014,.05,d-.09,.004)
  const drop=.27,cw=w+2*drop,cd=d+2*drop
  const map=texture(1024,900,(c,tw,th)=>{
    c.fillStyle='#8d2427';c.fillRect(0,0,tw,th)
    for(let i=0;i<tw;i+=4){
      c.fillStyle='#0000001c';c.fillRect(i,0,2,th)
      c.fillStyle='#ffffff0b';c.fillRect(0,i,tw,2)
    }
    c.strokeStyle='#5d1519';c.lineWidth=20;c.strokeRect(38,38,tw-76,th-76)
    c.strokeStyle='#b8694a';c.lineWidth=4;c.strokeRect(60,60,tw-120,th-120)
    grain(c,tw,th,34)
  })
  const geo=new T.PlaneGeometry(cw,cd,110,96)
  geo.rotateX(-pi/2)
  const v=geo.attributes.position
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),z=v.getZ(i)
    const ox=Math.max(0,Math.abs(x)-w/2),oz=Math.max(0,Math.abs(z)-d/2)
    const far=Math.max(ox,oz),near=Math.min(ox,oz)
    // Folds deepen toward the hem; spare cloth at the corners flares out.
    const fold=far*(.055*Math.sin((ox>oz?z:x)*31+Math.sign(ox>oz?x:z))+.06)
    const out=.012+near*.3
    v.setXYZ(i,
      Math.sign(x)*(Math.min(Math.abs(x),w/2)+(ox?Math.min(ox,out)+(ox>=oz?fold:0):0)),
      h+.008-far-near*.12+(far?0:.0015*Math.sin(x*23+z*17)),
      Math.sign(z)*(Math.min(Math.abs(z),d/2)+(oz?Math.min(oz,out)+(oz>ox?fold:0):0)))
  }
  geo.computeVertexNormals()
  const cover=new T.Mesh(geo,material(0xffffff,{map,side:T.DoubleSide,roughness:.95}))
  cover.castShadow=cover.receiveShadow=true
  chest.add(cover)
  shadow(chest,0,.014,0,1.5,1.2)
}
function sideWall(p){
  art(p,0,1.81,1.15,.79)
  const outside=group(p,-2.25,0,.06)
  box(outside,trim,0,1.09,0,1.08,2.18,.08)
  box(outside,0x68211d,0,1.055,.047,.958,2.11,.036)
  box(outside,basic(0xffd8ac),0,1.5,.073,.727,.795,.02)
  for(let i=-1;i<=1;i++) box(outside,trim,i*.18,1.5,.091,.018,.795,.02)
  box(outside,trim,0,1.5,.091,.727,.019,.02)
  ball(outside,brass,-.378,.92,.13,.046)
}
function entry(p){
  const door=group(p,0,0,.012)
  // The opening behind the sofa looks through to a raised kitchen counter.
  for(const s of [-1,1])box(door,trim,s*.496,1.08,.024,.073,2.16,.11)
  box(door,trim,0,2.125,.025,1.064,.072,.108)
  cyl(door,metal,0,1.96,.134,.018,1.18).rotation.z=pi/2
  for(const s of [-1,1]){
    const x=s*.272
    box(door,metal,x,2.126,.094,.071,.062,.032,.006)
    box(door,metal,x,2.045,.115,.033,.183,.034,.006).rotation.x=-.22
    box(door,metal,x,1.96,.195,.035,.034,.154,.007)
  }
  box(door,trim,-.645,1.235,.027,.085,.13,.019)
  box(door,metal,-.645,1.4,.033,.067,.107,.044,.013)
  const kitchen=group(door,0,0,-.95)
  box(kitchen,0x9fb9c1,0,1.32,-1.16,4.16,2.7,.075)
  box(kitchen,oak,0,-.03,-.14,4.16,.06,2.21)
  box(kitchen,0xf6e6c6,0,2.55,-.14,4.16,.06,2.21)
  for(const s of [-1,1])box(kitchen,trim,s*2.05,1.27,-.14,.08,2.55,2.22)
  box(kitchen,0xcda470,0,.5,-.633,3.8,1,.39)
  box(kitchen,oak,0,1.023,-.57,3.87,.062,.67,.016)
  for(const x of [-.82,-.22,.395,1.01]){
    cyl(kitchen,0xc18c4e,x,.683,-.086,.178,.064)
    for(const s of [-1,1])for(const t of [-1,1])
      box(kitchen,oak,x+s*.108,.333,-.086+t*.099,.031,.667,.031)
  }
  plant(kitchen,.355,1.054,-.55,.787)
  light(kitchen,0xffdc96,4,0,2.16,.09,3.8)
  light(door,0xff8839,1.5,0,1.3,.26,2.4)
  lamp(p,-1.45,.39,true)
}
export function buildRoom(){
  scene.background=new T.Color(0x33222a)
  scene.add(new T.HemisphereLight(0xffeedf,0xb599a7,.87))
  const key=new T.DirectionalLight(0xffe2bd,1.62)
  key.position.set(2.2,4,1.4)
  key.castShadow=true
  Object.assign(key.shadow.camera,{left:-3.5,right:3.5,top:3.5,bottom:-3.5,near:.1,far:11})
  key.shadow.mapSize.set(2048,2048)
  key.shadow.normalBias=.003
  key.shadow.bias=-.00024
  key.shadow.radius=5
  scene.add(key)
  light(scene,0xffcb8b,2.45,-1.62,1.63,-.81,3.6)
  light(scene,0xffb66a,1.65,1.79,1.89,.84,3)
  couch()
  trunk()
  const floors=[walnut,timber('#503331'),timber('#51362d')]
  for(let i=0;i<29;i++) box(scene,floors[i%3],(i-14)*.18,-.035,0,.178,.07,5.6)
  box(scene,0xc1b095,0,2.75,0,5.2,.06,5.6)
  for(const [x,z,angle,width,decorate] of [[0,-2.8,0,5.2,farWall],[-2.6,0,pi/2,5.6,sideWall],[2.6,0,-pi/2,5.6,patio],[0,2.8,pi,5.2,entry]]){
    const wall=group(scene,x,0,z)
    wall.rotation.y=angle
    const sections=decorate===entry?[[-width/2,-.46],[.46,width/2]]:[[-width/2,width/2]]
    if(decorate===entry)box(wall,0xafa99d,0,2.41,-.055,.92,.62,.11)
    for(const [start,end] of sections){
      const mid=(start+end)/2
      box(wall,0xafa99d,mid,1.36,-.055,end-start,2.72,.11)
      for(let i=-11;i<=11;i++){
        const x=i*.226
        if(x>start && x<end)box(wall,0x8c877e,x,1.36,.001,.004,2.72,.003)
      }
      box(wall,trim,mid,.07,.02,end-start,.14,.045)
    }
    box(wall,trim,0,2.68,.024,width,.075,.05)
    decorate(wall)
  }
}
