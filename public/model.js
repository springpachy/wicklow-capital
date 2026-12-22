import * as T from 'three'
import {RoundedBoxGeometry} from '/rounded.js'

export const pi = Math.PI
export const scene = new T.Scene()
export function group(parent=scene,x=0,y=0,z=0){
  const o = new T.Group()
  parent.add(o)
  o.position.set(x,y,z)
  return o
}
export function texture(w,h,draw){
  const c = document.createElement('canvas')
  c.width=w; c.height=h
  draw(c.getContext('2d'),w,h)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}

export function grain(ctx,w,h,strength){
  const pixels=ctx.getImageData(0,0,w,h)
  for(let i=0;i<pixels.data.length;i+=4){
    const v=(Math.random()-.5)*strength
    for(let j=0;j<3;j++) pixels.data[i+j]+=v
  }
  ctx.putImageData(pixels,0,0)
}
export function material(color,options={}){
  return new T.MeshStandardMaterial({color,roughness:.83,...options})
}
const colors=new Map()
export function mesh(parent,geom,mat,x=0,y=0,z=0){
  if(!mat?.isMaterial){
    if(!colors.has(mat)) colors.set(mat,material(mat))
    mat=colors.get(mat)
  }
  const obj = new T.Mesh(geom,mat)
  obj.position.set(x,y,z)
  parent.add(obj)
  obj.castShadow = obj.receiveShadow = !mat.transparent && !mat.isMeshBasicMaterial
  return obj
}
const cube=new T.BoxGeometry()
export function box(parent,m,x,y,z,w,h,d,r=0){
  if(r) return mesh(parent,new RoundedBoxGeometry(w,h,d,3,r),m,x,y,z)
  const o=mesh(parent,cube,m,x,y,z)
  o.scale.set(w,h,d)
  return o
}
export function cyl(p,m,x,y,z,r,h,top=r,n=32){
  return mesh(p,new T.CylinderGeometry(top,r,h,n),m,x,y,z)
}
export function ball(p,m,x,y,z,w,h=w,d=w){
  const o=mesh(p,new T.SphereGeometry(1,18,12),m,x,y,z)
  o.scale.set(w,h,d)
  return o
}
export function ring(p,m,x,y,z,r,size){
  const o=mesh(p,new T.TorusGeometry(r,size,8,48),m,x,y,z)
  o.rotation.x=-pi/2
  return o
}
export function plane(p,m,x,y,z,w,h,flat=false){
  const o=mesh(p,new T.PlaneGeometry(w,h),m,x,y,z)
  if(flat) o.rotation.x=-pi/2
  return o
}
export function basic(color,opt={}){return new T.MeshBasicMaterial({color,...opt})}
const fade=texture(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'white');g.addColorStop(.44,'#ffffff65');g.addColorStop(1,'#ffffff00')
  c.fillStyle=g;c.fillRect(0,0,128,128)
})
const shade=basic(0x09040a,{map:fade,transparent:true,depthWrite:false,opacity:.8})
export function shadow(p,x,y,z,w,d){return plane(p,shade,x,y,z,w,d,true)}
export function glow(p,x,y,z,width,color,opacity=.35){
  const o=new T.Sprite(new T.SpriteMaterial({map:fade,color,transparent:true,opacity,
    depthWrite:false,blending:T.AdditiveBlending}))
  o.position.set(x,y,z);o.scale.setScalar(width);p.add(o)
}
export function light(p,color,power,x,y,z,distance=4){
  const o=new T.PointLight(color,power,distance,1.6)
  o.position.set(x,y,z);p.add(o)
  return o
}
export function timber(color){
  const map=texture(512,128,(c,w,h)=>{
    c.fillStyle=color;c.fillRect(0,0,w,h)
    for(let i=0;i<550;i++){
      c.fillStyle=Math.random()>.55?'#ffca7511':'#1407101d'
      c.fillRect(Math.random()*w-160,Math.random()*h,Math.random()*480,Math.random()*1.8)
    }
    grain(c,w,h,10)
  })
  return material(0xffffff,{map,roughness:.64})
}
