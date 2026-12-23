import test from 'node:test'
import assert from 'node:assert/strict'
import {hydrate,snapshot} from './storage.js'
import {Game,player} from './game.js'

function pair(){
  const g=new Game()
  g.players[0]=player('Bank',false,2000)
  g.players[4]=player('Guest',false,500)
  for(const p of g.players)if(p)g.ledger.enroll(p)
  return g
}

test('one ledger reconciles a live pot, Hold’em, two PLO boards, and a rebuy',()=>{
  const g=pair()
  g.deal()
  assert.equal(g.view(0).ledger.balanced,true)
  assert.equal(g.ledger.close(g,0,0,'prepaid'),false)
  g.act(0,'fold')
  assert.deepEqual(g.view(0).ledger.rows.map(r=>r.holdem),[-10,10])
  g.deal()
  assert.equal(g.bomb,true)
  assert.equal(g.view(0).ledger.total,2500)
  g.players[0].cards=['As','Ac','Kh','Kd']
  g.players[4].cards=['7s','7h','8c','8s']
  g.board=['Ah','Ad','9s']
  g.second=['Ks','Kc','5d']
  g.deck=['4h','4s','2d','2c']
  while(g.playing){
    const opt=g.options(g.turn)
    g.act(g.turn,opt.raise?'raise':'call',opt.max)
  }
  const before=g.view(0).ledger
  assert.equal(before.balanced,true)
  assert.deepEqual(before.rows.map(r=>r.plo),[510,-510])
  assert.ok(g.rebuy(4,1234))
  const {rows,holdem,plo,total,balanced}=g.view(4).ledger
  assert.deepEqual([holdem,plo,total,balanced],[1,1,3734,true])
  assert.deepEqual(rows.map(r=>r.balance),[2500,1234])
  assert.deepEqual(rows.map(r=>r.net),[500,-500])
  assert.deepEqual(rows[1].deposits.map(d=>d.amount),[500,1234])
  assert.ok(g.ledger.hands.every(h=>h.changes.reduce((n,c)=>n+c.delta,0)===0))
})

test('ledger keeps departed players, separates reused seats, and locks amounts after closing',()=>{
  const g=pair()
  g.players[4].token='private'
  g.ledger.accounts[1].token='private'
  g.deal()
  g.act(0,'fold')
  g.players[4]=player('New guest',false,777)
  g.ledger.enroll(g.players[4])
  const report=g.view(0).ledger
  assert.equal(report.total,3277)
  assert.equal(report.rows[1].online,false)
  assert.equal(report.rows[1].balance,510)
  assert.ok(!JSON.stringify(g.view(0)).includes('private'))
  assert.equal(g.ledger.close(g,2,0,'net'),false)
  g.players[0].stack++
  assert.equal(g.ledger.close(g,0,0,'net'),false)
  g.players[0].stack--
  assert.ok(g.ledger.close(g,0,2,'net'))
  assert.equal(g.deal(),false)
  assert.equal(g.ledger.close(g,0,1,'prepaid'),false)
  const {bank,mode,rows}=g.view(0).ledger
  assert.equal(bank,2)
  assert.equal(mode,'net')
  assert.ok(rows.every(row=>!('settled' in row)))
})

test('older snapshots retain balances and discard payment flags',()=>{
  const data=snapshot(pair())
  data.ledger.accounts[0].settled=true
  const restored=hydrate(data)
  assert.ok(!('settled' in restored.ledger.accounts[0]))
  assert.equal(restored.view(0).ledger.rows[0].balance,2000)
})
