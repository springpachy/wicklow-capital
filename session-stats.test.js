import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,player} from './game.js'
import {presence} from './presence.js'
import {hydrate,snapshot} from './storage.js'
import {sessionReport} from './session-stats.js'
import {statsRows,csvText} from './public/book.js'

function table(){
  const g=new Game()
  g.code='private'
  g.players[0]=player('Ari')
  g.players[4]=player('Morgan')
  g.players[0].token='private-seat'
  for(const p of g.players)if(p)g.ledger.enroll(p)
  return g
}
function finish(g){
  while(g.playing)assert.ok(g.act(g.turn,'call'))
}

test('guest stats exclude open pots and follow players between seats',()=>{
  const g=table()
  g.deal()
  assert.ok(g.act(0,'raise',65))
  const live=sessionReport(g)
  assert.equal(live.through,0)
  assert.equal(live.rows[0].balance,2000)
  assert.equal(live.rows[0].vpip,'')
  assert.ok(g.act(4,'fold'))
  assert.ok(g.move(4,2))
  const [a,b]=sessionReport(g).rows
  assert.equal(a.net,20)
  assert.equal(a.vpip,'100.0%')
  assert.equal(a.pfr,'100.0%')
  assert.equal(a.uncontested,1)
  assert.equal(a.foldedOut,'Morgan (1)')
  assert.equal(b.foldedTo,'Ari (1)')
  assert.equal(b.folds,1)
  assert.equal(g.pendingResults,undefined)
})

test('a blind or a bet on an earlier street never gets credit for a fold',()=>{
  const g=table()
  g.deal()
  g.act(0,'fold')
  assert.equal(sessionReport(g).rows[0].foldedTo,'')
  const other=table()
  other.deal()
  other.act(0,'raise',60)
  other.act(4,'call')
  other.act(4,'fold')
  assert.equal(sessionReport(other).rows[1].foldedTo,'')
})

test('PLO split decisions count once per shared board with no hidden cards in the report',()=>{
  const g=table()
  g.zyn=0
  g.deal()
  g.players[0].cards=['As','Ad','5d','4d']
  g.players[4].cards=['Kh','Kd','6c','7c']
  g.board=['Ac','8h','2d']
  g.second=['Ks','9s','2h']
  g.deck=['Qc','Jh','3c','Tc']
  finish(g)
  const report=sessionReport(g)
  const [a,b]=report.rows
  assert.equal(a.winsAgainst,'Morgan (1–1–0)')
  assert.equal(b.nemesis,'Ari (1–1–0)')
  assert.equal(a.scoops,0)
  assert.equal(a.showdowns,1)
  assert.equal(a.won,1)
  assert.equal(a.net,0)
  assert.equal(a.vpip,'')
  assert.doesNotMatch(JSON.stringify(report),/private-seat|cards|user_id|As"|Ad"|session_id/)
})

test('streaks, ties and comebacks count settled deltas only',()=>{
  const g=table()
  g.ledger.hands=[-50,25,50,0,20].map((delta,i)=>({
    mode:'holdem',number:i+1,changes:[{id:0,delta},{id:1,delta:-delta}]
  }))
  g.ledger.fund(g.players[0],1000)
  const [a,b]=sessionReport(g).rows
  assert.equal(a.comeback,95)
  assert.equal(a.best,50)
  assert.equal(a.streak,2)
  assert.equal(a.rebuys,1)
  assert.equal(b.worst,-50)
  assert.equal(b.comeback,0)
})

test('only accepted emotes count and final stats are downloadable without archiving them',()=>{
  const g=table()
  const socket={game:g,seat:4}
  presence(socket,{type:'emote',id:7},()=>{})
  presence(socket,{type:'emote',id:10},()=>{})
  presence(socket,{type:'emote',id:11},()=>{})
  g.deal()
  g.act(g.turn,'fold')
  const resumed=hydrate(JSON.parse(JSON.stringify(snapshot(g))))
  assert.deepEqual(sessionReport(resumed),sessionReport(g))
  assert.ok(g.ledger.close(g,0,0,'net'))
  assert.equal(snapshot(g).running,undefined)
  const report=sessionReport(g)
  assert.equal(report.rows[1].favorite,'liquidated (1)')
  assert.equal(report.rows[1].emotes,1)
  assert.equal(report.rows[0].folds,1)
  const records=statsRows(report)
  assert.ok(records.every(r=>r.length===records[0].length))
  assert.ok(csvText(records).includes('"Final"'))
  assert.equal(csvText([['=1+2','A, "B"',-5]]),`"'=1+2","A, ""B""","-5"`)
})
