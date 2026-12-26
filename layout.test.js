import test from 'node:test'
import assert from 'node:assert/strict'
import {cupPlaces} from './public/layout.js'
import {seats,straight,lineWidth,chipRadius,chipGap,betPlace,rowOfChips,pastLine,potPlace,roomy,seatPlace,stackOffset,buttonPlaces,buttonRadius} from './public/layout.js'

const clear=chipRadius+lineWidth/2+.004
const all=seats.map((_,i)=>i)

test('every seat has a separate cup on the rail to its right',()=>{
  assert.equal(cupPlaces.length,seats.length)
  assert.equal(new Set(cupPlaces.map(p=>p.join())).size,seats.length)
  for(const [i,[x,z]] of cupPlaces.entries()){
    const [sx,sz]=seats[i]
    assert.ok(x*sz-z*sx>0)
    assert.ok(Math.abs(Math.hypot(Math.max(0,Math.abs(x)-straight),z)-.519)<.005)
  }
})
const apart=(a,b)=>Math.min(...a.flatMap(p=>b.map(q=>Math.hypot(p[0]-q[0],p[1]-q[1]))))
function around(seat,[x,z]){
  const {at,turn}=seatPlace(seat)
  return [at[0]+Math.cos(turn)*x+Math.sin(turn)*z,at[1]-Math.sin(turn)*x+Math.cos(turn)*z]
}
const own=seat=>{
  const [x,z]=stackOffset(seat)
  return [0,1,2,3].map(j=>around(seat,[x+j*chipGap,z]))
}
const bets=all.map(i=>{
  const {at,turn}=betPlace(i)
  return rowOfChips(...at,turn)
})
// Half the size of the board in each game, and the pot beside it. Table view
// mirrors the pot for the players across from the couch.
const single=[.351,.084],double=[.351,.1575]
const layouts=[
  ['a single board',single,[potPlace]],
  ['a double board',double,[potPlace]],
  ['the large board',single.map(n=>n*roomy.scale),[1,-1].map(side=>[roomy.pot[0],roomy.pot[1]*side])]
]

test('bets and the pot stay inside the white line',()=>{
  const pots=layouts.flatMap(([,,pot])=>pot.flatMap(p=>rowOfChips(...p)))
  for(const p of [...bets.flat(),...pots])assert.ok(pastLine(p)<-clear,p.join())
})
test("players' own chips and buttons stay outside the white line and on the felt",()=>{
  for(const i of all){
    for(const p of own(i))assert.ok(pastLine(p)>clear,'chips '+i)
    for(const p of buttonPlaces(i).map(b=>around(i,b))){
      assert.ok(pastLine(p)>buttonRadius+lineWidth/2,'button '+i)
      assert.ok(Math.hypot(p[0]-Math.max(-straight,Math.min(straight,p[0])),p[1])<.481-buttonRadius,'rail '+i)
      for(const j of all)assert.ok(apart([p],own(j))>buttonRadius+chipRadius,'button '+i+' chips '+j)
    }
  }
})
for(const [name,[w,h],pots] of layouts)test('chips keep clear of each other and of '+name,()=>{
  const pot=pots.map(p=>rowOfChips(...p))
  bets.forEach((bet,i)=>{
    for(const p of [...pot,...bets.slice(i+1)])assert.ok(apart(bet,p)>chipRadius*2+.01)
  })
  for(const [x,z] of [...bets,...pot].flat()){
    const gap=Math.hypot(Math.max(0,Math.abs(x)-w),Math.max(0,Math.abs(z)-h))
    assert.ok(gap>chipRadius,[x,z].join())
  }
})
