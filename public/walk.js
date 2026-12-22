import {solids,rooms} from './house.js'

// A walker's place in the house, in the entry wall's coordinates (see house.js).
// Turning uses the same angle as the camera.
export const walker={x:0,z:-1.15,eye:1.56}
const radius=.2,pace=1.75
const keys=new Set(),speed={x:0,z:0,turn:0}
// The on-screen stick's position: x to the right and y forward, each from -1 to 1.
export const stick={x:0,y:0}
const moves={KeyW:'on',ArrowUp:'on',KeyS:'back',ArrowDown:'back',KeyA:'left',KeyD:'right',ArrowLeft:'turnLeft',ArrowRight:'turnRight',ShiftLeft:'fast',ShiftRight:'fast'}
export function press(code,down){
  const move=moves[code]
  if(!move)return false
  if(down)keys.add(move);else keys.delete(move)
  return true
}
export function halt(){
  keys.clear()
  stick.x=stick.y=speed.x=speed.z=speed.turn=0
}
export function start(){
  halt()
  walker.x=0;walker.z=-1.15
}
export const roomAt=()=>rooms.find(({bounds:[x0,x1,z0,z1]})=>walker.x>=x0-.08 && walker.x<=x1+.08 && walker.z>=z0-.08 && walker.z<=z1+.08)?.name
// Slide along anything solid. Two passes settle the corners.
function clear(){
  for(let pass=0;pass<2;pass++)for(const [x0,x1,z0,z1] of solids){
    const dx=walker.x-Math.max(x0,Math.min(x1,walker.x)),dz=walker.z-Math.max(z0,Math.min(z1,walker.z))
    const far=Math.hypot(dx,dz)
    if(far>=radius)continue
    if(far){
      walker.x+=dx/far*(radius-far);walker.z+=dz/far*(radius-far)
      continue
    }
    const [way,axis]=[[x0-walker.x,'x'],[x1-walker.x,'x'],[z0-walker.z,'z'],[z1-walker.z,'z']].sort((a,b)=>Math.abs(a[0])-Math.abs(b[0]))[0]
    walker[axis]+=way+Math.sign(way)*radius
  }
}
// Move for some seconds, facing the given way. Returns the turn, and whether
// anything is still moving and at a run.
export function step(seconds,facing){
  const has=k=>Number(keys.has(k))
  let side=has('right')-has('left')+stick.x,on=has('on')-has('back')+stick.y
  const long=Math.max(1,Math.hypot(side,on)),fast=pace*(keys.has('fast')?1.6:1)
  side*=fast/long;on*=fast/long
  const want={x:Math.sin(facing)*on-Math.cos(facing)*side,z:Math.cos(facing)*on+Math.sin(facing)*side,turn:(has('turnLeft')-has('turnRight'))*1.9}
  const ease=1-Math.exp(-seconds*14)
  let moving=false
  for(const k in speed){
    speed[k]+=(want[k]-speed[k])*ease
    if(want[k] || Math.abs(speed[k])>.01)moving=true
    else speed[k]=0
  }
  // Short steps, so nobody passes through a thin wall on a slow frame.
  const parts=Math.ceil(seconds*Math.hypot(speed.x,speed.z)/.08)
  for(let i=0;i<parts;i++){
    walker.x+=speed.x*seconds/parts;walker.z+=speed.z*seconds/parts
    clear()
  }
  return {turn:speed.turn*seconds,moving,running:has('fast')>0 && Math.hypot(speed.x,speed.z)>1}
}
