import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {evaluate} from './rules.js'
import {pack} from './public/pack.js'
import {Game,player} from './game.js'
import solver from 'pokersolver'

const wasm=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(new URL('./public/poker.wasm',import.meta.url)))).exports
test('Rust showdown ordering agrees with pokersolver on seeded Hold’em and Omaha deals',()=>{
  let seed=13891
  const deck=[...'23456789TJQKA'].flatMap(r=>[...'shcd'].map(s=>r+s))
  const combinations=(a,n)=>n?a.flatMap((c,i)=>combinations(a.slice(i+1),n-1).map(t=>[c,...t])):[[]]
  for(const width of [2,4])for(let deal=0;deal<(width===2?400:48);deal++){
    for(let i=0;i<13;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const j=i+seed%(52-i)
      ;[deck[i],deck[j]]=[deck[j],deck[i]]
    }
    const board=deck.slice(0,5)
    const hands=[deck.slice(5,5+width),deck.slice(9,9+width)]
    const reference=hands.map(h=>width===2?solver.Hand.solve([...h,...board]):
      solver.Hand.winners(combinations(h,2).flatMap(pair=>combinations(board,3).map(triple=>solver.Hand.solve([...pair,...triple]))))[0])
    const ranks=hands.map(h=>evaluate(h,board))
    const winners=solver.Hand.winners(reference)
    for(let i=0;i<2;i++){
      assert.equal(ranks[i].name,reference[i].name)
      assert.equal(ranks[i].rank>=ranks[1-i].rank,winners.includes(reference[i]))
    }
  }
})

test('known locked hands, ties and PLO scoops from one shared deck',()=>{
  function estimate(cards,a,b=[]){
    const opponents=[['2c','3c','4c','5c'],['6c','7c','8c','9c'],['Tc','Jc','Qc','Kc']]
    opponents.forEach((h,i)=>wasm.opponent(i,pack(h.slice(0,cards.length))))
    assert.ok(wasm.simulate(pack(cards),pack(a),pack(b),cards.length,a.length,4,500,1024))
    return Array.from({length:6},(_,i)=>wasm.probability(i))
  }
  assert.deepEqual(estimate(['As','Ks'],['Qs','Js','Ts']),[1,0,0,0,1,1])
  assert.deepEqual(estimate(['2s','3s'],['Ah','Kh','Qh','Jh','Th']),[0,0,1,0,.25,0])
  assert.deepEqual(estimate(['As','Ks','Ah','Kh'],['Qs','Js','Ts'],['Qh','Jh','Th']),[1,1,0,0,1,1])
  assert.equal(wasm.simulate(pack(['As','Ks']),pack(['As','2s','3s']),0,2,3,4,10,100),0)
})
test('all-in odds exclude known blockers and enumerate the last card exactly',()=>{
  const board=pack(['2s','3d','8c','9h'])
  wasm.opponent(0,pack(['Ah','Ad']))
  assert.ok(wasm.simulate(pack(['Ks','Kc']),board,0,2,4,2,1,7))
  assert.equal(wasm.probability(0),2/44)
  wasm.opponent(0,pack(['Ks','Ad']))
  assert.equal(wasm.simulate(pack(['Ks','Kc']),board,0,2,4,2,10,7),0)
  wasm.opponent(0,pack(['Ah','Ad']))
  assert.ok(wasm.simulate(pack(['Ks','Kc']),0,0,2,0,2,5000,7))
  assert.ok(wasm.probability(0)>.12 && wasm.probability(0)<.25)
})
test('pot fractions include the call, and oversized inputs cannot wrap into a legal raise',()=>{
  const g=new Game()
  for(const i of [0,1,2])g.players[i]=player('Player '+i)
  g.deal()
  assert.deepEqual(g.options(g.turn).sizes,[45,58,70])
  assert.equal(g.act(g.turn,'raise',2**32+70),false)
  assert.equal(g.act(g.turn,'raise','70'),false)
  assert.equal(g.act(g.turn,'raise',70),true)
  assert.equal(g.price,70)
})
