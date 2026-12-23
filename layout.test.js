import test from 'node:test'
import assert from 'node:assert/strict'
import {seats,straight,lines,lineWidth,chipRadius,chipGap,betPlace,rowOfChips,pastLine,potPlaces,seatPlace,stackOffset,buttonPlaces,buttonRadius} from './public/layout.js'

const clear=chipRadius+lineWidth/2+.004
const all=seats.map((_,i)=>i)
const apart=(a,b)=>Math.min(...a.flatMap(p=>b.map(q=>Math.hypot(p[0]-q[0],p[1]-q[1]))))
function around(seat,[x,z]){
  const {at,turn}=seatPlace(seat)
  return [at[0]+Math.cos(turn)*x+Math.sin(turn)*z,at[1]-Math.sin(turn)*x+Math.cos(turn)*z]
}
const own=seat=>{
  const [x,z]=stackOffset(seat)
  return [0,1,2,3].map(j=>around(seat,[x+j*chipGap,z]))
}
// Seated view and table view, with half the size of the board in each game.
const boards=[[[.351,.084],[.351,.1575]],[[.351*1.55,.084*1.55],[.351*1.4,.1575*1.4]]]

lines.forEach((line,view)=>{
  const bets=all.map(i=>{
    const {at,turn}=betPlace(i,line)
    return rowOfChips(...at,turn)
  })
  const pot=[1,-1].map(side=>rowOfChips(potPlaces[view][0],potPlaces[view][1]*side))
  test('bets and the pot stay inside the white line, view '+view,()=>{
    for(const p of [...bets,...pot].flat())assert.ok(pastLine(p,line)<-clear,p.join())
  })
  test("players' own chips and buttons stay outside the white line and on the felt, view "+view,()=>{
    for(const i of all){
      for(const p of own(i))assert.ok(pastLine(p,line)>clear,'chips '+i)
      for(const p of buttonPlaces(i).map(b=>around(i,b))){
        assert.ok(pastLine(p,line)>buttonRadius+lineWidth/2,'button '+i)
        assert.ok(pastLine(p,{straight,radius:.481})<-buttonRadius,'rail '+i)
        for(const j of all)assert.ok(apart([p],own(j))>buttonRadius+chipRadius,'button '+i+' chips '+j)
      }
    }
  })
  test('bets, the pot and the board keep clear of each other, view '+view,()=>{
    bets.forEach((bet,i)=>{
      for(const p of pot)assert.ok(apart(bet,p)>chipRadius*2+.01)
      for(const other of bets.slice(i+1))assert.ok(apart(bet,other)>chipRadius*2+.01)
    })
    for(const [w,h] of boards[view])for(const [x,z] of [...bets,...pot].flat()){
      const gap=Math.hypot(Math.max(0,Math.abs(x)-w),Math.max(0,Math.abs(z)-h))
      assert.ok(gap>chipRadius,[w,h,x,z].join())
    }
  })
})
