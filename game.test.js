import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,player,practice,omaha} from './game.js'

test('practice opens on the flop and hides every other hand',()=>{
  const g=practice('Hero')
  const v=g.view(0)
  assert.equal(v.turn,0)
  assert.equal(v.street,'Flop')
  assert.equal(v.board.length,3)
  assert.equal(v.pot,80)
  assert.deepEqual(v.players[2].cards,[null,null])
  assert.equal(new Set([...g.active.flatMap(p=>p.cards),...g.board,...g.deck]).size,52)
  assert.equal(g.act(2,'call'),false)
  assert.equal(g.act(0,'raise',9),false)
  assert.equal(g.act(0,'raise',10000),false)
  assert.equal(g.act(0,'raise',30),true)
  while(g.playing) g.act(g.turn,'call')
  assert.equal(g.street,'Showdown')
  assert.equal(g.active.reduce((n,p)=>n+p.stack,0),8000)
})

test('practice reports You won in both Hold’em and double-board PLO',()=>{
  for(const bomb of [false,true]){
    const g=practice('You',2000,bomb)
    while(g.playing)assert.ok(g.act(g.turn,g.turn===0?'call':'fold'))
    assert.equal(g.view(0).result,bomb?'You won $2.00':'You won $0.80')
  }
})

test('heads up button posts small blind and acts last after flop',()=>{
  const g=new Game()
  g.players[0]=player('A')
  g.players[4]=player('B')
  g.deal()
  assert.equal(g.turn,g.dealer)
  assert.equal(g.options(g.turn).call,10)
  g.act(0,'call')
  g.act(4,'call')
  assert.equal(g.turn,4)
  g.act(4,'raise',50)
  g.act(0,'fold')
  assert.equal(g.players[4].stack,2020)
  assert.equal(g.turn,-1)
  assert.deepEqual(g.view(0).players[4].cards,[null,null])
  g.deal()
  assert.equal(g.dealer,4)
})

test('short stack wins the main pot and the side pot goes to the next best hand',()=>{
  const g=new Game()
  g.players[0]=player('A')
  g.players[1]=player('B')
  g.players[2]=player('C')
  g.players[0].stack=40
  g.players[1].stack=100
  g.deal()
  g.players[0].cards=['As','Ac']
  g.players[1].cards=['Ks','Kc']
  g.players[2].cards=['Qs','Qc']
  g.deck=['9h','7s','4h','3c','2s']
  g.act(0,'raise',40)
  g.act(1,'raise',100)
  g.act(2,'call')
  assert.equal(g.street,'Showdown')
  assert.deepEqual(g.active.map(p=>p.stack),[120,120,1900])
})

import {counts, chips} from './public/stakes.js'

function table(...amounts){
  const g=new Game()
  amounts.forEach((amount,i)=>g.players[i*2]=player('Player '+i,false,amount))
  return g
}
function checkDown(g){
  let actions=0
  while(g.playing){
    assert.ok(++actions<50)
    assert.ok(g.act(g.turn,'call'))
  }
}

test('fixed denominations, custom amounts, short ante and voluntary rebuy',()=>{
  assert.deepEqual(chips.map(c=>c.value),[10,25,100,500])
  for(const amount of [20,25,35,55,105,500,1000,1735,2000,5015]){
    const sum=counts(amount).reduce((n,count,i)=>n+count*chips[i].value,0)
    assert.equal(sum,amount)
  }
  const g=table(17,503,2732)
  g.zyn=0
  g.deal()
  assert.equal(g.pot,117)
  assert.equal(g.rebuy(0,1537),false)
  checkDown(g)
  assert.equal(g.active.reduce((n,p)=>n+p.stack,0),3252)
  g.players[0].stack=0
  for(const bad of [0,-20,3.5,'500',Infinity])assert.equal(g.rebuy(0,bad),false)
  assert.ok(g.rebuy(0,1537))
  assert.equal(g.players[0].stack,1537)
})

test('a suited flop queues a fresh double board, same color alone does not',()=>{
  for(const [cards,match] of [[['Ah','Kh','Qh'],true],[['Ah','Kd','Qh'],false]]){
    const g=table(500,1000,2000,2025)
    g.deal()
    g.active.forEach((p,i)=>p.cards=[(i+2)+'s',(i+6)+'c'])
    g.deck=['Td','Jc',...cards]
    checkDown(g)
    assert.equal(g.queued,match)
    const marker=g.zyn
    g.deal()
    assert.equal(g.bomb,match)
    assert.equal(g.queued,false)
    assert.equal(g.second.length,match?3:0)
    checkDown(g)
    assert.equal(g.zyn,marker)
  }
})

test('dealer catches ZYN across empty seats, charges two pinks and moves it backwards once',()=>{
  const g=table(2000,2000,2000,2000)
  g.dealer=0
  g.zyn=2
  g.deal()
  assert.equal(g.dealer,2)
  assert.equal(g.zyn,2)
  assert.equal(g.turn,4)
  assert.equal(g.pot,200)
  assert.ok(g.active.every(p=>p.stack===1950 && p.bet===0 && p.cards.length===4))
  assert.deepEqual(g.view(4).players[0].cards,Array(4).fill(null))
  assert.equal(g.options(4).max,200)
  assert.ok(!g.act(4,'raise',201))
  assert.ok(g.act(4,'raise',200))
  assert.equal(g.options(6).max,800)
  assert.ok(!g.act(6,'raise',801))
  checkDown(g)
  assert.equal(g.zyn,0)
  assert.equal(g.board.length,5)
  assert.equal(g.second.length,5)
  assert.equal(new Set([...g.deck,...g.active.flatMap(p=>p.cards),...g.board,...g.second]).size,52)
  assert.equal(g.active.reduce((n,p)=>n+p.stack,0),8000)
})

test('Omaha requires exactly two hole cards and three community cards',()=>{
  const row=['Ah','Kh','Qh','Jh','Th']
  assert.equal(omaha(['9h','3c','4d','6s'],row).name,'High Card')
  assert.equal(omaha(['9h','8h','4d','6s'],row).name,'Straight Flush')
})

test('double-board side pots pay each board independently, with odd cent to A',()=>{
  const g=table(51,105,200)
  g.zyn=0
  g.deal()
  g.players[0].cards=['As','Ad','4h','5h']
  g.players[2].cards=['Ks','Kd','4s','5s']
  g.players[4].cards=['Qs','Qd','4c','5c']
  g.board=['Ac','Kc','8d']
  g.second=['Qc','9h','7d']
  g.deck=['Td','Ts','6c','6s']
  assert.ok(g.act(2,'raise',55))
  checkDown(g)
  assert.deepEqual(g.active.map(p=>p.stack),[77,54,225])
  assert.match(g.result,/A · Player 0/)
  assert.match(g.result,/B · Player 2/)
})

test('seats switch at once between hands and at the next deal during one',()=>{
  const g=new Game()
  g.players[0]=player('A')
  g.players[4]=player('B')
  const [a,,,,b]=g.players
  assert.equal(g.move(0,4),false)
  for(const bad of [-1,8,1.5,'2',undefined])assert.equal(g.move(0,bad),false)
  assert.equal(g.move(0,0),false)
  assert.equal(g.move(0,2),true)
  assert.equal(g.players[2],a)
  assert.equal(g.players[0],null)
  g.deal()
  assert.equal(g.move(2,6),true)
  assert.equal(g.players[2],a)
  assert.equal(g.view(4).players[2].moving,6)
  assert.equal(g.move(4,6),false)
  assert.equal(g.move(4,1),true)
  assert.equal(g.move(4,4),true)
  while(g.playing)g.act(g.turn,'fold')
  assert.equal(g.players[2],a)
  const chips=a.stack
  assert.equal(g.deal(),true)
  assert.equal(g.players[6],a)
  assert.equal(g.players[2],null)
  assert.equal(g.players[4],b)
  assert.equal(a.moving,undefined)
  assert.equal(a.stack+a.paid,chips)
  while(g.playing)g.act(g.turn,'call')
  assert.equal(a.stack+b.stack,4000)
  assert.equal(g.ledger.report(g).balanced,true)
})

test('new arrivals avoid a reserved seat until it is the only one left',()=>{
  const g=new Game()
  for(const i of [0,1,2,4,5,6])g.players[i]=player('P'+i)
  g.deal()
  g.move(0,3)
  assert.deepEqual(g.openSeat(),{seat:7,bumped:undefined})
  g.players[7]=player('P7')
  assert.deepEqual(g.openSeat(),{seat:3,bumped:g.players[0]})
  assert.equal(g.players[0].moving,undefined)
})

test('dealer and ZYN carry on around the table after their seat empties',()=>{
  const g=new Game()
  for(const i of [0,2,4])g.players[i]=player('P'+i)
  g.dealer=4
  g.zyn=4
  g.move(4,5)
  g.deal()
  assert.equal(g.dealer,5)
  assert.equal(g.zyn,2)
})

test('a player walking around the house keeps the seat but is not dealt in',()=>{
  const g=new Game()
  for(const [i,n] of [[0,'A'],[2,'B'],[4,'C']])g.players[i]=player(n)
  g.players[2].away=true
  assert.equal(g.deal(),true)
  assert.equal(g.players[2].cards.length,0)
  assert.equal(g.players[2].stack,2000)
  assert.equal(g.view(0).players[2].away,true)
  while(g.playing)g.act(g.turn,'call')
  g.players[0].away=true
  assert.equal(g.deal(),false)
  g.players[2].away=false
  assert.equal(g.deal(),true)
  // Two cards, or four when a suited flop made this a bomb pot.
  assert.ok(g.players[2].cards.length)
})

import {bestFive} from './rules.js'
import {shuffle} from './shuffle.js'
import solver from 'pokersolver'

test('the highlighted five are always the best hand the player can make',()=>{
  const choose=(row,n)=>n?row.flatMap((c,i)=>choose(row.slice(i+1),n-1).map(rest=>[c,...rest])):[[]]
  const solve=cards=>solver.Hand.solve(cards)
  for(let n=0;n<300;n++){
    const {deck}=shuffle()
    const omaha=n%4===3,cards=deck.splice(-(omaha?4:2)),board=deck.splice(-5)
    const five=bestFive(cards,board)
    assert.equal(new Set(five).size,5)
    assert.ok(five.every(c=>cards.includes(c) || board.includes(c)))
    if(omaha)assert.equal(five.filter(c=>cards.includes(c)).length,2)
    const every=omaha?choose(cards,2).flatMap(two=>choose(board,3).map(three=>solve([...two,...three]))):[solve([...cards,...board])]
    const mine=solve(five)
    assert.ok(solver.Hand.winners([mine,...every]).includes(mine),five.join()+' from '+cards+' '+board)
  }
  assert.deepEqual(bestFive(['Ah','2c'],['3d','4s','5h','Kd','Kc']).sort(),['2c','3d','4s','5h','Ah'])
})

function paced(...stacks){
  const g=table(...stacks)
  g.paced=true
  g.deal()
  return g
}
test('a live table pauses after each round and keeps the bets out until then',()=>{
  const g=paced(2000,2000)
  assert.deepEqual([0,2].map(i=>g.players[i].action),['Small blind','Big blind'])
  g.act(0,'call')
  g.act(2,'call')
  assert.equal(g.turn,-1)
  assert.equal(g.playing,true)
  assert.equal(g.pending,'street')
  assert.deepEqual([0,2].map(i=>g.players[i].bet),[20,20])
  assert.equal(g.players[0].action,'Call')
  assert.deepEqual(g.view(0).players[2].cards,[null,null])
  assert.equal(g.act(0,'call'),false)
  assert.equal(g.deal(),false)
  g.step()
  assert.equal(g.board.length,3)
  assert.equal(g.players[0].bet,0)
  assert.equal(g.step(),false)
})

test('an all-in turns the hands up, then deals one street at a time',()=>{
  const g=paced(2000,2000)
  g.act(0,'raise',2000)
  g.act(2,'call')
  const seen=[]
  while(g.pending){
    assert.ok(g.view(0).players[2].cards.every(Boolean))
    assert.ok(g.view(0).ledger.balanced)
    assert.equal(g.pot,4000)
    seen.push(g.pending+g.board.length)
    g.step()
  }
  assert.deepEqual(seen,['runout0','runout3','runout4','showdown5'])
  assert.equal(g.street,'Showdown')
  assert.ok(g.winning[0].length>=5)
  assert.equal(g.players.reduce((sum,p)=>sum+(p?.won||0),0),4000)
  assert.ok(g.view(0).ledger.balanced)
})

test('a hand won by a fold ends at once and stays hidden',()=>{
  const g=paced(2000,2000)
  g.act(0,'fold')
  assert.equal(g.playing,false)
  assert.deepEqual(g.winning,[])
  assert.ok(g.players[2].won>0)
  assert.deepEqual(g.view(0).players[2].cards,[null,null])
})

test('sitting out keeps the seat, and one player cannot keep the table dealing',()=>{
  const g=table(2000,2000,2000)
  g.code='private'
  assert.equal(g.dealsNext,false) // Someone deals the first hand.
  g.players[2].sitOut=true
  g.deal()
  assert.equal(g.players[2].cards.length,0)
  assert.equal(g.players[2].stack,2000)
  checkDown(g)
  assert.equal(g.dealsNext,true)
  g.auto=false
  assert.equal(g.dealsNext,false)
  g.auto=true
  for(const i of [0,4])g.players[i].bot=true
  assert.equal(g.dealsNext,false)
})

test('a time extension comes back every ten hands, up to three',()=>{
  const g=table(200000,200000)
  g.deal()
  assert.equal(g.view(0).players[0].extensions,3)
  g.players[0].extensions=1
  for(let n=2;n<=9;n++){checkDown(g);g.deal()}
  assert.equal(g.players[0].extensions,1)
  checkDown(g);g.deal()
  assert.equal(g.players[0].extensions,2)
  assert.equal(g.players[2].extensions,3)
})
