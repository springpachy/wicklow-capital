import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,player} from './game.js'
import {hydrate,snapshot} from './storage.js'
import {allInCards} from './public/pack.js'
import {sessionReport} from './session-stats.js'
import {statsRows} from './public/book.js'

function table(stacks=[2000,2000]){
  const g=new Game()
  g.code='a'.repeat(24)
  stacks.forEach((stack,i)=>{
    g.players[i]=player('Seat '+i,false,stack)
    g.ledger.enroll(g.players[i])
  })
  return g
}
const custom={small:12,big:33,mode:'holdem'}

test('only the host can change stakes, even after moving seats',()=>{
  const g=table()
  g.move(0,5)
  assert.equal(g.setRules(g.players[1].id,custom),false)
  for(const bad of [null,{}, {...custom,mode:'other'},{...custom,small:35},
    ...[0,-5,1.1,'10',Infinity,Number.MAX_SAFE_INTEGER].map(big=>({...custom,big}))]){
    assert.equal(g.setRules(0,bad),false)
  }
  assert.ok(g.setRules(g.players[5].id,{...custom,extra:'secret'}))
  assert.deepEqual(g.view(1).rules,custom)
  assert.ok(g.ledger.close(g,0,0,'net'))
  assert.equal(g.setRules(0,custom),false)
})

test('blind amounts, minimum raises and manual mode survive a save during a hand',()=>{
  const g=table()
  g.setRules(0,custom)
  g.deal()
  assert.deepEqual(g.active.map(p=>p.paid),[12,33])
  assert.equal(g.options(g.turn).min,66)
  assert.ok(g.setRules(0,{small:25,big:50,mode:'plo'}))
  const saved=hydrate(JSON.parse(JSON.stringify(snapshot(g))))
  for(const player of saved.active)player.online=true
  assert.deepEqual(saved.rules,custom)
  assert.equal(saved.view(1).nextRules.big,50)
  saved.deck.push('2s','3s','4s')
  saved.act(0,'call')
  saved.act(1,'call')
  assert.equal(saved.queued,false)
  assert.equal(saved.options(saved.turn).min,33)
  saved.act(saved.turn,'fold')
  assert.equal(saved.ledger.hands[0].big,33)
  for(let i=0;i<2;i++){
    assert.ok(saved.deal())
    assert.equal(saved.bomb,true)
    assert.equal(saved.zyn,-1)
    assert.equal(saved.pot,100)
    assert.equal(saved.options(saved.turn).min,50)
    assert.equal(saved.second.length,3)
    assert.equal(saved.active[0].cards.length,4)
    saved.act(saved.turn,'fold')
  }
  saved.setRules(0,custom)
  saved.deal()
  assert.equal(saved.bomb,false)
  assert.equal(saved.zyn,-1)
})

test('switching out of rotation clears pending bombs and returning restarts ZYN',()=>{
  const g=table()
  g.zyn=1
  g.queued=true
  g.setRules(0,custom)
  assert.equal(g.zyn,-1)
  assert.equal(g.queued,false)
  g.setRules(0,{...custom,mode:'rotation'})
  g.deal()
  assert.equal(g.bomb,false)
  assert.equal(g.zyn,1)
  g.act(0,'fold')
  g.deal()
  assert.equal(g.trigger,'ZYN')
})

test('session BB/100 uses each completed Hold’em hand’s big blind',()=>{
  const g=table()
  g.deal()
  g.act(0,'fold')
  delete g.ledger.hands[0].big // A pre-settings snapshot.
  g.setRules(0,{small:25,big:50,mode:'holdem'})
  g.deal()
  g.act(1,'fold')
  const [header,row]=statsRows(sessionReport(g))
  assert.equal(row[header.indexOf('Hold’em BB/100')],0)
  assert.equal(g.ledger.accounts[0].holdem,15)
})

test('all-in odds start after the call, include the covering player and end at the river',()=>{
  for(const mode of ['holdem','plo']){
    const g=table([100,500])
    g.paced=true
    g.setRules(0,{...custom,mode})
    g.deal()
    if(g.turn!==0)g.act(g.turn,'call')
    assert.ok(g.act(0,'raise',g.options(0).max))
    assert.equal(allInCards(g.view(0)),null)
    assert.equal(allInCards(g.view(1)),null)
    g.act(1,'call')
    assert.equal(g.pending,'runout')
    while(g.pending==='runout'){
      assert.deepEqual(allInCards(g.view(0)).opponents,[g.players[1].cards])
      assert.deepEqual(allInCards(g.view(1)).opponents,[g.players[0].cards])
      g.step()
    }
    assert.equal(allInCards(g.view(0)),null)
    g.step()
    assert.equal(allInCards(g.view(1)),null)
  }
})

test('a short stack cannot see odds while side betting continues, folded seats stay out',()=>{
  const g=table([100,500,500,500])
  g.paced=true
  g.deal()
  g.act(3,'fold')
  g.act(0,'raise',100)
  g.act(1,'call')
  g.act(2,'call')
  assert.equal(g.pending,'street')
  assert.equal(allInCards(g.view(0)),null)
  g.step()
  assert.equal(allInCards(g.view(0)),null)
  g.act(1,'fold')
  assert.equal(g.pending,'runout')
  assert.equal(allInCards(g.view(1)),null)
  assert.deepEqual(allInCards(g.view(0)).opponents,[g.players[2].cards])
})
