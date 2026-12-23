import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,player,botAction,luckyDraw,practice,omaha} from './game.js'
import {extend,TURN,EXTENSION,checkVisit,setCutscene,pauseLeft,nearestPlayer,turnClock} from './effects.js'
import {findWin} from './aarush.js'

function headsUp(npc){
  const g=new Game()
  g.players[0]=player('Host',false,6000)
  g.ledger.enroll(g.players[0])
  assert.ok(g.toggleNPC(0,npc))
  return g
}
const cards=g=>[...g.deck,...g.board,...g.second,...g.players.flatMap(p=>p?.cards??[])]
function unique(g){
  assert.equal(cards(g).length,52)
  assert.equal(new Set(cards(g)).size,52)
}

test('a single 15-second visit targets the nearest online human and survives a reconnect',()=>{
  const g=practice('Host')
  assert.equal(nearestPlayer(g.players),0)
  g.players[5]=player('Guest')
  g.players[6]=player('Nearest')
  checkVisit(g,100)
  const due=g.catDue
  assert.ok(due>=45100 && due<120100)
  g.players[6].online=false
  checkVisit(g,due-1)
  assert.equal(pauseLeft(g,due-1),0)
  checkVisit(g,due)
  assert.equal(g.cat.seat,5)
  assert.equal(pauseLeft(g,due),15000)
  g.players[6].online=true
  checkVisit(g,due+9100)
  assert.equal(pauseLeft(JSON.parse(JSON.stringify(g)),due+9100),5900)
  checkVisit(g,due+15000)
  assert.equal(pauseLeft(g,due+15000),0)
  assert.equal(g.cat.seat,5)
})

test('the cat waits for someone at the table and ignores a closer walker or NPC',()=>{
  const g=practice('Host')
  g.players[0].away=true
  g.players[5]=player('Walker')
  g.players[5].away=true
  g.catDue=100
  checkVisit(g,100)
  assert.equal(g.cat,undefined)
  assert.equal(nearestPlayer(g.players),-1)
  assert.equal(turnClock(g,100),undefined) // No turn deadline in practice.
  g.players[0].away=false
  checkVisit(g,200)
  assert.deepEqual(g.cat,{started:200,seat:0,name:'Host'})
})

test('turning the cutscene off cancels the visit for the table until someone turns it back on',()=>{
  const g=practice('Host')
  checkVisit(g,100)
  const due=g.catDue
  assert.ok(setCutscene(g,false))
  assert.equal(setCutscene(g,false),false)
  assert.equal(setCutscene(g,'yes'),false)
  checkVisit(g,due)
  checkVisit(g,due,true)
  assert.equal(g.cat,undefined)
  assert.equal(g.catDue,undefined)
  assert.equal(pauseLeft(g,due),0)
  const saved=JSON.parse(JSON.stringify(g))
  checkVisit(saved,due)
  assert.equal(saved.cat,undefined)
  assert.ok(setCutscene(g,true))
  checkVisit(g,due)
  assert.equal(g.cat,undefined)
  assert.ok(g.catDue>=due+45000 && g.catDue<due+120000)
  checkVisit(g,g.catDue)
  assert.equal(g.cat.seat,0)
})

test('walking and disconnection deadlines pause with the cat and survive seat reservations',()=>{
  for(const [online,limit] of [[true,30000],[false,15000]]){
    const g=new Game()
    g.code='private'
    g.players[0]=player('Host')
    g.players[4]=player('Guest')
    g.deal()
    assert.equal(g.turn,0)
    Object.assign(g.players[0],{online,away:true})
    assert.equal(turnClock(g,1000),limit)
    assert.ok(g.move(4,6))
    assert.equal(turnClock(g,2000),limit-1000)
    g.catDue=6000
    checkVisit(g,6000)
    assert.equal(g.cat.seat,4)
    assert.equal(turnClock(g,6000),limit-5000)
    assert.equal(turnClock(g,15000),limit-5000)
    assert.equal(turnClock(g,21000),limit-5000)
    assert.equal(turnClock(g,22000),limit-6000)
    assert.equal(turnClock(g,16000+limit),0)
    Object.assign(g.players[0],{online:true,away:false})
    // Back in the seat, a full turn if there was none before the connection dropped.
    assert.equal(turnClock(g,17000+limit),online?0:TURN)
  }
})

test('the NPC clock resumes from its remaining delay after a visit',()=>{
  const g=headsUp('steven')
  g.deal()
  g.act(0,'call')
  assert.equal(turnClock(g,100),650)
  checkVisit(g,300,true)
  assert.equal(turnClock(g,500),450)
  assert.equal(turnClock(g,15300),450)
  assert.equal(turnClock(g,15750),0)
  assert.ok(botAction(g))
  assert.equal(turnClock(g,15750),650) // Same actor starts a new betting round.
})

test('NPCs leave reserved seats for people, including between hands',()=>{
  const g=new Game()
  for(const i of [0,1,2,3,4,6])g.players[i]=player('P'+i)
  g.deal()
  assert.ok(g.move(0,5))
  while(g.playing)g.act(g.turn,'fold')
  assert.ok(g.toggleNPC(0,'steven'))
  assert.equal(g.players[7].npc,'steven')
  assert.equal(g.toggleNPC(0,'sathvik'),false)
  assert.equal(g.players[5],null)
  assert.equal(g.players[0].moving,5)
  g.deal()
  assert.equal(g.players[5].name,'P0')
  assert.equal(g.players[0],null)
  while(g.playing)g.act(g.turn,'fold')
  assert.ok(g.toggleNPC(0,'sathvik'))
  assert.equal(g.players[0].npc,'sathvik')
  assert.ok(g.view(5).ledger.balanced)
})

test('only the host can seat or remove NPCs between hands, preserving the account',()=>{
  const g=headsUp('steven')
  assert.equal(g.toggleNPC(1,'aarush'),false)
  assert.equal(g.toggleNPC(0,'none'),false)
  g.code='private'
  checkVisit(g,0,true)
  assert.equal(g.cat,undefined)
  g.deal()
  assert.equal(g.toggleNPC(0,'steven'),false)
  g.act(0,'fold')
  const credit=g.players[5].stack
  assert.ok(g.toggleNPC(0,'steven'))
  assert.equal(g.players[5],null)
  assert.ok(g.toggleNPC(0,'steven'))
  assert.equal(g.players[5].stack,credit)
  assert.equal(g.ledger.accounts.length,2)
  assert.equal(g.ledger.close(g,0,1,'net'),false)
  assert.ok(g.ledger.close(g,0,0,'net'))
  assert.equal(g.toggleNPC(0,'steven'),false)
})

test('Sathvik improves only his own hand against an unchanged board',()=>{
  const bot=player('Sathvik',true)
  bot.cards=['2d','7c']
  const g={bomb:false,deck:['As','Ac','Kh','5c','4s','Ah','Ad']}
  const before=g.deck.slice(-5)
  luckyDraw(g,bot,()=>0)
  assert.deepEqual(bot.cards,['As','Ac'])
  assert.deepEqual(g.deck.slice(-5),before)
  assert.deepEqual(g.deck.slice(0,2),['2d','7c'])
})

test('Sathvik evaluates both PLO boards with the same two-hole-card rule used at showdown',()=>{
  const bot=player('Sathvik',true)
  bot.cards=['3c','8d','2c','7s']
  const future=['As','Ad','4s','Kc','Ks','5s','8c','7h','Qh','9c']
  const acesAndKings=['Ac','Ah','Kh','Kd']
  const g={bomb:true,deck:acesAndKings.concat(future.slice().reverse())}
  luckyDraw(g,bot,()=>0)
  assert.deepEqual(bot.cards,acesAndKings)
  for(const row of [[0,1,2,6,8],[3,4,5,7,9]]){
    assert.equal(omaha(bot.cards,row.map(i=>future[i])).name,'Four of a Kind')
  }
  assert.deepEqual(g.deck.slice(-10).reverse(),future)
})

test('Steven keeps calling with an empty stack and funds only the difference',()=>{
  const g=headsUp('steven')
  g.deal()
  assert.ok(g.act(0,'raise',2500))
  assert.ok(botAction(g,0))
  const p=g.players[5]
  assert.equal(p.stack,0)
  assert.equal(p.paid,2500)
  assert.equal(g.turn,5)
  assert.ok(botAction(g,1))
  assert.ok(g.act(0,'raise',1400))
  assert.ok(botAction(g,0))
  assert.deepEqual(p.pledges,[{item:'Wristwatch',amount:500},{item:'Car keys & title',amount:1400}])
  assert.equal(g.pot,7800)
  assert.ok(g.view(0).ledger.balanced)
  while(g.playing)g.turn===5?botAction(g):g.act(0,'call')
  assert.ok(g.view(0).ledger.balanced)
  assert.equal(g.ledger.accounts[1].total,3900)
})

test('Steven covers a short ante and a pot-sized bet while the Rust pot limit still applies',()=>{
  const g=new Game()
  g.players[0]=player('Host')
  const steven=g.players[5]={...player('Steven',true,15),npc:'steven'}
  g.queued=true
  assert.ok(g.deal())
  assert.equal(steven.stack,0)
  assert.deepEqual(steven.pledges,[{item:'Wristwatch',amount:35}])
  assert.ok(botAction(g))
  assert.deepEqual(g.options(0).sizes,[50,75,100])
  assert.equal(g.act(0,'raise',101),false)
  assert.ok(g.act(0,'raise',100))
  assert.equal(g.options(5).call,100)
  assert.equal(g.options(5).raise,false)
  assert.ok(botAction(g))
  assert.deepEqual(steven.pledges.at(-1),{item:'Car keys & title',amount:100})
  assert.equal(g.pot,300)
  assert.ok(g.view(0).ledger.balanced)
})

test('Aarush calls into a one-out straight and folds when even a tie is the best possible result',()=>{
  for(const possible of [true,false]){
    const g=headsUp('aarush')
    g.deal()
    const bot=g.players[5]
    bot.cards=['4s','5c']
    g.players[0].cards=['Ad','Ac']
    g.board=['2h','3d','As','Kh']
    g.deck=possible?['6h','Ks','Kd']:['Ks','Kd']
    // A paired king gives the opponent a full house. Only the six wins.
    g.turn=5
    g.price=100
    const board=g.board.slice()
    assert.ok(botAction(g))
    assert.equal(bot.folded,!possible)
    assert.deepEqual(g.board,board)
    if(possible)assert.equal(g.deck.at(-1),'6h')
  }
  const bot={cards:['4d','5c']}
  assert.equal(findWin({board:['As','Ks','Qs','Js','Ts'],deck:[],active:[bot,{cards:['Ac','Ah']}]},bot),false)
})

test('matching hole ranks require a winning flush, even when both players can make a straight',()=>{
  const bot={cards:['4s','5c']},other={cards:['4h','5d']}
  const g={active:[bot,other],board:[],deck:['As','2s','3s','8s','Qh','8c','7h','6h','2h','3d']}
  assert.ok(findWin(g,bot))
  assert.equal(g.deck.slice(-5).filter(c=>c.endsWith('s')).length,4)
  g.deck=['2c','3c','6h','7h','8d','9s','Qc','Jh']
  assert.equal(findWin(g,bot),false)
})

test('Aarush finds disjoint winning PLO runouts and never moves an exposed card',()=>{
  const bot={cards:['4s','5d','7c','2h']},villain={cards:['As','Ad','Kc','Ks']}
  const g={active:[bot,villain],board:['2c','3s','Ah','9d'],second:['6s','8h','Kd','Qc'],
    bomb:true,deck:['Ac','Kh','9c','6c']}
  const original=g.deck.slice().sort()
  assert.ok(findWin(g,bot))
  assert.deepEqual(g.deck.slice().sort(),original)
  for(const row of [g.board,g.second]){
    const board=row.concat(g.deck.pop())
    const best=omaha(bot.cards,board)
    assert.ok(best.rank>omaha(villain.cards,board).rank)
  }
})

test('all three NPCs can play together in both games with a balanced ledger and 52 unique cards',()=>{
  for(const bomb of [false,true]){
    const g=practice('Host',3500,bomb,['sathvik','steven','aarush'])
    unique(g)
    assert.equal(g.bomb,bomb)
    assert.equal(g.players.filter(p=>p?.cards.length).length,7)
    let count=0
    while(g.playing){
      assert.ok(++count<60)
      const p=g.players[g.turn]
      if(p.npc)assert.ok(botAction(g,.5))
      else assert.ok(g.act(g.turn,'call'))
      unique(g)
      assert.ok(g.view(0).ledger.balanced)
    }
  }
})

test('a turn clock runs at private tables only, and extensions add to it',()=>{
  const g=new Game()
  g.players[0]=player('A')
  g.players[4]=player('B')
  g.deal()
  assert.equal(turnClock(g,0),undefined) // Practice waits for the player.
  g.code='private'
  assert.equal(turnClock(g,1000),TURN)
  assert.equal(extend(g,4),false)
  assert.equal(turnClock(g,11000),TURN-10000)
  for(let used=1;used<=3;used++){
    assert.ok(extend(g,0))
    assert.equal(turnClock(g,11000),TURN-10000+used*EXTENSION)
  }
  assert.equal(extend(g,0),false)
  assert.equal(g.players[0].extensions,0)
  g.act(0,'call')
  assert.equal(turnClock(g,12000),TURN)
})

test('a dropped connection shortens the turn and returning does not restart it',()=>{
  const g=new Game()
  g.code='private'
  g.players[0]=player('A')
  g.players[4]=player('B')
  g.deal()
  turnClock(g,0)
  g.players[0].online=false
  assert.equal(turnClock(g,5000),15000)
  g.players[0].online=true
  assert.equal(turnClock(g,8000),22000)
  g.players[0].online=false
  turnClock(g,20000)
  g.players[0].online=true
  assert.equal(turnClock(g,28000),10000)
})

test('the pause between hands and board cards waits for the cat',()=>{
  const g=new Game()
  Object.assign(g,{code:'private',paced:true})
  g.players[0]=player('A')
  g.players[4]=player('B')
  g.deal()
  g.act(0,'call');g.act(4,'call')
  assert.equal(g.pending,'street')
  const pace=turnClock(g,0)
  g.catDue=100
  checkVisit(g,100)
  assert.equal(turnClock(g,9000),pace-100)
  assert.equal(turnClock(g,15100),pace-100)
})
