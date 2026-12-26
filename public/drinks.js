import * as T from 'three'
import {pi,texture,material,mesh,cyl,ring,ball,grain} from './model.js'
import {join} from './sight.js'

const metal=material(0xdedce0,{metalness:.42,roughness:.3})
const ink=0x213345
export const drinkHeights=[0,.165,.093,.121,.165]

function energy(c,purple){
  const field=purple?'#7b32b4':'#f8f9f7',trim=purple?'#da95ff':'#9ea6af'
  c.fillStyle=field
  c.fillRect(0,0,512,704)
  // Fine scrollwork under the silver print.
  c.save()
  c.strokeStyle=trim
  c.globalAlpha=.42
  c.lineWidth=3
  for(let x=0;x<=512;x+=128)for(let y=0;y<=704;y+=128){
    c.save()
    c.translate(x,y)
    for(let i=0;i<8;i++){
      c.rotate(pi/4)
      c.beginPath()
      c.moveTo(0,9)
      c.bezierCurveTo(52,57,-29,83,-4,37)
      c.bezierCurveTo(13,13,19,55,0,45)
      c.stroke()
    }
    c.restore()
  }
  c.restore()
  c.textAlign='center'
  c.fillStyle=purple?'#f4ddff':'#21212d'
  c.font='bold 21px Arial'
  c.fillText('Z E R O   S U G A R',256,39)
  const chrome=c.createLinearGradient(-44,0,20,14)
  for(const [p,color] of [[0,'#51525d'],[.27,'#f7fffd'],[.5,'#858493'],[.76,'#f5ffff'],[1,'#59606e']])
    chrome.addColorStop(p,color)
  c.fillStyle=chrome
  c.strokeStyle=purple?'#27102c':'#373a45'
  c.lineWidth=8
  c.lineJoin='round'
  const slash=new Path2D('M-55 0 L-14 16 L-12 2 L20 33 L16 65 L24 75 L9 136 L14 142 L1 195 L4 205 L-25 296 L-23 213 L-29 220 L-18 137 L-27 143 L-21 60 Z')
  for(let i=0;i<3;i++){
    c.save()
    c.translate(178+i*92,89-i*5)
    c.scale(1,i===1?1.12:1)
    c.stroke(slash)
    c.fill(slash)
    c.restore()
  }
  c.fillStyle=purple?'#170b20':'#232635'
  c.font='900 72px Impact, Arial'
  c.fillText('MONSTER',256,501,385)
  c.font='bold 28px Arial'
  c.fillText('E N E R G Y',256,545)
  c.fillStyle=purple?'#fff2fe':'#426472'
  c.font='bold italic 35px Georgia'
  c.fillText(purple?'Ultra Violet':'Zero Ultra',256,625)
  c.font='bold 16px Arial'
  c.fillText('16 FL OZ   •   473 mL',256,681)
}

function pepper(c){
  c.fillStyle='#fffbef'
  c.fillRect(0,0,512,704)
  c.fillStyle='#9a1030'
  c.fill(new Path2D('M0 570 Q220 645 512 495 V704 H0 Z'))
  c.fillStyle='#d02d45'
  c.fill(new Path2D('M0 609 Q284 640 512 511 Q290 688 0 640 Z'))
  c.save()
  c.translate(256,346)
  c.rotate(-.22)
  for(const [r,color] of [[228,'#98102d'],[218,'#fffbe7'],[209,'#9e1230']]){
    c.fillStyle=color
    c.beginPath()
    c.ellipse(0,0,r,r*.77,0,0,2*pi)
    c.fill()
  }
  c.fillStyle='#fffaeb'
  c.font='bold italic 43px Georgia'
  c.fillText('Diet',0,-77)
  c.font='bold italic 102px Georgia'
  c.fillText('Dr Pepper',0,26,386)
  c.font='bold 34px Georgia'
  c.fillText('23',0,94)
  c.restore()
  c.fillStyle='#9e1230'
  c.font='bold 31px Arial'
  c.fillText('ZERO CALORIES',256,80)
  c.fillStyle='#fff7ec'
  c.font='bold 21px Arial'
  c.fillText('12 FL OZ   •   355 mL',256,681)
}

function wrap(draw){
  const map=texture(512,704,c=>{
    c.textAlign='center'
    draw(c)
    grain(c,512,704,9)
  })
  map.wrapS=T.RepeatWrapping
  map.repeat.x=2
  return map
}

function can(root,id){
  const soda=id===3,h=drinkHeights[id]
  const map=wrap(soda?pepper:c=>energy(c,id===1))
  const label=material(0xffffff,{map,metalness:.11,roughness:.32})
  mesh(root,new T.CylinderGeometry(.033,.033,h-.018,64,1,true,-pi/2),label,0,h/2-.002,0)
  cyl(root,metal,0,.0035,0,.028,.007,.033,64)
  ring(root,metal,0,.002,0,.028,.0016)
  cyl(root,metal,0,h-.007,0,.033,.008,.027,64)
  cyl(root,metal,0,h-.002,0,.027,.003,.027,64)
  ring(root,metal,0,h,0,.027,.0014)
  ring(root,metal,0,h-.0005,0,.023,.0006)
  ball(root,0x212028,0,h,.012,.009,.00045,.0065)
  const accent=soda?metal:id===1?0x50167e:0x2d9ba9
  const tab=ring(root,accent,0,h+.0005,-.008,.0056,.0014)
  tab.scale.y=1.4
  ball(root,accent,0,h+.0006,.001,.0064,.0013,.0043)
  cyl(root,metal,0,h+.002,0,.002,.001)
}

function coffee(root){
  const glaze=material(0xffedcf,{roughness:.26,side:T.DoubleSide})
  const map=wrap(c=>{
    c.fillStyle='#ffedcf'
    c.fillRect(0,0,512,704)
    c.fillStyle='#203447'
    c.fillRect(0,45,512,19)
    c.fillRect(0,82,512,6)
    c.font='280px Georgia'
    c.fillText('♠',256,390)
    c.font='bold 70px Georgia'
    c.fillText('WICKLOW',256,466,345)
    c.font='bold 23px Arial'
    c.fillText('C A P I T A L',256,515)
    grain(c,512,704,6)
  })
  mesh(root,new T.CylinderGeometry(.04,.034,.088,64,1,true,-pi/2),
    material(0xffffff,{map,roughness:.27}),0,.049,0)
  cyl(root,glaze,0,.003,0,.032,.006,.034)
  mesh(root,new T.CylinderGeometry(.036,.035,.02,64,1,true),glaze,0,.083,0)
  ring(root,glaze,0,.093,0,.038,.0022)
  ring(root,ink,0,.0937,0,.04,.00065)
  const handle=mesh(root,new T.TorusGeometry(.026,.005,12,40,pi),glaze,.036,.052,0)
  handle.rotation.z=-pi/2
  handle.scale.y=.84
  const brew=texture(256,256,c=>{
    const fill=c.createRadialGradient(128,128,0,128,128,128)
    fill.addColorStop(0,'#150a05')
    fill.addColorStop(.92,'#2b1105')
    fill.addColorStop(1,'#834016')
    c.fillStyle=fill
    c.fillRect(0,0,256,256)
    c.fillStyle='#a76431'
    for(let i=0;i<85;i++){
      const a=i*.13,r=119+5*Math.sin(i*37)
      c.beginPath();c.arc(128+r*Math.cos(a),128+r*Math.sin(a),1.5+Math.sin(i),0,2*pi);c.fill()
    }
  })
  const surface=mesh(root,new T.CircleGeometry(.036,64),material(0xffffff,{map:brew,roughness:.18}),0,.083,0)
  surface.rotation.x=-pi/2
}

// Each model shares its geometry and label with every other seat and the picker.
const templates=new Map()
export function drinkModel(id){
  if(!templates.has(id)){
    const root=new T.Group()
    if(id===2)coffee(root)
    else if(id)can(root,id)
    else{
      ring(root,metal,0,0,0,.045,.006)
      cyl(root,0x302c33,0,-.003,0,.044,.004)
    }
    join(root)
    templates.set(id,root)
  }
  return templates.get(id).clone()
}
