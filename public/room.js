import * as T from 'three'
import {pi,scene,group,texture,grain,material,mesh,box,cyl,ball,ring,plane,basic,shadow,glow,light,timber} from './model.js'

const oak=timber('#79472d'), walnut=timber('#412623'), trim=0xe8d8bd, metal=0x211919
const brass=material(0xc7934f,{metalness:.36,roughness:.38})
const mat=0xefe7d6
// A red field with a low golden hill over a dark horizon, for the side wall.
function abstractPrint(){
  return texture(560,660,(c,w,h)=>{
    c.fillStyle='#a83a30';c.fillRect(0,0,w,h)
    const wash=(count,y0,y1,colors)=>{
      for(let i=0;i<count;i++){
        c.fillStyle=colors[i%colors.length]
        c.fillRect(Math.random()*w-130,y0+Math.random()*(y1-y0),90+Math.random()*280,2+Math.random()*11)
      }
    }
    wash(260,0,h,['#c04a3622','#8c2b2a22','#b2453a22','#7a262822'])
    c.fillStyle='#cf7a2b';c.beginPath();c.moveTo(28,436)
    c.bezierCurveTo(100,390,132,322,215,314);c.bezierCurveTo(300,272,380,266,430,302)
    c.bezierCurveTo(484,330,500,400,538,440);c.closePath();c.fill()
    c.save();c.clip();wash(200,266,444,['#e79a3a44','#f0b04e33','#b85c2433']);c.restore()
    c.strokeStyle='#4b2028';c.lineWidth=15;c.lineCap='round'
    c.beginPath();c.moveTo(64,446);c.quadraticCurveTo(280,470,508,444);c.stroke()
    c.fillStyle='#8e2f2f88';c.fillRect(0,462,w,h-462)
    wash(90,500,h,['#5e202833','#a8443a33'])
    grain(c,w,h,20)
  })
}
// A small still life: a green pitcher of pale flowers beside a pear and a cup.
function stillLife(){
  return texture(600,520,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,w,h)
    g.addColorStop(0,'#57524c');g.addColorStop(.55,'#746659');g.addColorStop(1,'#443b36')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    c.fillStyle='#8a7867';c.fillRect(0,372,w,h-372)
    c.fillStyle='#00000033';c.beginPath();c.ellipse(330,440,215,26,0,0,2*pi);c.fill()
    const body=c.createLinearGradient(270,0,440,0)
    body.addColorStop(0,'#75836a');body.addColorStop(.35,'#56664f');body.addColorStop(1,'#29332a')
    c.strokeStyle='#3b4838';c.lineWidth=17;c.beginPath();c.ellipse(446,330,40,58,.2,-1.7,1.9);c.stroke()
    c.fillStyle=body;c.beginPath();c.moveTo(302,238);c.lineTo(414,238)
    c.bezierCurveTo(404,292,462,318,452,378);c.bezierCurveTo(446,444,274,444,268,378)
    c.bezierCurveTo(258,318,312,292,302,238);c.fill()
    for(let i=0;i<130;i++){
      const a=Math.random()*2*pi,d=Math.sqrt(Math.random())
      c.fillStyle=['#e9dfbd','#d8c48c','#f4eed9','#6d7650','#4d5a3d'][i%5]
      c.beginPath();c.ellipse(352+Math.cos(a)*d*168,154+Math.sin(a)*d*92,15,9,a,0,2*pi);c.fill()
    }
    c.fillStyle='#a08a4b';c.beginPath();c.ellipse(182,404,42,38,0,0,2*pi);c.ellipse(190,366,22,30,.2,0,2*pi);c.fill()
    c.fillStyle='#cdbfa9';c.fillRect(86,376,54,50)
    c.fillStyle='#8d7f6d';c.beginPath();c.ellipse(113,376,27,8,0,0,2*pi);c.fill()
    grain(c,w,h,24)
  })
}
// A mitred picture frame, sloping in from its outer edge.
function moulding(p,m,w,h,width,depth){
  for(const [length,turn,off] of [[w,0,h],[w,pi,h],[h,pi/2,w],[h,-pi/2,w]]){
    const l=length/2,i=l-width,o=off/2,geo=new T.BufferGeometry()
    const v=[[-l,o,0],[l,o,0],[l,o,depth],[-l,o,depth],[i,o-width,depth*.45],[-i,o-width,depth*.45]]
    geo.setAttribute('position',new T.Float32BufferAttribute([0,3,2,0,2,1,3,5,4,3,4,2].flatMap(n=>v[n]),3))
    geo.computeVertexNormals()
    mesh(p,geo,m).rotation.z=turn
  }
}
function picture(p,x,y,w,h,border,image,frame,width,depth){
  const hung=group(p,x,y,.004)
  moulding(hung,frame,w,h,width,depth)
  box(hung,mat,0,0,.005,w-width*2+.004,h-width*2+.004,.008)
  plane(hung,material(0xffffff,{map:image}),0,0,.0105,w-2*(width+border),h-2*(width+border))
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
function lamp(p,x,z) {
  cyl(p,metal,x,.03,z,.2,.06,.17)
  cyl(p,metal,x,.78,z,.018,1.54)
  cyl(p,basic(0xffe5af),x,1.58,z,.275,.36,.22)
  light(p,0xffab53,2.4,x,1.56,z,3)
  glow(p,x,1.63,z,1.6,0xffab4d,.43)
}
// White-painted brick in running bond. The canvas covers w by h metres.
function brick(w,h){
  const px=560,bw=.23,bh=.08
  const draw=relief=>(c,cw,ch)=>{
    c.fillStyle=relief?'#555':'#dedbd4';c.fillRect(0,0,cw,ch)
    for(let row=0;row*bh<h;row++)for(let i=-1;i*bw<w;i++){
      const x=(i+(row%2)/2)*bw*px,y=ch-(row+1)*bh*px
      const v=Math.abs(Math.sin(row*12.9+i*78.2)*437)%1
      const tone=relief?205+v*50:236+v*12
      c.fillStyle=`rgb(${tone},${tone-(relief?0:2)},${tone-(relief?0:8)})`
      c.beginPath();c.roundRect(x+2.5,y+2.5,bw*px-5,bh*px-5,4);c.fill()
    }
    grain(c,cw,ch,relief?26:9)
  }
  const map=texture(w*px,h*px,draw(false)),bumpMap=texture(w*px,h*px,draw(true))
  bumpMap.colorSpace=T.NoColorSpace
  return material(0xffffff,{map,bumpMap,bumpScale:1.6,roughness:.72})
}
// A polished brass surround with a vent along the top and dark glass doors.
// The clear part of the fire doors: its width, bottom and top, from the center.
const fireGlass=[.928,-.36,.239]
function fireDoors(p,w,h){
  const face=texture(1160,Math.round(1160*h/w),(c,cw,ch)=>{
    const edge=112,shine=['#6d4d17','#d9b45a','#fff0b4','#b98a34','#7b581c','#e2c06c']
    const strip=(points,x0,y0,x1,y1)=>{
      const g=c.createLinearGradient(x0,y0,x1,y1)
      shine.forEach((color,i)=>g.addColorStop(i/(shine.length-1),color))
      c.fillStyle=g;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.fill()
    }
    const base=ch-46
    strip([[0,0],[cw,0],[cw-edge,edge],[edge,edge]],0,0,0,edge)
    strip([[0,0],[edge,edge],[edge,base],[0,ch]],0,0,edge,0)
    strip([[cw,0],[cw,ch],[cw-edge,base],[cw-edge,edge]],cw,0,cw-edge,0)
    strip([[0,ch],[edge,base],[cw-edge,base],[cw,ch]],0,ch,0,base)
    // Fine slots let warm air out above the doors.
    c.fillStyle='#b48a3b';c.fillRect(edge,edge,cw-edge*2,56)
    c.fillStyle='#2b1e0c'
    for(let x=edge+10;x<cw-edge-8;x+=9)c.fillRect(x,edge+12,4,32)
    // The glass is left clear so the fire shows behind it.
    const top=edge+56
    c.clearRect(edge,top,cw-edge*2,base-top)
    c.strokeStyle='#caa04a';c.lineWidth=9;c.strokeRect(edge+4,top+4,cw-edge*2-8,base-top-8)
    c.fillStyle='#040405';c.fillRect(cw/2-2,top+9,4,base-top-18)
  })
  const [glassW,low,high]=fireGlass
  for(const s of [-1,1])box(p,brass,s*(w+glassW)/4,0,-.012,(w-glassW)/2,h,.05,.004)
  box(p,brass,0,(low-h/2)/2,-.012,glassW,low+h/2,.05);box(p,brass,0,(high+h/2)/2,-.012,glassW,h/2-high,.05)
  plane(p,material(0xffffff,{map:face,alphaTest:.5,roughness:.34,emissive:0xffffff,emissiveMap:face,emissiveIntensity:.22}),0,0,.0145,w-.008,h-.008)
  for(const s of [-1,1])box(p,brass,s*.065,h/2-.178,.026,.09,.014,.022,.005)
  // A faint reflection keeps it looking like glass.
  const shine=texture(256,160,(c,cw,ch)=>{
    const g=c.createLinearGradient(0,ch,cw,0)
    g.addColorStop(.3,'#fff0');g.addColorStop(.42,'#ffffff2b');g.addColorStop(.5,'#ffffff12');g.addColorStop(.62,'#fff0')
    c.fillStyle=g;c.fillRect(0,0,cw,ch)
  })
  plane(p,basic(0xffffff,{map:shine,transparent:true,depthWrite:false}),0,(low+high)/2,.0135,glassW,high-low).renderOrder=3
}
// Flames are drawn by a small shader. They climb, sway and fade with time.
const flameTime={value:0}
let fireLight
export const flames=new T.Group()
export function burn(seconds){
  flameTime.value=seconds
  if(fireLight)fireLight.intensity=1.15+.16*Math.sin(seconds*7.3)+.11*Math.sin(seconds*12.7+1)+.09*Math.sin(seconds*3.1)
}
function flame(x,y,z,w,h,seed){
  const m=new T.ShaderMaterial({
    uniforms:{time:flameTime,seed:{value:seed}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      uniform float time,seed;varying vec2 at;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float layers(vec2 p){return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+19.)*.15;}
      void main(){
        float t=time+seed*13.;
        float x=(at.x-.5)*2.+(noise(vec2(at.y*2.5-t*1.4,seed))-.5)*.5*at.y;
        float tip=.35+.75*noise(vec2(x*3.2+seed*5.,t*.9));
        tip*=1.-pow(abs(x),2.2);
        float body=1.-at.y/max(tip,.02)+(layers(vec2(x*3.5+seed,at.y*3.-t*2.3))-.5)*1.25;
        float heat=clamp(body,0.,1.)*smoothstep(1.,.75,abs(x))*smoothstep(0.,.05,at.y);
        vec3 color=mix(vec3(.75,.08,.01),vec3(1.,.36,.03),smoothstep(.05,.4,heat));
        color=mix(color,vec3(1.,.78,.32),smoothstep(.4,.95,heat));
        gl_FragColor=vec4(color,smoothstep(0.,.35,heat)*.85);
        #include <colorspace_fragment>
      }`})
  const o=plane(flames,m,x,y,z,w,h)
  o.renderOrder=2
}
function firebox(p){
  const [w,low,high]=fireGlass,deep=.235,mid=(low+high)/2,tall=high-low,wide=w+.06
  const soot=texture(512,256,(c,cw,ch)=>{
    c.fillStyle='#1a120e';c.fillRect(0,0,cw,ch)
    for(let row=0;row<8;row++)for(let i=-1;i<8;i++){
      const v=20+Math.random()*16
      c.fillStyle=`rgb(${v*1.5},${v},${v*.75})`;c.fillRect(i*68+(row%2)*34+2,row*32+2,64,28)
    }
    grain(c,cw,ch,10)
  })
  const inside=material(0xffffff,{map:soot,roughness:1})
  plane(p,inside,0,mid,-deep,wide,tall+.04)
  for(const s of [-1,1])plane(p,inside,s*wide/2,mid,-deep/2,deep,tall+.04).rotation.y=-s*pi/2
  plane(p,inside,0,low-.012,-deep/2,wide,deep,true)
  plane(p,inside,0,high+.012,-deep/2,wide,deep).rotation.x=pi/2
  // Glowing coals under three logs on an iron grate.
  const coals=texture(512,128,(c,cw,ch)=>{
    c.fillStyle='#140804';c.fillRect(0,0,cw,ch)
    for(let i=0;i<420;i++){
      const x=cw*(.5+(Math.random()+Math.random()-1)*.48),near=1-Math.abs(x/cw-.5)*2
      c.fillStyle=Math.random()<near*.8?['#ff7a1c','#ff4d0c','#ffb347','#c22c06'][i%4]:'#24130c'
      c.beginPath();c.ellipse(x,Math.random()*ch,5+Math.random()*9,4+Math.random()*6,Math.random()*3,0,2*pi);c.fill()
    }
  })
  plane(p,basic(0xffffff,{map:coals}),0,low+.022,-.125,.66,.15,true)
  for(let i=-3;i<=3;i++)box(p,0x100d0c,i*.1,low+.045,-.12,.012,.012,.17)
  const bark=timber('#3b2417'),ember=basic(0xd9541a)
  for(const [x,y,z,long,thick,turn,tilt] of [[-.03,.085,-.17,.62,.038,.05,0],[.04,.08,-.085,.56,.034,-.08,.02],[.02,.145,-.128,.5,.031,.2,.1]]){
    const log=group(p,x,low+y,z)
    log.rotation.set(0,turn,pi/2+tilt)
    cyl(log,bark,0,0,0,thick,long,thick*.9,14)
    for(const s of [-1,1])cyl(log,ember,0,s*(long/2+.001),0,thick*.55,.003,thick*.55,14)
  }
  p.add(flames)
  flame(-.13,low+.25,-.175,.46,.46,1.7);flame(.15,low+.235,-.165,.44,.43,4.1)
  flame(0,low+.27,-.125,.56,.5,2.6)
  flame(-.17,low+.17,-.07,.3,.28,6.3);flame(.19,low+.16,-.065,.28,.26,8.9)
  glow(p,0,low+.16,-.1,.75,0xff6a1e,.4)
  // The light sits inside the firebox and reaches only the hearth and the floor by it.
  fireLight=light(p,0xff7a2e,1.15,0,low+.24,-.06,1.9)
}
// White scroll bracket under the mantel, seen from the side as an S curve.
function corbel(p,mat,x,y,z){
  const shape=new T.Shape()
  shape.moveTo(0,0);shape.lineTo(.15,0);shape.lineTo(.15,-.035)
  shape.bezierCurveTo(.15,-.1,.075,-.075,.07,-.14)
  shape.bezierCurveTo(.066,-.185,.045,-.21,0,-.21)
  const geo=new T.ExtrudeGeometry(shape,{depth:.075,bevelEnabled:false,curveSegments:16})
  mesh(p,geo,mat,x+.0375,y,z).rotation.y=-pi/2
}
function fireplace(p){
  const width=1.72,front=.27,white=material(0xebe8df,{roughness:.7})
  // The chimney is built around an opening for the fire.
  const [openW,low,high]=fireGlass,middle=.505,open=openW+.08,from=middle+low-.02,to=middle+high+.02
  for(const s of [-1,1])box(p,white,s*(width-.004+open)/4,1.36,front/2-.002,(width-.004-open)/2,2.72,front)
  box(p,white,0,from/2,front/2-.002,open,from,front);box(p,white,0,(to+2.72)/2,front/2-.002,open,2.72-to,front)
  const wall=new T.Shape(),hole=new T.Path(),x=width/2,a=open/2
  wall.moveTo(-x,0);wall.lineTo(x,0);wall.lineTo(x,2.72);wall.lineTo(-x,2.72);wall.closePath()
  hole.moveTo(-a,from);hole.lineTo(-a,to);hole.lineTo(a,to);hole.lineTo(a,from);hole.closePath()
  wall.holes.push(hole)
  const face=new T.ShapeGeometry(wall),{position,uv}=face.attributes
  for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)/width+.5,position.getY(i)/2.72)
  mesh(p,face,brick(width,2.72),0,0,front)
  const side=brick(front,2.72)
  for(const s of [-1,1])plane(p,side,s*width/2,1.36,front/2,front,2.72).rotation.y=s*pi/2
  // A low painted hearth runs the width of the chimney.
  box(p,white,0,.05,.31,width+.04,.1,.62,.012)
  const hearth=group(p,0,middle,front+.022)
  firebox(hearth)
  fireDoors(hearth,1.15,.81)
  const shelf=1.47
  box(p,timber('#a57a4e'),0,shelf,.385,1.8,.09,.23,.008)
  for(const s of [-1,1])corbel(p,white,s*.5,shelf-.045,front)
  // The still life hangs right of center, as it does in the real room.
  const gold=material(0xe0ac45,{metalness:.2,roughness:.36,side:T.DoubleSide})
  picture(group(p,0,0,front),.21,2.05,.56,.52,.028,stillLife(),gold,.06,.04)
  const ledge=shelf+.047
  plant(p,-.68,ledge,.385,.65)
  for(let i=0;i<3;i++){
    const x=.42+i*.106,h=.11+i*.043
    cyl(p,0xf2c88b,x,ledge+h/2,.4,.039,h)
    ball(p,basic(0xffe599),x,ledge+.01+h,.4,.009,.026,.009)
    glow(p,x,ledge+.04+h,.4,.23,0xffa03d)
  }
}
// A low bookcase with glass doors. The two upper shelves are full of books, and
// the two lower ones hold a few flat things.
function bookcase(p){
  const w=1.06,h=1,d=.41,side=.035,floor=.075,ceiling=.955,rise=(ceiling-floor)/4
  for(const s of [-1,1])box(p,walnut,s*(w-side)/2,h/2,0,side,h,d,.006)
  box(p,walnut,0,h-.014,0,w+.02,.034,d+.015,.008);box(p,walnut,0,.0375,0,w-.02,.075,d-.02)
  box(p,walnut,0,h/2,-d/2+.012,w-.02,h-.02,.018);box(p,walnut,0,h/2,-.01,.02,h-.03,d-.05)
  for(let i=1;i<4;i++)box(p,walnut,0,floor+i*rise-.009,-.015,w-.03,.018,d-.06)
  // Books stand in runs. Each run gives its shelf, start, end and lean, then its colors.
  const dark=[0x23262d,0x2f3a44,0x1c1b20,0x4a4f55],runs=[
    [3,-.48,-.05,0,[...dark,0x7d868a,0xc9c7bf,0x35404a,0x8f9ba0,0x26282c]],
    [3,.03,.2,0,[0x5d7688,0x8ea0a8,0x3f5566,0xb7bdbb]],[3,.215,.47,0,[0x17161a,0x8d2424,0x1d1b1f,0x232127,0x6e1d20]],
    [2,-.48,-.27,0,[0xd9d6cc,0x9fa9ab,0xe4e1d8,0x5b6a72]],[2,-.255,-.06,-.13,[0x2f5f94,0x3d78a8,0xd8d5cb,0x27466f]],
    [2,.03,.2,.15,[0x9d2b26,0xb8442e,0x7e2320,0xc56a35]],[2,.235,.47,0,[0xe6e2d7,0xdcd7ca,0xf0ede4,0xc9c3b4]],
  ]
  const books=[],labels=[]
  let seed=7
  const roll=()=>(seed=seed*16807%2147483647)/2147483647
  for(const [shelf,from,to,lean,colors] of runs){
    let i=0
    for(let x=from;;i++){
      const thick=.017+roll()*.017,tall=rise*(.7+roll()*.17),deep=.15+roll()*.04
      if(x+thick>to)break
      const base=floor+shelf*rise,front=.105-roll()*.02
      const place=(list,color,y,ww,hh,zz,dd)=>{
        const at=new T.Object3D()
        // Leaning books turn about their bottom corner.
        at.rotation.z=lean
        at.position.set(x+thick/2-Math.sin(lean)*y,base+Math.cos(lean)*y+Math.abs(Math.sin(lean))*thick/2,zz)
        at.scale.set(ww,hh,dd);at.updateMatrix();list.push([at.matrix,color])
      }
      const color=colors[i%colors.length],pale=(color>>8&255)>140
      place(books,color,tall/2,thick-.0015,tall,front-deep/2,deep)
      place(labels,pale?[0x8c3b32,0x3f5870,0x55524c][i%3]:[0xd8cfb4,0xc7a559,0xe6e3da][i%3],tall*(.56+roll()*.12),thick*.5,tall*(.2+roll()*.22),front,.0012)
      if(i%2)place(labels,pale?0x6f6a60:0xb89a5a,tall*.12,thick*.8,.004,front,.0012)
      x+=thick/Math.cos(lean)
    }
  }
  for(const list of [books,labels]){
    const all=new T.InstancedMesh(new T.BoxGeometry(),material(0xffffff,{roughness:.7}),list.length)
    list.forEach(([matrix,color],i)=>{all.setMatrixAt(i,matrix);all.setColorAt(i,new T.Color(color))})
    all.castShadow=all.receiveShadow=true
    p.add(all)
  }
  // Below, a row of white boxes, a stack of papers and a blue game box.
  const third=floor+rise,lowest=floor
  for(let i=0;i<5;i++)box(p,[0xe8e4da,0xdcd6c8,0xeeebe2][i%3],.085+i*.083,third+.045,.02,.079,.09,.17,.003)
  box(p,0x3a2c28,-.3,third+.02,.0,.26,.04,.2,.004);box(p,0x77675a,-.29,third+.05,.0,.2,.02,.16,.003)
  box(p,0x3557a6,-.27,lowest+.045,.01,.36,.09,.24,.004);box(p,0xe9e6dc,-.28,lowest+.102,.01,.32,.022,.22,.003)
  plane(p,material(0x8fa9dd),-.27,lowest+.045,.1306,.26,.035)
  for(let i=0;i<4;i++)box(p,[0xe6e3da,0xcfcabd][i%2],.24+(i%2)*.012,lowest+.007+i*.012,.0,.3,.011,.21)
  // Each door has two columns of four panes.
  const glass=basic(0xcfe0ea,{transparent:true,opacity:.07,depthWrite:false}),wide=w/2-.03
  for(const s of [-1,1]){
    const door=group(p,s*(wide/2+.003),(floor+ceiling)/2,d/2),tall=ceiling-floor+.02
    for(const e of [-1,1]){
      box(door,walnut,e*(wide-.05)/2,0,0,.05,tall,.022,.003)
      box(door,walnut,0,e*(tall-.045)/2,0,wide-.02,.045,.022,.003)
    }
    box(door,walnut,0,0,.002,.014,tall-.04,.014)
    for(let i=1;i<4;i++)box(door,walnut,0,-tall/2+.01+i*rise,.002,wide-.06,.016,.014)
    plane(door,glass,0,0,-.004,wide-.06,tall-.06)
    ball(door,brass,-s*(wide/2-.024),.03,.02,.011)
  }
}
function farWall(p){
  fireplace(p)
  // The bookcase stands flat against the wall.
  bookcase(group(p,-1.67,0,.212))
  // The TV hangs above it on an arm that turns the screen toward the table.
  box(p,metal,-1.67,1.6,.012,.24,.3,.024,.004)
  box(p,metal,-1.67,1.6,.12,.05,.09,.22)
  const tv=group(p,-1.67,1.6,.25)
  tv.rotation.y=.3
  box(tv,metal,0,0,0,1.25,.726,.06,.025)
  const screen=texture(512,300,(c,w,h)=>{
    const g=c.createLinearGradient(0,h,w,0)
    g.addColorStop(0,'#070911');g.addColorStop(.64,'#1f1b21');g.addColorStop(.65,'#14151c');g.addColorStop(1,'#43322a')
    c.fillStyle=g;c.fillRect(0,0,w,h)
  })
  plane(tv,basic(0xffffff,{map:screen}),0,0,.031,1.207,.681)
  // Centered between the mantel and the side wall, clear of both.
  const shelf=group(p,1.73,0,.28)
  for(const s of [-1,1]) box(shelf,walnut,s*.32,1.1,0,.062,2.29,.32).rotation.z=s*.245
  for(let j=0;j<4;j++){
    const y=.27+.43*j
    box(shelf,oak,0,y,0,1.39,.046,.36)
    if(j%2===0) for(let i=0;i<6;i++){
      const h=.19+Math.sin(i)*.046
      box(shelf,[0x8e4c36,0xc89b61,0x364949,0x4b2531][i%4],(j?-.12:-.24)+i*.048,y+h/2+.025,.053,.046,h,.181)
    }
  }
  // The large plant stands outside the frame, where its leaves have room.
  plant(shelf,.49,1.584,.05,1.05)
  plant(shelf,.05,.724,0,.54)
  lamp(p,2.095,1.01)
}

// Sliding doors fill an opening in the right wall. Behind them, a wooden
// balcony overlooks a painted backdrop of autumn trees. Stairs lead down from
// its left side, and guardrails close the front and the right.
const doorway=[1.12,2.16]
function balcony(p){
  const map=texture(3072,1194,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h)
    g.addColorStop(0,'#d3dfe4');g.addColorStop(.5,'#f3dfb4');g.addColorStop(.76,'#d9a35c');g.addColorStop(1,'#a8703c')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    const leaves=(x,y,wide,tall,count,size,shades)=>{
      for(let i=0;i<count;i++){
        const a=Math.random()*2*pi,r=Math.sqrt(Math.random())
        c.fillStyle=shades[i%shades.length]
        c.beginPath()
        c.ellipse(x+Math.cos(a)*r*wide,y+Math.sin(a)*r*tall,size*(.5+Math.random()),size*(.3+Math.random()*.5),a,0,2*pi)
        c.fill()
      }
    }
    // Pale distant trees come first, then darker ones nearer the balcony. Each
    // tree keeps to one family of color, from gold through rust to deep red.
    const crowns=[['#e2a52e99','#f0bf4a99','#c9862588','#f7d77a77'],['#d9702299','#ee923a99','#b4531c88','#f6b45f77'],
      ['#a8321f99','#c9482a99','#7f231c88','#e0714477'],['#b8602a99','#8f451f99','#d98a3c88','#e9b26a77']]
    for(let j=0;j<165;j++){
      const near=j/165,x=Math.random()*w,y=Math.random()*h*.5
      c.fillStyle=near>.5?'#4a352899':'#8a6f5a44'
      c.fillRect(x,y,3+near*11,h*(.7+near*.1)-y)
      leaves(x,y,110+near*50,120,260,7+near*4,near>.5?
        crowns[j%4]:['#dfa95a77','#d98f4f77','#ecc67e77'])
    }
    for(let j=0;j<105;j++)leaves(Math.random()*w,h*(.74+Math.random()*.06),80,42,150,6,crowns[j%4])
    // Fallen leaves cover the ground.
    leaves(w/2,h*.92,w*.6,h*.13,7500,5,crowns.flat())
    grain(c,w,h,8)
  })
  // The backdrop curves around so its ends stay hidden from every seat.
  const backdrop=new T.CylinderGeometry(6,6,7,48,1,true,pi/2,pi)
  mesh(p,backdrop,basic(0xffffff,{map,side:T.BackSide}),0,1.35,0).scale.z=.8
  // From high in the room you can see past the balcony, down to a yard covered
  // in fallen leaves. It runs out to the backdrop, level with the lowest step.
  const yard=-1.52,ground=texture(2048,820,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h)
    g.addColorStop(0,'#bb8045');g.addColorStop(1,'#8d6237')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    const shades=['#e2a52e99','#c9862588','#d9702288','#b4531c88','#a8321f77','#8f451f99','#6f4a2a88','#7d7a3a66']
    for(let i=0;i<15000;i++){
      c.fillStyle=shades[i%shades.length]
      c.beginPath();c.ellipse(Math.random()*w,Math.random()*h,3+Math.random()*5,2+Math.random()*3,Math.random()*pi,0,2*pi);c.fill()
    }
    grain(c,w,h,12)
  })
  plane(p,basic(0xffffff,{map:ground}),0,yard,-2.4,12,4.8,true)
  const boards=['#a98a68','#9c7e5d','#b39673'].map(color=>basic(color))
  const rail=basic(0x9a6f4a),post=basic(0x7d5637),baluster=basic(0x8a6140)
  const left=-1.35,right=1.75,wide=right-left,middle=(left+right)/2,deep=1.6,edge=-.13-deep
  for(let i=0;i<11;i++)box(p,boards[i%3],middle,-.07,-.2-i*.145,wide+.1,.05,.137)
  const guard=(x,z,length,angle)=>{
    const side=group(p,x,0,z)
    side.rotation.y=angle
    box(side,rail,0,.99,0,length+.09,.04,.13)
    box(side,post,0,.92,0,length,.07,.04)
    box(side,post,0,.07,0,length,.07,.04)
    const count=Math.round(length/.115)
    for(let i=1;i<count;i++)box(side,baluster,(i/count-.5)*length,.495,0,.034,.79,.034)
  }
  guard(middle,edge,wide,0)
  guard(right,edge+deep/2,deep,pi/2)
  for(const x of [left,middle,right])box(p,post,x,.49,edge,.09,1.06,.09)
  // Posts and a beam hold the balcony up above the yard.
  box(p,post,middle,-.18,edge,wide+.1,.18,.05)
  for(const x of [left,middle,right])box(p,post,x,(yard-.1)/2,edge+.06,.11,-yard-.1,.11)
  shadow(p,middle,yard+.01,-.9,wide+1.2,3)
  // The stairs take up the whole left side, with a sloping handrail on each edge.
  const count=8,run=.26,rise=.17,slope=Math.atan2(rise,run)
  const length=count*Math.hypot(run,rise),x=left-count*run/2,drop=count*rise/2
  for(let i=1;i<=count;i++){
    box(p,boards[i%3],left-(i-.5)*run,-.07-i*rise,edge+deep/2,run+.03,.045,deep-.06)
    box(p,post,left-(i-1)*run,-.07-(i-.5)*rise,edge+deep/2,.02,rise,deep-.1)
  }
  for(const z of [edge,edge+deep-.07]){
    box(p,post,x,-.12-drop,z,length,.24,.045).rotation.z=slope
    box(p,rail,x,.99-drop,z,length+.06,.04,.12).rotation.z=slope
    box(p,post,x,.92-drop,z,length,.07,.04).rotation.z=slope
    for(let i=1;i<count*2;i++)box(p,baluster,left-i*run/2,.44-i*rise/2,z,.034,.92,.034)
    box(p,post,left-count*run,.42-count*rise,z,.09,1.2,.09)
  }
  box(p,post,left,.49,edge+deep-.07,.09,1.06,.09)
}
function curtain(p,cloth,x,width){
  const height=2.25,folds=5
  const geo=new T.PlaneGeometry(width,height,120,16)
  const v=geo.attributes.position
  for(let i=0;i<v.count;i++){
    const u=v.getX(i)/width,drop=.5-v.getY(i)/height
    const wave=(u+.5)*folds*2*pi
    const depth=.026+.022*drop
    v.setX(i,u*width*(1-.1*Math.sin(drop*pi))+.012*Math.sin(wave*2))
    v.setZ(i,depth*Math.sin(wave+.5*drop*Math.sin(u*9))+.008*Math.sin(wave*1.7+drop*4))
  }
  geo.computeVertexNormals()
  mesh(p,geo,cloth,x,.02+height/2,.135)
  for(let i=0;i<=folds;i++){
    const at=x+(i/folds-.5)*width*.96
    mesh(p,new T.TorusGeometry(.021,.0035,6,20),metal,at,2.305,.135).rotation.y=pi/2
  }
}
function slidingDoors(p){
  const [half,top]=doorway
  const white=material(0xeeebe2,{roughness:.5})
  balcony(p)
  for(const s of [-1,1])box(p,white,s*(half+.025),top/2+.02,-.03,.09,top+.04,.17)
  box(p,white,0,top+.035,-.03,half*2+.14,.1,.17)
  box(p,white,0,.02,-.045,half*2,.04,.14)
  box(p,metal,0,.043,-.045,half*2,.008,.012)
  // Each door runs in its own track, and the two overlap at the middle.
  const width=half+.02,bottom=.045,height=top-bottom-.012,stile=.085
  const glass=basic(0xf4fbff,{transparent:true,opacity:.07,depthWrite:false})
  for(const s of [-1,1]){
    const door=group(p,s*(half-width/2-.02),bottom,s<0?-.022:-.07)
    for(const e of [-1,1])box(door,white,e*(width-stile)/2,height/2,0,stile,height,.04,.006)
    box(door,white,0,.065,0,width-stile,.13,.038)
    box(door,white,0,height-.045,0,width-stile,.09,.038)
    plane(door,glass,0,height/2,0,width-stile*2,height-.2)
    if(s<0){
      box(door,metal,-(width-stile)/2,.98,.024,.034,.2,.012,.004)
      box(door,metal,-(width-stile)/2,.98,.052,.018,.15,.018,.006)
    }
  }
  const linen=texture(256,512,(c,w,h)=>{
    c.fillStyle='#8b9996';c.fillRect(0,0,w,h)
    for(let i=0;i<900;i++){
      c.fillStyle=i%2?'#ffffff12':'#1c2b3012'
      if(i%3)c.fillRect(Math.random()*w,Math.random()*h,1,30+Math.random()*120)
      else c.fillRect(Math.random()*w,Math.random()*h,20+Math.random()*60,1)
    }
    grain(c,w,h,18)
  })
  const cloth=material(0xffffff,{map:linen,side:T.DoubleSide,roughness:.95})
  // The curtains start open, gathered beside the doors and clear of the glass.
  const stack=.42,rod=half+stack+.17,finial=material(0xf2f0ea,{roughness:.3})
  for(const s of [-1,1]){
    curtain(p,cloth,s*(half+stack/2+.07),stack)
    ball(p,finial,s*rod,2.325,.135,.036)
    box(p,metal,s*(rod-.05),2.325,.07,.016,.016,.14)
  }
  cyl(p,metal,0,2.325,.135,.011,rod*2).rotation.z=pi/2
  readingCorner(p)
}
// The near end of the right wall, past the curtain: a framed print, a floor
// lamp in the corner and a lattice-back armchair turned toward the table.
// Coordinates are the right wall's own: x toward the entry, z into the room.
const espresso=timber('#35211c')
function comicPrint(){
  // An original ink drawing in the style of a comic cover, with sideways
  // lettering. It has the proportions of the mat's opening and fills it.
  return texture(490,700,(c,w,h)=>{
    const ink='#17171a',paper='#eeece6'
    c.fillStyle=paper;c.fillRect(0,0,w,h)
    // Speed lines burst from behind the leaping figure.
    c.fillStyle=ink
    for(let i=0;i<46;i++){
      const a=i/46*2*pi+Math.sin(i*7)*.04,wide=.018+.018*Math.abs(Math.sin(i*3))
      c.beginPath();c.moveTo(165+80*Math.cos(a),270+80*Math.sin(a))
      c.lineTo(165+720*Math.cos(a-wide),270+720*Math.sin(a-wide))
      c.lineTo(165+720*Math.cos(a+wide),270+720*Math.sin(a+wide));c.fill()
    }
    // Halftone dots shade the lower left.
    for(let y=430;y<h;y+=11)for(let x=(y%2)*5;x<250;x+=11){
      c.beginPath();c.arc(x,y,1+4*(y-430)/270,0,2*pi);c.fill()
    }
    const stroke=(points,width,color=ink)=>{
      c.strokeStyle=color;c.lineWidth=width;c.lineCap=c.lineJoin='round'
      c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()
    }
    c.save();c.translate(-30,-110);c.scale(1.15,1.15)
    // Each limb gets a paper outline first so that it reads against the lines.
    const limbs=[[[120,300],[185,345],[205,420]],[[125,300],[70,255],[96,196]],[[135,305],[205,270],[262,222]],
      [[205,415],[150,470],[60,474]],[[205,415],[262,470],[236,560]]]
    for(const limb of limbs)stroke(limb,50,paper)
    c.fillStyle=paper;c.beginPath();c.arc(142,262,35,0,2*pi);c.fill()
    for(const limb of limbs)stroke(limb,34)
    c.fillStyle=ink;c.beginPath();c.arc(142,262,26,0,2*pi);c.fill()
    for(const [x,y] of [[132,258],[150,262]]){c.fillStyle=paper;c.fillRect(x,y,10,4)}
    stroke([[150,322],[188,362],[194,408]],4,paper)
    c.restore()
    // Sideways title panels fill the upper right.
    const panel=(x,y,pw,ph,text,size,dark)=>{
      c.fillStyle=dark?ink:paper;c.fillRect(x,y,pw,ph)
      c.strokeStyle=ink;c.lineWidth=5;c.strokeRect(x,y,pw,ph)
      c.save();c.translate(x+pw/2,y+ph/2);c.rotate(pi/2)
      c.fillStyle=dark?paper:ink;c.textAlign='center';c.textBaseline='middle'
      c.font='900 '+size+'px Arial Black, Arial, sans-serif';c.fillText(text,0,0,ph-14);c.restore()
    }
    panel(402,3,85,330,'WICKLOW',60)
    panel(306,3,96,176,'ACE',66,true)
    panel(306,179,96,154,'28',76)
    // A face with a heavy fringe looks out of the lower right.
    c.save();c.translate(w,h);c.scale(1.2,1.2);c.translate(-w,-h)
    c.fillStyle=ink;c.beginPath();c.moveTo(240,h)
    c.bezierCurveTo(232,480,262,404,362,404);c.bezierCurveTo(466,404,486,500,480,h);c.fill()
    c.fillStyle=paper;c.beginPath();c.moveTo(288,500)
    c.quadraticCurveTo(364,474,444,502);c.bezierCurveTo(452,590,424,650,374,674)
    c.bezierCurveTo(316,650,286,590,288,500);c.fill()
    c.fillStyle=ink
    for(let i=0;i<9;i++){
      c.beginPath();c.moveTo(280+i*19,470);c.lineTo(302+i*19,470)
      c.lineTo(290+i*18.5,530-Math.abs(i-4)*3+(i%2)*9);c.fill()
    }
    for(const s of [-1,1]){
      const x=368+s*39
      stroke([[x-22,543],[x,534],[x+22,543]],6)
      c.beginPath();c.ellipse(x,552,17,8,0,0,2*pi);c.fill()
      c.fillStyle=paper;c.beginPath();c.arc(x+5,549,3.5,0,2*pi);c.fill();c.fillStyle=ink
    }
    stroke([[372,560],[380,594],[366,598]],4)
    c.beginPath();c.moveTo(340,622);c.quadraticCurveTo(358,612,369,618)
    c.quadraticCurveTo(382,612,400,622);c.quadraticCurveTo(370,646,340,622);c.fill()
    c.restore()
    grain(c,w,h,10)
  })
}
function framedPrint(p,x,y){
  const w=.46,h=.62,black=material(0x1d1b1c,{roughness:.45})
  const frame=group(p,x,y,.004)
  for(const s of [-1,1]){
    box(frame,black,s*(w-.024)/2,0,.016,.024,h,.032,.003)
    box(frame,black,0,s*(h-.024)/2,.016,w,.024,.032,.003)
  }
  box(frame,0xf1eee4,0,0,.009,w-.03,h-.03,.012)
  box(frame,black,0,-.005,.0155,.296,.416,.002)
  plane(frame,material(0xffffff,{map:comicPrint()}),0,-.005,.0172,.28,.4)
}
function wallPlate(p,x,y,kind){
  const white=material(0xf0ede5,{roughness:.45}),plate=group(p,x,y,.004)
  box(plate,white,0,0,0,.074,.118,.008,.003)
  if(kind==='switch')box(plate,white,0,.004,.01,.01,.022,.016,.002).rotation.x=-.4
  if(kind==='outlet')for(const s of [-1,1]){
    box(plate,white,0,s*.024,.004,.034,.03,.004,.0015)
    for(const e of [-1,1])box(plate,metal,e*.007,s*.024+.003,.0062,.0022,.009,.001)
  }
}
function floorLamp(p,x,z){
  const dark=material(0x2b2423,{metalness:.25,roughness:.5}),top=1.86
  cyl(p,dark,x,.014,z,.135,.028,.128)
  cyl(p,dark,x,.9,z,.015,1.76)
  cyl(p,dark,x,1.745,z,.024,.05)
  // The bowl on top throws cool light up the wall.
  cyl(p,dark,x,top-.05,z,.028,.1,.108)
  cyl(p,basic(0xf6faff),x,top+.001,z,.1,.002)
  light(p,0xbfd8ff,1.7,x-.05,top+.2,z+.08,3.6)
  glow(p,x,top+.1,z,.75,0xcfe2ff,.5)
  // The reading light hangs off a side arm toward the curtain.
  const y=1.2,sx=x-.125,sz=z+.03
  const arm=cyl(p,dark,(x+sx)/2+.015,y,(z+sz)/2,.007,.19)
  arm.rotation.set(0,Math.atan2(.03,.125),pi/2)
  cyl(p,dark,sx,y-.005,sz,.026,.05)
  cyl(p,dark,sx,y+.032,sz,.007,.03)
  cyl(p,basic(0xfff3d6),sx,y-.095,sz,.082,.135,.036)
  light(p,0xffb35a,1.1,sx,y-.13,sz+.04,2.4)
  glow(p,sx,y-.09,sz,.62,0xffb04e,.5)
  shadow(p,x,.012,z,.5,.5)
}
// A flat bent-wood part: a strip that follows points in the chair's side view.
function bentStrip(p,mat,x,points,width,thick){
  const line=new T.CatmullRomCurve3(points.map(([z,y])=>new T.Vector3(z,y,0)),false,'centripetal')
  const left=[],right=[]
  for(let i=0;i<=40;i++){
    const at=line.getPointAt(i/40),t=line.getTangentAt(i/40)
    left.push(new T.Vector2(at.x-t.y*width/2,at.y+t.x*width/2))
    right.unshift(new T.Vector2(at.x+t.y*width/2,at.y-t.x*width/2))
  }
  const geo=new T.ExtrudeGeometry(new T.Shape([...left,...right]),{depth:thick,bevelEnabled:false})
  mesh(p,geo,mat,x+thick/2,0,0).rotation.y=-pi/2
}
function armchair(p,x,z,angle){
  const chair=group(p,x,0,z)
  chair.rotation.y=angle
  const side=.262
  for(const s of [-1,1]){
    // Each front leg rises past the seat and bends back to become the arm.
    bentStrip(chair,espresso,s*side,[[.235,0],[.24,.25],[.238,.45],[.2,.575],[.1,.655],[-.05,.685],[-.262,.672]],.042,.046)
    bentStrip(chair,espresso,s*(side-.036),[[-.315,0],[-.262,.22],[-.24,.45],[-.262,.68],[-.33,.93]],.042,.032)
    box(chair,espresso,s*(side-.02),.39,-.005,.026,.06,.46)
    box(chair,espresso,s*(side-.02),.2,-.012,.02,.03,.5)
  }
  box(chair,espresso,0,.39,.228,side*2-.03,.06,.026)
  box(chair,espresso,0,.39,-.235,side*2-.06,.06,.026)
  // The lattice leans back with the posts.
  const back=group(chair,0,.55,-.25),wide=side*2-.1,rows=4,columns=5,tall=.35
  back.rotation.x=-.2
  box(back,espresso,0,tall+.012,-.005,wide+.09,.052,.03,.005)
  for(let i=0;i<rows;i++)box(back,espresso,0,i*tall/rows,0,wide+.02,i?.015:.026,.02)
  for(let i=1;i<columns;i++)box(back,espresso,(i/columns-.5)*wide,tall/2,.001,.015,tall,.018)
  const fabric=texture(512,512,(c,w,h)=>{
    c.fillStyle='#a3bcaa';c.fillRect(0,0,w,h)
    c.lineCap='round'
    const branch=(x,y,a,length,width)=>{
      if(length<16)return
      const bend=a+(Math.random()-.5)*.35,ex=x+Math.cos(bend)*length,ey=y+Math.sin(bend)*length
      c.strokeStyle='#dcc08c';c.lineWidth=width
      c.beginPath();c.moveTo(x,y)
      c.quadraticCurveTo(x+Math.cos(a)*length*.6,y+Math.sin(a)*length*.6,ex,ey);c.stroke()
      branch(ex,ey,bend+.12,length*.76,width*.8)
      branch(ex,ey,bend+(Math.random()<.5?-.6:.6),length*.62,width*.7)
    }
    for(const [x,y,a] of [[30,500,-1],[260,520,-1.35],[500,470,-2.3],[20,210,-.5],[330,250,-1.1]])branch(x,y,a,92,11)
    grain(c,w,h,14)
  })
  box(chair,material(0xffffff,{map:fabric,roughness:.95}),0,.445,.0,side*2-.055,.075,.455,.028)
  shadow(chair,0,.013,-.02,.95,.95)
}
function readingCorner(p){
  framedPrint(p,2.15,1.72)
  wallPlate(p,1.75,1.2,'switch')
  wallPlate(p,1.82,.32,'outlet')
  wallPlate(p,1.97,.32)
  const entryWall=group(p,2.8,0,.32)
  entryWall.rotation.y=-pi/2
  wallPlate(entryWall,0,.36)
  const cord=[[1.82,.3,.012],[1.822,.27,.04],[1.815,.15,.045],[1.84,.03,.06],[1.95,.006,.12],[2.15,.006,.15],[2.42,.006,.2]]
  mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(cord.map(v=>new T.Vector3(...v))),60,.0035,6),0xe9e5da)
  box(p,0xe9e5da,1.82,.3,.018,.024,.024,.022,.004)
  floorLamp(p,2.57,.23)
  armchair(p,2.16,.6,-.84)
}
// The sofa floats in front of the kitchen doorway. The passage behind it
// connects the kitchen to the laundry doorway on the panelled side wall.
export const tableArea=group(scene,-.38,0,.14)
function couch(){
  const sofa=group(tableArea,-.19,0,1.155)
  sofa.rotation.y=pi
  const weave=texture(512,256,(c,w,h)=>{
    c.fillStyle='#5b554d';c.fillRect(0,0,w,h)
    for(let i=0;i<w;i+=2){
      c.fillStyle='#00000010';c.fillRect(i,0,1,h)
      c.fillStyle='#ffffff11';c.fillRect(0,i,w,1)
    }
    grain(c,w,h,40)
  })
  const cloth=material(0xffffff,{map:weave})
  // Every seat cushion is the same square: three along the main section, one in
  // the corner and one more past it, so the leg is two squares long. Coordinates
  // are the sofa's own: x toward the side wall, z toward the table.
  const seat=.8,wall=1.785,rear=-.272
  const start=wall-seat*4,front=rear+seat,end=front+seat
  const cushion=(x,z)=>box(sofa,cloth,x,.434,z,seat-.005,.173,seat-.005,.061)
  for(let i=0;i<4;i++){
    const x=start+seat*(i+.5)
    cushion(x,rear+seat/2)
    const back=group(sofa,x,.723,-.226)
    back.rotation.x=-.17
    box(back,cloth,0,0,0,seat+.004,.575,.229,.073)
    box(back,0x3d3832,0,.268,.035,seat-.066,.009,.015,.004)
  }
  cushion(wall-seat/2,front+seat/2)
  const outer=wall+.182,depth=front-.02+.46
  box(sofa,cloth,(start+outer)/2,.265,depth/2-.46,outer-start,.285,depth,.065)
  box(sofa,cloth,wall-seat/2,.265,(front+end)/2-.08,seat-.04,.285,seat+.12,.065)
  box(sofa,cloth,(start+outer)/2,.582,-.386,outer-start,.66,.182,.048)
  // Matching low arms close the window end and the side wall. The wall arm stops
  // where the leg's two cushions meet, so the last one has no arm or back.
  const arm=(x,from,to)=>{
    box(sofa,cloth,x,.458,(from+to)/2,.182,.615,to-from,.045)
    box(sofa,cloth,x,.751,(from+to)/2,.186,.046,to-from-.004,.022)
  }
  const armX=start-.091
  arm(armX,-.485,front)
  arm(wall+.091,-.31,front)
  for(const [x,z] of [[armX+.07,-.35],[armX+.07,front-.13],[outer-.12,-.35],[outer-.12,front-.13],
    [wall-.12,end-.14],[wall-seat+.12,end-.14]])box(sofa,walnut,x,.09,z,.088,.18,.088,.015)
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
    v.setXYZ(i,armX+.005+Math.sign(u)*(Math.min(Math.abs(u),.117)+Math.sin(edge*6)*.051)+fold,
      .834-edge+fold+.016*Math.cos(z*14),z+.061)
  }
  throwGeo.computeVertexNormals()
  const blanket=new T.Mesh(throwGeo,material(0xc9bdb3,{side:T.DoubleSide}))
  blanket.castShadow=blanket.receiveShadow=true
  sofa.add(blanket)
  shadow(sofa,(armX+outer)/2,.012,.03,4.9,2.05)
  shadow(sofa,wall-seat/2,.013,.56,1.75,2.55)
}
// A woven-top bench stands along the side wall, clear of the couch, with room
// for a chair between it and the table. The poker case sits on benchTop.
const benchSize=[.42,.45,1.15]
export const benchTop=group(tableArea,-1.98,benchSize[1]+.004,-1.15)
function bench(){
  const [w,h,d]=benchSize
  const maple=timber('#d3a261'),navy=material(0x26345a,{roughness:.95})
  const frame=group(benchTop,0,-h-.004,0)
  const post=.05
  for(const x of [-1,1])for(const z of [-1,1])
    box(frame,maple,x*(w-post)/2,h/2,z*(d-post)/2,post,h,post,.006)
  for(const x of [-1,1])box(frame,maple,x*(w-.03)/2,h-.045,0,.03,.07,d-post,.004)
  for(const z of [-1,1])box(frame,maple,0,h-.045,z*(d-.03)/2,w-post,.07,.03,.004)
  box(frame,maple,0,.15,0,w-.03,.022,d-.05,.005)
  // Wide webbing goes over and under, then wraps the frame between the posts.
  const across=8,along=24,cell=48
  const map=texture(across*cell,along*cell,(c,tw,th)=>{
    c.fillStyle='#10182e';c.fillRect(0,0,tw,th)
    for(let i=0;i<across;i++)for(let j=0;j<along;j++){
      const over=(i+j)%2,x=i*cell,y=j*cell
      const g=over?c.createLinearGradient(x,y,x+cell,y):c.createLinearGradient(x,y,x,y+cell)
      const [edge,mid]=over?['#1d2949','#3b4d7c']:['#18223f','#2c3b66']
      g.addColorStop(0,edge);g.addColorStop(.5,mid);g.addColorStop(1,edge)
      c.fillStyle=g
      if(over)c.fillRect(x,y+2,cell,cell-4)
      else c.fillRect(x+2,y,cell-4,cell)
    }
    grain(c,tw,th,20)
  })
  const tw=w-.036,td=d-.036
  box(frame,navy,0,h-.006,0,tw,.014,td,.004)
  plane(frame,material(0xffffff,{map,roughness:.95}),0,h+.0015,0,tw-.004,td-.004,true)
  const sx=(w-2*post)/(across-1),sz=(d-2*post)/(along-1)
  for(const s of [-1,1]){
    for(let i=0;i<across-1;i++)box(frame,navy,(i-(across-2)/2)*sx,h-.028,s*(d/2-.008),sx*.72,.058,.02,.003)
    for(let j=0;j<along-1;j++)box(frame,navy,s*(w/2-.008),h-.028,(j-(along-2)/2)*sz,.02,.058,sz*.72,.003)
  }
  shadow(frame,0,.014,0,.85,1.65)
}
function sideWall(p){
  const ash=material(0xc9a983,{side:T.DoubleSide})
  picture(p,0,1.8,.74,.85,.1,abstractPrint(),ash,.02,.028)
  laundry(p)
}
// An open doorway beside the entry corner. Its white door is swung back against
// the entry wall, and the red back door is at the far end of the laundry room.
// The door hangs on this hinge. It starts open.
export const laundryHinge=new T.Group()
// An unseen panel in the doorway, so clicking the opening works like the door.
export const laundryOpening=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({visible:false}))
export const doorOpen=-1.42
const laundryDoor=[-2.7,-1.87,2.1]
function laundry(p){
  const [from,to,top]=laundryDoor,white=material(0xf0ece2,{roughness:.55}),steel=material(0xb9b2a6,{metalness:.4,roughness:.35})
  for(const x of [from-.035,to+.035])box(p,white,x,(top+.07)/2,.012,.07,top+.07,.04,.004)
  box(p,white,(from+to)/2,top+.035,.014,to-from+.14,.07,.044,.004)
  for(const x of [from+.008,to-.008])box(p,white,x,top/2,-.065,.016,top,.13)
  box(p,white,(from+to)/2,top-.008,-.065,to-from,.016,.13)
  box(p,walnut,(from+to)/2,.004,-.06,to-from,.012,.13)
  // The door's own x runs from its hinges to its handle.
  const door=laundryHinge,wide=to-from-.03
  p.add(door)
  door.position.set(from+.02,.012,.035)
  door.rotation.y=doorOpen
  p.add(laundryOpening)
  laundryOpening.position.set((from+to)/2,top/2,.01)
  laundryOpening.scale.set(to-from,top,1)
  box(door,white,wide/2,top/2-.01,0,wide,top-.03,.036,.003)
  for(const side of [-1,1]){
    for(const [y,h] of [[.53,.72],[1.43,.88]])for(const e of [-1,1])
      box(door,0xe2ddd1,wide/2+e*.175,y,side*.0175,.24,h,.006,.002)
    cyl(door,steel,wide-.065,.97,side*.024,.029,.012).rotation.x=pi/2
    cyl(door,steel,wide-.065,.97,side*.04,.01,.04).rotation.x=pi/2
    ball(door,steel,wide-.065,.97,side*.066,.028,.028,.02)
  }
  // The room behind sits just outside the wall. x runs away from the entry.
  const left=-2.86,right=-.85,back=-2.15,mid=(left+right)/2,span=right-left,deep=back+.11
  // The walls are flat matte. Most of their brightness is even, since a lamp this
  // close would leave a shiny-looking patch.
  const matte=(color,glow)=>material(color,{roughness:1,emissive:color,emissiveIntensity:glow}),paint=matte(0xb3aaa7,.3)
  box(p,0x4a3a30,mid,-.035,deep/2-.11,span,.07,-deep)
  box(p,matte(0xcfcbc8,.34),mid,2.5,deep/2-.11,span,.05,-deep)
  box(p,paint,mid,1.25,back-.03,span,2.5,.06)
  for(const x of [left-.03,right+.03])box(p,paint,x,1.25,deep/2-.11,.06,2.5,-deep)
  box(p,white,mid,.05,back+.01,span,.1,.02)
  // The back door: bright red, with a lace curtain over its window.
  const red=material(0xcb1f3d,{roughness:.5}),exit=group(p,-2.3,0,back)
  for(const s of [-1,1])box(exit,red,s*.445,1.03,.02,.06,2.06,.05)
  box(exit,red,0,2.06,.02,.95,.06,.05)
  box(exit,red,0,1.015,.012,.83,2.03,.04)
  for(let i=0;i<3;i++)box(exit,red,0,.24+i*.27,.036,.64,.19,.014,.005)
  const lace=texture(330,430,(c,w,h)=>{
    c.fillStyle='#fbfbff';c.fillRect(0,0,w,h)
    for(let x=0;x<w;x+=22){c.fillStyle='#dfe4f066';c.fillRect(x,0,9,h)}
    for(let i=0;i<70;i++){
      const x=Math.random()*w,y=h*.76+Math.random()*h*.2
      c.fillStyle=['#e58a98','#9fc49a','#8fb2d8','#f0c9a0'][i%4]
      c.beginPath();c.ellipse(x,y,9,6,Math.random()*3,0,2*pi);c.fill()
    }
    c.fillStyle='#e9ecf5';for(let x=11;x<w;x+=22){c.beginPath();c.arc(x,h-3,10,0,2*pi);c.fill()}
  })
  plane(exit,basic(0xffffff,{map:lace}),0,1.47,.0335,.6,.8)
  for(const s of [-1,1])box(exit,red,s*.31,1.47,.036,.022,.84,.014)
  for(const s of [-1,1])box(exit,red,0,1.47+s*.41,.036,.64,.022,.014)
  ball(exit,brass,.345,.96,.06,.028);cyl(exit,brass,.345,1.08,.038,.024,.02).rotation.x=pi/2
  // A top-loading washer stands to the right, with a shelf above it.
  const washer=group(p,-1.42,0,-1.55),shell=material(0xf1f1f4,{roughness:.35})
  box(washer,shell,0,.47,0,.68,.92,.68,.025)
  box(washer,0xd6d8df,.0,.934,.05,.56,.012,.5,.005)
  box(washer,shell,0,1.0,-.28,.68,.16,.12,.03)
  box(washer,0x4c5059,0,1.01,-.217,.6,.09,.006)
  for(const x of [-.2,.05,.2])cyl(washer,steel,x,1.01,-.207,.027,.02).rotation.x=pi/2
  box(p,white,-1.4,1.62,back+.16,1.02,.025,.3)
  const rug=texture(420,560,(c,w,h)=>{
    c.fillStyle='#cfcfda';c.fillRect(0,0,w,h)
    for(const [x,y,rw,rh,color] of [[0,0,120,110,'#5a3a48'],[300,60,120,120,'#4a2b35'],[250,330,170,110,'#3f5688'],[0,400,130,160,'#8f93a8'],[150,190,130,90,'#e6e6ee']]){
      c.fillStyle=color;c.fillRect(x,y,rw,rh)
    }
    grain(c,w,h,26)
  })
  plane(p,material(0xffffff,{map:rug,roughness:1}),-2.28,.006,-1.35,.8,1.05,true)
  const matting=texture(256,160,(c,w,h)=>{
    c.fillStyle='#57483b';c.fillRect(0,0,w,h);c.strokeStyle='#3a2e25';c.lineWidth=4
    for(let x=-h;x<w;x+=14){c.beginPath();c.moveTo(x,0);c.lineTo(x+h,h);c.moveTo(x+h,0);c.lineTo(x,h);c.stroke()}
    grain(c,w,h,20)
  })
  plane(p,material(0xffffff,{map:matting,roughness:1}),-2.28,.007,-.46,.78,.5,true)
  // Its reach ends at the doorway so it can't brighten the poker room.
  light(p,0xeaf0ff,.9,-1.85,1.45,-1.15,1.6)
}
// Rooms past the kitchen are lit by nothing but these colors. Each side of a
// block gets its own shade, so the shapes still read.
const shadedCube=new T.BoxGeometry()
{
  const tint=[]
  for(const v of [.86,.8,1.08,.55,1,.7])for(let i=0;i<12;i++)tint.push(v)
  shadedCube.setAttribute('color',new T.Float32BufferAttribute(tint,3))
}
const blockColors=new Map()
function block(p,color,x,y,z,w,h,d){
  if(!blockColors.has(color))blockColors.set(color,basic(color,{vertexColors:true}))
  const o=mesh(p,shadedCube,blockColors.get(color),x,y,z)
  o.scale.set(w,h,d)
  return o
}
// A cabinet door with a raised panel, facing +z. Tall ones get an arched top.
function cabinetDoor(p,wood,x,y,z,w,h,arch=0){
  const door=group(p,x,y,z)
  box(door,wood,0,0,0,w,h,.02,.003)
  const a=w/2-.05,b=h/2-.055,shape=new T.Shape()
  shape.moveTo(-a,-b);shape.lineTo(a,-b);shape.lineTo(a,b-arch)
  if(arch)shape.bezierCurveTo(a*.5,b-arch,a*.55,b,0,b).bezierCurveTo(-a*.55,b,-a*.5,b-arch,-a,b-arch)
  else shape.lineTo(-a,b)
  mesh(door,new T.ExtrudeGeometry(shape,{depth:.004,bevelThickness:.007,bevelSize:.012,bevelSegments:2,curveSegments:8}),wood,0,0,.008)
  return door
}
function stool(p,x,z){
  const o=group(p,x,0,z),wood=0xc79a63,steel=material(0xb9b2a6,{metalness:.5,roughness:.3})
  box(o,wood,0,.665,0,.4,.035,.34,.017)
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      const leg=cyl(o,wood,s*.165,.325,t*.135,.017,.655)
      leg.rotation.set(t*-.06,0,s*.06)
    }
    box(o,wood,s*.172,.2,0,.018,.025,.28)
    box(o,steel,0,.25,s*.142,.34,.022,.016)
  }
  shadow(p,x,.006,z,.6,.55)
}
// The kitchen sits behind the entry wall. From the doorway, x runs from the
// refrigerator side on the left to the office side on the right, and -z runs
// away from the poker room. Only what can be seen through the doorway is built.
function kitchen(p){
  const honey=timber('#b9762f'),paint=0xc9bfb3,white=material(0xeeeae4,{roughness:.6})
  const steel=material(0xb4aea6,{metalness:.45,roughness:.32})
  const left=-2.65,right=1.15,back=-3.5,thick=.12,high=2.6,mid=(left+right)/2,span=right-left
  planks(p,mid,(back-thick)/2,span,thick-back,260)
  // The ceiling stops inside the wall so it doesn't show in the poker room.
  box(p,0xe9dcc9,mid,high+.03,(back-thick)/2-.03,span+.2,.06,thick-back-.06)
  box(p,paint,left-.05,high/2,back/2-.06,.1,high,-back)
  // The back wall holds a hall doorway, a picture and a wide pass-through.
  const hall=[-2,-1.35,2.08],pass=[-.75,1,1.02,2.12],wz=back-thick/2
  const wall=(from,to,low,top)=>box(p,paint,(from+to)/2,(low+top)/2,wz,to-from,top-low,thick)
  wall(left,hall[0],0,high);wall(hall[0],hall[1],hall[2],high);wall(hall[1],pass[0],0,high)
  wall(pass[0],pass[1],0,pass[2]);wall(pass[0],pass[1],pass[3],high);wall(pass[1],right,0,high)
  for(const [from,to] of [[left,hall[0]],[hall[1],right]])box(p,white,(from+to)/2,.05,back+.008,to-from,.1,.016)
  // A speckled stone counter runs through the opening, with stools under it.
  const stone=texture(1024,256,(c,w,h)=>{
    c.fillStyle='#cdbfa8';c.fillRect(0,0,w,h)
    for(let i=0;i<5200;i++){
      c.fillStyle=['#a8947a66','#efe6d455','#7d6a5688','#d9b98a66'][i%4]
      c.beginPath();c.ellipse(Math.random()*w,Math.random()*h,1+Math.random()*5,1+Math.random()*3,Math.random()*3,0,2*pi);c.fill()
    }
  })
  box(p,material(0xffffff,{map:stone,roughness:.22}),.125,1.04,back+.02,1.78,.04,.68,.006)
  stool(p,-.32,back+.42);stool(p,.5,back+.44)
  // A dark openwork bowl sits on the counter.
  const bowl=material(0x2b1d17,{side:T.DoubleSide,roughness:.5})
  mesh(p,new T.CylinderGeometry(.13,.085,.075,24,1,true),bowl,.2,1.099,back-.02)
  cyl(p,bowl,.2,1.066,back-.02,.085,.008)
  ring(p,bowl,.2,1.137,back-.02,.13,.007)
  // The white cabinet with a butcher-block top stands beside the pass-through.
  const island=group(p,-1.06,0,back+.42)
  box(island,honey,0,.045,0,.5,.09,.76)
  box(island,white,0,.49,0,.54,.82,.8,.004)
  box(island,honey,0,.92,.01,.62,.045,.88,.006)
  cabinetDoor(island,white,0,.79,.41,.5,.15)
  for(const s of [-1,1])cabinetDoor(island,white,s*.128,.4,.41,.246,.58)
  cyl(island,white,.04,1.075,-.2,.062,.26)
  cyl(island,steel,.04,.948,-.2,.085,.01);cyl(island,steel,.04,1.22,-.2,.006,.05)
  shadow(p,-1.06,.005,back+.42,.95,1.2)
  // Three painted chili peppers in a black frame.
  const peppers=texture(330,280,(c,w,h)=>{
    c.fillStyle='#f3eee2';c.fillRect(0,0,w,h)
    for(const [x,color,lean] of [[85,'#4d7a35',.16],[165,'#c8452a',-.05],[245,'#dd8a2b',-.16]]){
      c.save();c.translate(x,140);c.rotate(lean)
      c.fillStyle=color;c.beginPath();c.moveTo(-17,-58);c.bezierCurveTo(-24,10,-12,48,8,72);c.bezierCurveTo(16,30,24,-10,17,-58);c.fill()
      c.strokeStyle='#587038';c.lineWidth=6;c.beginPath();c.moveTo(0,-56);c.quadraticCurveTo(2,-74,10,-82);c.stroke()
      c.restore()
    }
  })
  const print=group(p,-1.04,1.72,back+.014)
  box(print,0x1d1815,0,0,0,.31,.27,.026)
  plane(print,material(0xffffff,{map:peppers}),0,0,.0135,.265,.225)
  // The refrigerator's side faces the doorway, with papers stuck to it.
  const fridge=group(p,-1.17,0,-.53)
  box(fridge,material(0x67635f,{roughness:.6}),0,.9,.04,.92,1.76,.72,.008)
  for(const s of [-1,1]){
    box(fridge,steel,s*.232,.91,-.365,.456,1.74,.075,.012)
    cyl(fridge,steel,s*.05,1.05,-.435,.013,.8)
  }
  const page=texture(256,340,(c,w,h)=>{
    c.fillStyle='#eae6de';c.fillRect(0,0,w,h);c.fillStyle='#77726c'
    for(let y=26;y<h-90;y+=13)c.fillRect(20,y,(w-40)*(.55+Math.random()*.45),4)
    c.fillRect(26,h-76,64,54);c.fillRect(w-88,h-76,56,56)
  })
  const note=(z,y,w,h,mat,lean=0)=>{
    const o=plane(fridge,mat,.4625+Math.abs(lean)*.01,y,z,w,h)
    o.rotation.set(0,pi/2,lean,'YXZ')
  }
  note(.02,1.36,.2,.27,material(0xffffff,{map:page}),.05);note(.06,1.33,.2,.27,material(0xcfc8bc),.24)
  note(.31,1.4,.07,.13,material(0xe2ddd2));note(-.2,1.53,.09,.055,material(0xe8e4dc));note(.17,1.5,.07,.05,material(0x4d6a94),.1)
  const magnet=cyl(fridge,0x9c2f2c,.464,1.6,.26,.042,.008);magnet.rotation.z=pi/2
  box(fridge,0x3a3029,.47,1.5,.02,.016,.04,.08)
  // Oak cabinets hang over the refrigerator, and a tall one fills the far corner.
  box(p,honey,-1.17,2.17,-.36,.92,.62,.5);box(p,honey,-1.17,2.51,-.37,.98,.06,.56)
  const pantry=group(p,left,0,back+.4)
  pantry.rotation.y=pi/2
  box(pantry,honey,0,1.27,.29,.78,2.38,.58);box(pantry,honey,0,2.49,.3,.84,.07,.64)
  box(pantry,walnut,0,.05,.27,.78,.1,.54)
  for(const s of [-1,1]){
    cabinetDoor(pantry,honey,s*.188,1.86,.59,.36,1.08,.075)
    cabinetDoor(pantry,honey,s*.188,.72,.59,.36,1.12)
    for(const y of [1.42,1.2])cyl(pantry,steel,s*.045,y,.622,.007,.09)
  }
  // On the right, a white-framed doorway leads to a blue office.
  const door=[-.75,-1.55,2.06],side=(from,to,low,top)=>box(p,paint,right+.05,(low+top)/2,(from+to)/2,.1,top-low,from-to)
  side(-.06,door[0],0,high);side(door[1],back-thick,0,high);side(door[0],door[1],door[2],high)
  for(const z of [door[0]+.035,door[1]-.035])box(p,white,right-.008,1.065,z,.03,2.13,.07)
  box(p,white,right-.008,2.095,-1.15,.03,.07,.94)
  block(p,0x7d929d,2.2,1.3,-1.2,.04,2.6,2.2)
  for(const z of [-.12,-2.28])block(p,0x74889a,1.7,1.3,z,.98,2.6,.04)
  block(p,0xa9743f,1.7,-.03,-1.2,1,.06,2.2);block(p,0xb9c3c6,1.7,2.6,-1.2,1,.04,2.2)
  const glass=group(p,right+.12,0,door[1]+.02)
  glass.rotation.y=-.35
  for(const x of [.05,.71])block(glass,0xdfe3e2,x,1.02,0,.1,2.02,.035)
  for(const [y,h] of [[.12,.22],[1.96,.14]])block(glass,0xdfe3e2,.38,y,0,.6,h,.035)
  block(glass,0x9fb2b6,.38,1.06,0,.58,1.68,.012)
  dining(p,back-thick)
  hallway(p,back-thick)
  // A pair of dark spotlights on the ceiling light the room.
  for(const x of [-.7,.15]){cyl(p,metal,x,high-.02,-1.9,.05,.04);cyl(p,metal,x,high-.09,-1.9,.035,.11,.028)}
  light(p,0xffc27c,5.5,-.45,1.75,-1.9,3.2)
}
// The dining room shows through the pass-through.
function dining(p,front){
  const left=-.85,right=2.6,back=-7,mid=(left+right)/2,span=right-left,deep=front-back,cz=(front+back)/2
  const lampX=-.5,wide=1024,tall=Math.round(wide*2.6/span)
  const at=x=>(x-left)/span*wide
  const wall=texture(wide,tall,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,w,0)
    g.addColorStop(0,'#a3aaa2');g.addColorStop(1,'#8d9aa0');c.fillStyle=g;c.fillRect(0,0,w,h)
    const y=h*(1-1.28/2.6),warm=c.createRadialGradient(at(lampX),y,10,at(lampX),y,360)
    warm.addColorStop(0,'#ffe7a8f5');warm.addColorStop(.3,'#f7cd8099');warm.addColorStop(1,'#f2c27a00')
    c.fillStyle=warm;c.fillRect(0,0,w,h);grain(c,w,h,5)
  })
  plane(p,basic(0xffffff,{map:wall}),mid,1.3,back,span,2.6)
  const boards=texture(900,900,(c,w,h)=>{
    for(let y=0;y<h;y+=20)for(let x=-Math.random()*300;x<w;){
      const long=180+Math.random()*320,v=.86+Math.random()*.24
      c.fillStyle=`rgb(${176*v},${118*v},${62*v})`;c.fillRect(x,y,long-1.5,19);x+=long
    }
    grain(c,w,h,10)
  })
  plane(p,basic(0xffffff,{map:boards}),mid,0,cz,span,deep,true)
  // The ceiling keeps the key light from shining back through the pass-through.
  block(p,0xd8ccb4,mid,2.63,cz,span,.06,deep).castShadow=true
  block(p,0x93a4ab,left-.02,1.3,cz,.04,2.6,deep)
  block(p,0x8f9da3,right+.02,1.3,cz,.04,2.6,deep)
  block(p,0xe6e2d8,mid,.05,back+.01,span,.1,.02)
  // The wall on the left has a cased opening to the front hall and a canvas.
  for(const z of [-4.12,-4.98])block(p,0xe3e0d8,left+.012,1.04,z,.03,2.08,.07)
  block(p,0xe3e0d8,left+.012,2.1,-4.55,.03,.07,.93)
  block(p,0x59605f,left+.002,1.03,-4.55,.006,2.06,.8)
  block(p,0xb9b8b0,left+.006,.99,-4.68,.006,1.98,.5)
  block(p,0x8a7d72,left+.03,1.6,-5.8,.05,.8,.75)
  // A small oak dresser holds a lit lamp and a red plate.
  const dresser=group(p,-.3,0,back+.26)
  block(dresser,0x8a5530,0,.43,0,.8,.8,.42);block(dresser,0x9c643a,0,.845,.01,.86,.03,.47)
  for(let i=0;i<3;i++){
    block(dresser,0x9a5f36,0,.2+i*.235,.214,.7,.2,.012)
    for(const s of [-1,1])block(dresser,0x40291c,s*.2,.2+i*.235,.225,.09,.022,.012)
  }
  cyl(dresser,basic(0xd6cbb6),-.2,.97,0,.02,.22);cyl(dresser,basic(0xfff0c4),-.2,1.17,0,.12,.19,.095)
  glow(p,lampX,1.2,back+.4,1.1,0xffc566,.42)
  cyl(dresser,basic(0xd8322f),.17,.872,.02,.15,.018)
  // A bright window between gray curtains.
  const view=texture(256,360,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#d9eeff');g.addColorStop(1,'#9ecbe6')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    for(let i=0;i<240;i++){c.fillStyle='#86b09a55';c.beginPath();c.arc(Math.random()*w,h*(.45+Math.random()*.5),8+Math.random()*14,0,2*pi);c.fill()}
    c.fillStyle='#ffffff44';for(let x=0;x<w;x+=16)c.fillRect(x,0,7,h)
  })
  plane(p,basic(0xffffff,{map:view}),1.05,1.42,back+.012,.86,1.25)
  for(const s of [-1,1])block(p,0xe9e8e2,1.05+s*.45,1.42,back+.02,.05,1.33,.03)
  for(const y of [.78,1.42,2.06])block(p,0xe9e8e2,1.05,y,back+.02,.9,y===1.42?.03:.05,.03)
  for(const s of [-1,1])for(let i=0;i<5;i++)
    block(p,[0x6d6a6c,0x838083][i%2],1.05+s*(.42+i*.055),1.12,back+.07+(i%2)*.02,.056,2.12,.05)
  const rod=cyl(p,basic(0x8d8a86),1.05,2.2,back+.09,.01,1.6);rod.rotation.z=pi/2
  // The gray dining table, with pale wood chairs on both sides.
  block(p,0x9aa2a6,.95,.735,-5.15,2,.04,.88)
  for(const x of [.02,1.88])for(const z of [-4.76,-5.54])block(p,0xc4b79f,x,.36,z,.06,.72,.06)
  for(const x of [.42,1.05,1.65])for(const s of [-1,1]){
    const chair=group(p,x,0,-5.15+s*.62)
    block(chair,0xcda36a,0,.45,0,.42,.035,.4);block(chair,0xd0a76f,0,.76,s*.19,.4,.15,.025)
    for(const a of [-1,1]){
      block(chair,0xc0955d,a*.18,.41,s*.18,.03,.82,.03);block(chair,0xc0955d,a*.18,.22,-s*.17,.03,.44,.03)
    }
  }
}
// The hall runs away from the kitchen, past a green side door, to the front door.
function hallway(p,front){
  const left=-2.4,right=-.95,back=-7,mid=(left+right)/2,cz=(front+back)/2,deep=front-back
  const boards=texture(400,900,(c,w,h)=>{
    for(let x=0;x<w;x+=36)for(let y=-Math.random()*300;y<h;){
      const long=170+Math.random()*260,v=.75+Math.random()*.4
      c.fillStyle=`rgb(${88*v},${68*v},${54*v})`;c.fillRect(x,y,35,long-1.5);y+=long
    }
    grain(c,w,h,10)
  })
  plane(p,basic(0xffffff,{map:boards}),mid,0,cz,right-left,deep,true)
  block(p,0xaeb09f,mid,2.63,cz,right-left,.06,deep)
  block(p,0x93a789,left-.02,1.3,(front-5.6)/2,.04,2.6,5.6+front)
  block(p,0x7f9399,left+.02,1.3,(back-5.6)/2,.12,2.6,-back-5.6)
  block(p,0x84969a,right+.02,1.3,cz,.04,2.6,deep)
  block(p,0x7d8d90,mid,1.3,back-.02,right-left,2.6,.04)
  block(p,0xc9c9c0,mid,1.02,back+.012,.84,2.04,.03);block(p,0xb5b6ae,mid,1.02,back+.02,.74,1.98,.03)
  block(p,0x2c2a28,mid+.28,1.08,back+.04,.05,.13,.03)
  // The green door and its frame.
  for(const z of [-4.5,-5.32])block(p,0xaebf9f,left+.012,1.03,z,.03,2.06,.06)
  block(p,0xaebf9f,left+.012,2.07,-4.91,.03,.06,.88)
  block(p,0x9cb08e,left+.006,1.02,-4.91,.02,2.02,.76)
  ball(p,basic(0x3a302a),left+.05,.98,-4.62,.03);ball(p,basic(0x3a302a),left+.04,1.12,-4.62,.022)
  for(const x of [left+.015,right-.01])block(p,0xd9d8cd,x,.05,cz,.02,.1,deep)
}
function entry(p){
  const door=group(p,0,0,.012)
  // The opening behind the sofa looks through to the kitchen.
  kitchen(p)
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
  light(door,0xff8839,1.5,0,1.3,.26,2.4)
}
const grooves=Array.from({length:23},(_,i)=>(i-11)*.226)
// Past the curtain, the boards are narrower and of uneven width.
const rightGrooves=[...grooves.filter(x=>x<1.6),1.71,1.78,1.9,1.985,2.1,2.27,2.43,2.54,2.67]
// Boards run from the entry to the fireplace. Each row starts at a different
// point, so the end joints never line up with the row beside them.
// Staggered floor boards, w across and d along their length.
function planks(p,x,z,w,d,px=440){
  const board=.13,boards=[]
  let last=0
  for(let row=0;row<w/board;row++){
    const first=(last+.35+Math.random()*.5)%1.2
    last=first
    for(let z=first-1.2;z<d;){
      const length=.75+Math.random()*.75
      boards.push([row*board,z,length,Math.random(),Math.random()])
      z+=length
    }
  }
  const paint=relief=>(c,cw,ch)=>{
    c.fillStyle=relief?'#000':'#1d1511';c.fillRect(0,0,cw,ch)
    for(const [x,z,length,tone,warm] of boards){
      const bx=x*px+1,by=z*px+1,bw=board*px-2,bh=length*px-2
      c.save();c.beginPath();c.rect(bx,by,bw,bh);c.clip()
      const v=.76+tone*.4
      c.fillStyle=relief?'#bbb':`rgb(${112*v},${(79+warm*7)*v},${(55+warm*9)*v})`
      c.fillRect(bx,by,bw,bh)
      for(let i=0;i<34;i++){
        c.fillStyle=relief?'#0000000d':i%3?'#1a0d0620':'#e8c08c14'
        c.fillRect(bx+Math.random()*bw,by+Math.random()*bh-80,.6+Math.random()*2.2,90+Math.random()*330)
      }
      c.restore()
    }
    if(!relief)grain(c,cw,ch,9)
  }
  const map=texture(w*px,d*px,paint(false)),bumpMap=texture(w*px,d*px,paint(true))
  bumpMap.colorSpace=T.NoColorSpace
  box(p,walnut,x,-.04,z,w,.07,d)
  plane(p,material(0xffffff,{map,bumpMap,bumpScale:.8,roughness:.5}),x,0,z,w,d,true)
}
// A white five-blade fan, mounted close to the ceiling and switched off.
function ceilingFan(x,z){
  const white=material(0xf1ede4,{roughness:.5}),fan=group(scene,x,2.72,z)
  // Only the spread grows much, so the blades stay clear of the corner view.
  fan.scale.set(1.6,1.25,1.6)
  cyl(fan,white,0,-.09,0,.105,.18,.125)
  cyl(fan,white,0,-.2,0,.085,.05,.105)
  cyl(fan,white,0,-.238,0,.05,.028,.085)
  const shape=new T.Shape()
  shape.moveTo(.07,-.045);shape.lineTo(.6,-.07);shape.quadraticCurveTo(.665,-.07,.665,-.02)
  shape.lineTo(.665,.02);shape.quadraticCurveTo(.665,.07,.6,.07);shape.lineTo(.07,.045)
  const geo=new T.ExtrudeGeometry(shape,{depth:.009,bevelEnabled:false})
  for(let i=0;i<5;i++){
    const arm=group(fan,0,-.195,0)
    arm.rotation.y=.35+i*2*pi/5
    mesh(arm,geo,white).rotation.x=-pi/2+.16
  }
}
export function buildRoom(){
  scene.background=new T.Color(0x33222a)
  scene.add(new T.HemisphereLight(0xffeedf,0xb599a7,.98))
  // The key light sits above the ceiling. Its shadow area has to cover the whole
  // room, or light leaks in past the ceiling's far corners.
  const key=new T.DirectionalLight(0xffe2bd,1.62)
  key.position.set(3.52,6.4,2.24)
  key.castShadow=true
  Object.assign(key.shadow.camera,{left:-6.5,right:6.5,top:6.5,bottom:-6.5,near:.1,far:14})
  key.shadow.mapSize.set(2048,2048)
  key.shadow.normalBias=.003
  key.shadow.bias=-.00024
  key.shadow.radius=5
  scene.add(key)
  // Soft, even light keeps the left side readable. It arrives level from the
  // window side, so it leaves no hot spot on the wall or the ceiling.
  const fill=new T.DirectionalLight(0xffdcb0,.65)
  fill.position.set(3,.35,.9)
  scene.add(fill)
  light(scene,0xffb66a,1.65,1.79,1.89,.84,3)
  couch()
  bench()
  planks(scene,0,0,5.2,5.6)
  ceilingFan(0,-.15)
  box(scene,0xc1b095,0,2.75,0,5.2,.06,5.6)
  for(const [x,z,angle,width,decorate] of [[0,-2.8,0,5.2,farWall],[-2.6,0,pi/2,5.6,sideWall],[2.6,0,-pi/2,5.6,slidingDoors],[0,2.8,pi,5.2,entry]]){
    const wall=group(scene,x,0,z)
    wall.rotation.y=angle
    const opening=decorate===entry?[-.46,.46,2.1]:decorate===sideWall?laundryDoor:
      decorate===slidingDoors?[-doorway[0],...doorway]:null
    const sections=opening?[[-width/2,opening[0]],[opening[1],width/2]]:[[-width/2,width/2]]
    if(opening)box(wall,0xafa99d,(opening[0]+opening[1])/2,(opening[2]+2.72)/2,-.055,opening[1]-opening[0],2.72-opening[2],.11)
    for(const [start,end] of sections){
      const mid=(start+end)/2
      box(wall,0xafa99d,mid,1.36,-.055,end-start,2.72,.11)
      for(const x of decorate===slidingDoors?rightGrooves:grooves){
        if(x>start && x<end)box(wall,0x8c877e,x,1.36,.001,.004,2.72,.003)
      }
      box(wall,trim,mid,.07,.02,end-start,.14,.045)
    }
    box(wall,trim,0,2.68,.024,width,.075,.05)
    decorate(wall)
  }
}
