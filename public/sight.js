import * as T from 'three'

// Works out which parts of the house can be seen from the camera, so nothing
// else is drawn. Each opening between two rooms is a box, in the entry wall's
// coordinates, that also covers anything reaching through it. A room is in view
// when some chain of openings leading to it overlaps on the screen.
export const DEN='Poker room'
const openings=[
  [DEN,'Kitchen',-.56,.56,0,2.2,-.16,.1],
  ['Kitchen','Front hall',-2.24,-1.31,0,2.12,-3.66,-3.46],
  ['Kitchen','Dining and living room',-.8,1.06,.4,2.2,-3.92,-3.1],
  ['Kitchen','Office',1.1,1.3,0,2.16,-1.63,-.67],
  ['Front hall','Dining and living room',-1,-.8,0,2.3,-5.98,-4.22],
  ['Dining and living room','Office',1.57,3.03,0,2.18,-3.68,-3.44],
  ['Front hall','Bedroom hallway',-2.5,-2.3,0,2.62,-4.76,-3.6],
  ['Bedroom hallway','Bathroom',-4.93,-4.03,0,2.13,-3.68,-3.44],
  ['Bedroom hallway',"Maxwell's Man Cave",-8.03,-7.12,0,2.13,-3.68,-3.44],
  ['Bedroom hallway',"Matthew's Gooning Room",-7.38,-6.47,0,2.13,-4.88,-4.64],
  ['Bedroom hallway',"Tri Bu Le's Room",-8.38,-8.12,0,2.13,-4.63,-3.72],
].map(([a,b,x0,x1,y0,y1,z0,z1])=>({ends:[a,b],box:new T.Box3(new T.Vector3(-x1,y0,2.8-z1),new T.Vector3(-x0,y1,2.8-z0))}))

const whole=[-1,-1,1,1]
const view=new T.Matrix4(),corners=Array.from({length:8},()=>new T.Vector4())
// The part of the screen a box covers, as [left, bottom, right, top] from -1 to
// 1, or nothing when it's out of view. Edges that pass behind the camera are cut.
function onScreen(box,camera){
  if(box.distanceToPoint(camera.position)<.06)return whole
  corners.forEach((c,i)=>c.set(i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z,1).applyMatrix4(view))
  const r=[Infinity,Infinity,-Infinity,-Infinity],near=camera.near
  const add=(x,y,w)=>{r[0]=Math.min(r[0],x/w);r[1]=Math.min(r[1],y/w);r[2]=Math.max(r[2],x/w);r[3]=Math.max(r[3],y/w)}
  for(let i=0;i<8;i++){
    const a=corners[i]
    if(a.w>=near)add(a.x,a.y,a.w)
    for(const bit of [1,2,4]){
      const b=corners[i|bit]
      if(i&bit || (a.w<near)===(b.w<near))continue
      const t=(near-a.w)/(b.w-a.w)
      add(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,near)
    }
  }
  return overlap(r,whole)
}
function overlap(a,b){
  const r=[Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])]
  return r[0]<r[2] && r[1]<r[3]?r:null
}
// The rooms in view from one of them, each with the part of the screen it can
// show in. A camera that isn't in any known room sees everything.
export function roomsInView(camera,from){
  view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const seen=new Map()
  if(!from){for(const {ends} of openings)for(const name of ends)seen.set(name,whole);return seen}
  const screens=openings.map(({box})=>onScreen(box,camera)),path=[]
  const enter=(name,part)=>{
    const old=seen.get(name)
    seen.set(name,old?[Math.min(old[0],part[0]),Math.min(old[1],part[1]),Math.max(old[2],part[2]),Math.max(old[3],part[3])]:part)
    path.push(name)
    openings.forEach(({ends},i)=>{
      const next=ends[0]===name?ends[1]:ends[1]===name?ends[0]:null
      if(!next || path.includes(next) || !screens[i])return
      const through=overlap(part,screens[i])
      if(through)enter(next,through)
    })
    path.pop()
  }
  enter(from,whole)
  return seen
}
// Whether a box can show in that part of the screen.
export function inPart(box,camera,part){
  const r=onScreen(box,camera)
  return !!(r && overlap(r,part))
}

// Joins the still shapes under a group into a few, one for each material, so the
// picture takes far fewer steps to draw. Plain colors share a material, with the
// color kept on the shape. See-through things keep their own order, and anything
// in keep, or hidden, is left as it is.
const plain=new Map()
export function join(root,keep=[]){
  const sets=new Map(),color=new T.Color(),at=new T.Matrix4(),normals=new T.Matrix3(),v=new T.Vector3()
  root.updateWorldMatrix(true,true)
  const home=root.matrixWorld.clone().invert()
  const visit=o=>{
    if(o!==root && (keep.includes(o) || !o.visible))return
    for(const child of o.children)visit(child)
    const m=o.material
    if(o===root || !o.isMesh || o.isInstancedMesh || Array.isArray(m) || m.transparent || !m.visible || o.children.length)return
    const {position,normal,uv}=o.geometry.attributes
    if(!position || !normal || !uv)return
    const image=['map','bumpMap','normalMap','roughnessMap','emissiveMap','alphaMap'].some(k=>m[k]),single=m.isMeshStandardMaterial && !image && !m.vertexColors
    const look=single?[m.roughness,m.metalness,m.side,m.emissive.getHex(),m.emissiveIntensity].join():m.uuid
    const key=[look,o.castShadow,o.receiveShadow].join()
    if(!sets.has(key))sets.set(key,{look,single,m,shadows:[o.castShadow,o.receiveShadow],parts:[],points:0,corners:0})
    const set=sets.get(key)
    set.parts.push(o);set.points+=position.count;set.corners+=o.geometry.index?.count??position.count
  }
  visit(root)
  for(const {look,single,m,shadows,parts,points,corners} of sets.values()){
    if(parts.length<2)continue
    const position=new Float32Array(points*3),normal=new Float32Array(points*3),uv=new Float32Array(points*2),index=new Uint32Array(corners)
    const colors=single && new Float32Array(points*3)
    let n=0,k=0
    for(const o of parts){
      const g=o.geometry,a=g.attributes,count=a.position.count
      at.multiplyMatrices(home,o.matrixWorld);normals.getNormalMatrix(at)
      color.copy(o.material.color)
      for(let i=0;i<count;i++){
        v.fromBufferAttribute(a.position,i).applyMatrix4(at).toArray(position,(n+i)*3)
        v.fromBufferAttribute(a.normal,i).applyMatrix3(normals).normalize().toArray(normal,(n+i)*3)
        uv[(n+i)*2]=a.uv.getX(i);uv[(n+i)*2+1]=a.uv.getY(i)
        if(colors)color.toArray(colors,(n+i)*3)
      }
      const long=g.index?.count??count,mirrored=at.determinant()<0
      for(let i=0;i<long;i++){
        const j=mirrored?i-i%3+[0,2,1][i%3]:i
        index[k++]=n+(g.index?g.index.getX(j):j)
      }
      n+=count
      o.removeFromParent()
    }
    let shared=m
    if(single){
      if(!plain.has(look)){const c=m.clone();c.color.set(0xffffff);c.vertexColors=true;plain.set(look,c)}
      shared=plain.get(look)
    }
    const shape=new T.BufferGeometry()
    shape.setAttribute('position',new T.BufferAttribute(position,3));shape.setAttribute('normal',new T.BufferAttribute(normal,3))
    shape.setAttribute('uv',new T.BufferAttribute(uv,2));if(colors)shape.setAttribute('color',new T.BufferAttribute(colors,3))
    shape.setIndex(new T.BufferAttribute(index,1))
    const o=new T.Mesh(shape,shared)
    ;[o.castShadow,o.receiveShadow]=shadows
    root.add(o)
  }
}
