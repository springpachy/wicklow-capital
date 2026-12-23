import * as T from 'three'
import {rooms} from './house.js'
import {balcony,avatarSize} from './layout.js'
import {DEN} from './sight.js'

const floor=([x,z])=>new T.Vector3(x,0,z)
const house=([x,z])=>new T.Vector3(-x,0,2.8-z)

export function roomOf({x,z}){
  if(z<=2.8)return DEN
  return rooms.find(({bounds:[l,r,b,f]})=>
    -x>=l-.08 && -x<=r+.08 && 2.8-z>=b-.08 && 2.8-z<=f+.08)?.name
}

// Door centres are waypoints so the cat and its trailing tail clear the trim.
// The kitchen, hall and dining area use the house's own coordinates.
export const trail=new T.CatmullRomCurve3([
  ...[[1.89,-.62],[2.14,.28],[1.68,1.33],[1.17,2.11],[.3,2.28],[.02,2.75]].map(floor),
  ...[[0,-.68],[.05,-1.84],[0,-2.38],[-.62,-2.09],[-1.52,-2.15],
    [-1.82,-2.85],[-1.78,-3.57],[-1.72,-4.46],[-.95,-4.95],[-.35,-5.19],
    [-.35,-6.06],[-.67,-5.51],[-1.67,-5.18],[-2.18,-4.34],[-2.72,-4.2],
    [-3.92,-4.26],[-4.32,-4.08],[-3.9,-3.94],[-2.63,-4.02],[-1.88,-4.05],
    [-1.75,-3.52],[-1.79,-2.49],[-1.34,-1.72],[-.28,-1.28],[0,-.63]].map(house),
  ...[[-.06,2.8],[-.46,2.29],[-1.42,2.26],[-1.65,2.1],[-.49,2.04],
    [.75,2.16],[1.39,1.63],[1.79,.76],[1.45,-1.09],[.29,-1.62],
    [-1.3,-1.73],[-1.62,-1.49],[-.06,-1.41],[1.44,-1.5]].map(floor)
],true)
trail.arcLengthDivisions=1200
// Thirteen walks per lap puts the second pause in front of the stove.
const pace=trail.getLength()/(13*5)

// Every client samples the same distance from the visit timestamp, even when
// the room is culled. A gentle stop to sniff separates each short walk.
export function patrol(elapsed,target){
  const phase=elapsed%8
  const speed=Math.min(1,phase,Math.max(0,6-phase))
  const travel=phase<1?phase*phase/2:phase<5?phase-.5:5-speed*speed/2
  const distance=(Math.floor(elapsed/8)*5+travel)*pace
  const u=(distance/trail.getLength())%1
  trail.getPointAt(u,target)
  return {distance,speed,u}
}

export function walkToDoor(seat){
  // Cut from getting up to the aisle, clear of chairs and the other players.
  // The last point lines the right shoulder up with the door handle.
  // Seats on the long side of the couch leave around its open end.
  const couch=[[1.34,.91],[1.51,.54],[1.57,-.36]]
  const routes=[
    couch,couch,
    [[-1.87,-.24],[-1.84,-1.09],[-1.34,-1.42],[.73,-1.39],[1.41,-1.25]],
    [[-1.28,-1.16],[-.65,-1.36],[.71,-1.38],[1.41,-1.25]],
    [[-.29,-1.14],[.32,-1.32],[1.41,-1.25]],
    [[.91,-.85],[1.41,-1.25]],[[1.28,-.29],[1.5,-.73],[1.72,-1.06]],couch
  ]
  return new T.CatmullRomCurve3([...routes[seat],[balcony[0]-.42,balcony[1]-.235*avatarSize]].map(floor))
}
