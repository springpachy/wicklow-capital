import {beginHand,noteAction,completeHand} from './career.js'
import {Ledger} from './ledger.js'
import {shuffle} from './shuffle.js'
import {pay,options,distribute,evaluate,bestFive,callsAnything} from './rules.js'
export {evaluate as omaha}
import {randomInt} from 'node:crypto'
import {weakHand,findWin} from './aarush.js'
import {opponents} from './public/layout.js'

import { BUY_IN, BIG, ANTE, money, validAmount, defaults, validRules } from './public/stakes.js'

// The top of the deck (popped last-in-first-out) is already reserved for
// the boards. Only Sathvik's own cards and the undealt stub can be swapped.
export function luckyDraw(game,bot,draw=randomInt){
  const {deck,bomb}=game
  const future=deck.slice(bomb?-10:-5).reverse()
  const boards=bomb ? [[0,1,2,6,8],[3,4,5,7,9]].map(indices=>indices.map(i=>future[i])) : [future]
  const stub=deck.length-future.length
  const choices=[bot.cards]
  for(let i=1;i<(bomb?6:10);i++){
    const pool=deck.slice(0,stub)
    choices.push(bot.cards.map(()=>pool.splice(draw(pool.length),1)[0]))
  }
  const scores=choices.map(()=>0)
  for(const board of boards){
    const hands=choices.map(cards=>evaluate(cards,board).rank)
    // Rank candidates on each board, weighting the two PLO boards equally.
    for(let i=0;i<hands.length;i++)for(let j=0;j<i;j++){
      scores[i]+=Math.sign(hands[i]-hands[j])
      scores[j]+=Math.sign(hands[j]-hands[i])
    }
  }
  const best=choices[scores.indexOf(Math.max(...scores))]
  if(best!==bot.cards){
    best.forEach((card,i)=>deck[deck.indexOf(card)]=bot.cards[i])
    bot.cards=best
  }
}

export const seats = 8
// Time extensions: how many a player holds at most, and how many hands earn one back.
export const EXTENSIONS=3
export const EARN_HANDS=10
export const player = (name, bot = false, stack = BUY_IN) => ({
  name, bot, online: true, stack, cards: [], bet: 0, paid: 0, folded: false
})
const valuables=['Wristwatch','Car keys & title','Gold chain','Motorcycle','Diamond ring','Speedboat','Beach house']

export function botAction(g,roll=Math.random()){
  const p=g.players[g.turn]
  const {min,raise,call}=g.options(g.turn)
  if(callsAnything(p))return g.act(g.turn,'call')
  if(p.npc==='aarush')return g.act(g.turn,findWin(g,p)?'call':'fold')
  const fold=!p.npc && call>30 && roll<.28
  return g.act(g.turn,fold?'fold':raise && roll>.86 && g.price<40?'raise':'call',min)
}

export class Game {
  ledger = new Ledger()
  players = Array(seats).fill(null)
  board = []
  dealer = -1
  turn = -1
  number = 0
  shuffleSource = null
  street = 'Waiting'
  result = ''
  price = 0
  increment = BIG
  second = []
  zyn = -1
  queued = false
  trigger = ''
  // At a live table each betting round, board card and showdown gets a moment of
  // its own. The server sets paced and calls step() when that moment is over.
  paced = false
  pending = ''
  winning = []
  // Deal the next hand without being asked. Anyone can pause it between hands.
  auto = true
  get bomb(){return !!this.trigger}

  rules = defaults
  setRules(actor,rules){
    if(actor!==0 || !this.code || this.ledger.closed || !validRules(rules))return false
    const {small,big,mode}=rules
    // The current hand keeps its blinds, minimum raise and button rules.
    this.nextRules={small,big,mode}
    if(!this.playing)this.applyRules()
    return true
  }

  applyRules(){
    if(!this.nextRules)return
    this.rules=this.nextRules
    delete this.nextRules
    if(this.rules.mode!=='rotation'){
      this.zyn=-1
      this.queued=false
    }
  }

  toggleNPC(actor,npc){
    const spec=opponents.find(o=>o.id===npc)
    if(actor!==0 || this.playing || this.ledger.closed || !spec)return false
    const current=this.players.findIndex(p=>p?.npc===npc)
    if(current>=0){
      this.players[current]=null
      return true
    }
    const seat=[5,7,3,1,6,2,4,0].find(i=>!this.players[i] && !this.players.some(p=>p?.moving===i))
    if(seat===undefined || this.ledger.accounts.some(r=>!r.npc && r.name.toLowerCase()===spec.name.toLowerCase()))return false
    const row=this.ledger.accounts.find(r=>r.npc===npc)
    const bot={...player(spec.name,true,row?.balance),npc,id:row?.id}
    this.players[seat]=bot
    this.ledger.enroll(bot)
    return true
  }

  rebuy(i,amount){
    const p=this.players[i]
    if(this.ledger.closed || !validAmount(amount) || !p || p.stack || (this.playing && p.cards.length))return false
    this.ledger.enroll(p)
    this.ledger.fund(p,amount)
    p.stack=amount
    return true
  }

  get playing() { return this.turn >= 0 || !!this.pending }

  // Someone walking around the house or sitting out keeps the seat but isn't dealt in.
  ready(p){return !!p?.online && !p.away && !p.sitOut && (p.stack>0 || p.bot)}

  // Bots alone never keep a table going.
  get dealsNext(){
    const ready=this.players.filter(p=>this.ready(p))
    return !!this.code && this.auto && this.number>0 && !this.playing && !this.ledger.closed &&
      ready.length>1 && ready.some(p=>!p.bot)
  }

  // Move to an open seat. During a hand the seat is only reserved, because turn
  // order depends on where everyone sits. deal() makes the move. Choosing your
  // own seat cancels a reservation.
  move(i,to){
    const p=this.players[i]
    if(this.ledger.closed || !p || !Number.isInteger(to) || to<0 || to>=seats)return false
    if(to===i){
      if(p.moving===undefined)return false
      delete p.moving
      return true
    }
    if(this.players[to] || this.players.some(q=>q && q!==p && q.moving===to))return false
    p.moving=to
    if(!this.playing)this.settle(p)
    return true
  }

  settle(p){
    const to=p.moving
    delete p.moving
    if(this.players[to])return
    this.players[this.players.indexOf(p)]=null
    this.players[to]=p
  }

  // The seat for a new arrival. A reserved seat is given up only when nothing else is open.
  openSeat(){
    const open=[0,4,2,6,1,5,3,7].filter(i=>!this.players[i])
    const holder=i=>this.players.find(p=>p?.moving===i)
    const seat=open.find(i=>!holder(i)) ?? open[0]
    const bumped=seat===undefined?undefined:holder(seat)
    if(bumped)delete bumped.moving
    return {seat,bumped}
  }

  get active() { return this.players.filter(p => p?.cards.length && !p.folded) }
  get pot() { return this.players.reduce((sum,p) => sum + (p?.paid || 0), 0) }
  next(i, match, direction=1) {
    for (let n=1; n<=seats; n++) {
      const index = (i+direction*n+seats)%seats
      const p = this.players[index]
      if (p && match(p)) return index
    }
    return -1
  }

  deal() {
    const ready=p=>this.ready(p)
    if(this.ledger.closed || this.playing || this.players.filter(ready).length<2)return false
    const {deck,source}=shuffle()
    for(const p of this.players.filter(p=>p?.moving!==undefined))this.settle(p)
    this.dealer=this.next(this.dealer,ready)
    if(this.rules.mode==='rotation'){
      if(this.zyn<0)this.zyn=this.next(this.dealer,ready,-1)
      else if(!ready(this.players[this.zyn]))this.zyn=this.next(this.zyn,ready,-1)
      const hit=this.dealer===this.zyn
      this.trigger=hit ? (this.queued?'ZYN + suited flop':'ZYN') : this.queued?'Suited flop':''
    }else this.trigger=this.rules.mode==='plo'?'Host choice':''
    this.queued=false
    this.deck=deck
    this.shuffleSource=source
    this.board=[]
    this.second=[]
    this.street='Pre-flop'
    this.result=''
    this.winning=[]
    this.number++
    this.price=this.increment=this.rules.big
    for(const p of this.players){
      if(!p)continue
      this.ledger.enroll(p)
      if(p.bot && !p.stack && !callsAnything(p))this.rebuy(this.players.indexOf(p),BUY_IN)
      if(callsAnything(p))p.pledges=[]
      Object.assign(p,{bet:0,paid:0,won:0,folded:false,actedAt:null,action:'',
        cards:ready(p)?this.deck.splice(-1*(this.bomb?4:2)):[]})
      if(p.bot || !p.cards.length)continue
      p.extensions??=EXTENSIONS
      p.dealt=(p.dealt||0)+1
      if(p.dealt%EARN_HANDS===0)p.extensions=Math.min(EXTENSIONS,p.extensions+1)
    }
    this.tracking=beginHand(this)
    const lucky=this.active.find(p=>p.npc==='sathvik')
    if(lucky)luckyDraw(this,lucky)
    const aarush=this.active.find(p=>p.npc==='aarush')
    if(aarush)weakHand(this,aarush)
    if(this.bomb){
      for(const p of this.active)this.pay(p,ANTE)
      this.reveal()
      this.advance(this.dealer)
      return true
    }
    const seated=p=>p.cards.length
    const small = this.active.length===2 ? this.dealer : this.next(this.dealer, seated)
    const big = this.next(small, seated)
    this.pay(this.players[small],this.rules.small)
    this.pay(this.players[big],this.rules.big)
    this.players[small].action='Small blind'
    this.players[big].action='Big blind'
    this.advance(big)
    return true
  }

  pay(p,amount) {
    if(callsAnything(p) && p.stack<amount){
      const credit=amount-p.stack
      const index=this.ledger.accounts[p.id].deposits.length-1
      const item=valuables[index%valuables.length]
      this.ledger.fund(p,credit,item)
      p.pledges.push({item,amount:credit})
      p.stack+=credit
    }
    pay(p,amount)
  }

  options(i) {
    return i>=0 && this.turn===i ? options(this,this.players[i]) : null
  }

  act(i,type,to) {
    if(i<0 || this.turn!==i)return false
    const p = this.players[i]
    const before=p.stack
    const couldRaise=this.tracking?.raises===1 && this.street==='Pre-flop' && this.options(i).raise
    if (type==='fold') {
      p.folded = true
      p.action = 'Fold'
    } else if (type==='call') {
      const opt=this.options(i)
      this.pay(p,opt.call)
      p.action = opt.call ? 'Call' : 'Check'
    } else if (type==='raise' && Number.isSafeInteger(to) && to>0) {
      const raise=options(this,p,to)
      if(!raise)return false
      p.action = this.price ? 'Raise' : 'Bet'
      this.increment = raise.increment
      this.price = to
      pay(p,raise.charge)
    } else return false
    noteAction(this,p,type,before-p.stack,couldRaise)
    p.actedAt = this.price
    this.advance(i)
    return true
  }

  advance(from) {
    while (this.active.length>1) {
      const withChips = this.active.filter(p=>p.stack || callsAnything(p))
      const next = this.next(from,p=>withChips.includes(p) &&
        (p.bet<this.price || (p.actedAt===null && withChips.length>1)))
      if (next>=0) {
        this.turn = next
        return
      }
      if(this.paced){
        // Nobody is left to bet, so the hands turn up before the rest of the board.
        this.pending=this.board.length===5?'showdown':withChips.length>1?'street':'runout'
        this.turn=-1
        return
      }
      if (this.board.length===5) break
      this.reveal()
      from = this.dealer
    }
    this.finish()
  }

  step(){
    if(!this.pending)return false
    this.pending=''
    if(this.board.length===5)this.finish()
    else{
      this.reveal()
      this.advance(this.dealer)
    }
    return true
  }

  reveal(){
    this.street=this.board.length===0?'Flop':this.board.length===3?'Turn':'River'
    for(const row of this.bomb?[this.board,this.second]:[this.board]){
      const n=row.length?1:3
      for(let j=0;j<n;j++)row.push(this.deck.pop())
    }
    if(this.rules.mode==='rotation' && !this.bomb && this.street==='Flop' && this.board.every(c=>c[1]===this.board[0][1])){
      this.queued=true
    }
    for(const p of this.players)if(p)Object.assign(p,{bet:0,actedAt:null,action:''})
    this.price=0
    this.increment=this.rules.big
  }

  finish(){
    this.turn=-1
    const live=this.active
    const showdown=live.length>1
    this.street=showdown?'Showdown':'Hand over'
    const awards=distribute(this,showdown)
    this.result=awards.map((row,b)=>(awards.length>1?(b?'B · ':'A · '):'')+
      row.map(({player,amount,hand})=>player+' won '+money(amount)+(hand?' · '+hand:'')).join(', ')
    ).join('\n')
    for(const row of awards)for(const {p,amount} of row)p.won=(p.won||0)+amount
    // Point out the hands that took the main pot on each board.
    if(showdown)this.winning=awards.map((row,b)=>[...new Set(row.filter(({rank})=>rank===row[0].rank)
      .flatMap(({p})=>bestFive(p.cards,b?this.second:this.board)))])
    this.ledger.record(this)
    completeHand(this,awards,showdown)
    if(this.zyn===this.dealer)this.zyn=this.next(this.zyn,p=>p.online && p.cards.length,-1)
    this.applyRules()
  }

  view(you){
    const {street,board,second,number,dealer,zyn,turn,price,result,pot,queued,trigger,pending,winning,auto}=this
    const open=street==='Showdown' || pending==='runout' || pending==='showdown'
    return {you,pending,winning,auto,rules:this.rules,nextRules:this.nextRules,
      shuffleSource:this.shuffleSource,ledger:this.ledger.report(this,this.players[you]?.id),street,board,second,number,dealer,zyn,turn,price,result,pot,queued,trigger,options:this.options(you),
      players:this.players.map((p,i)=>p && ({
        name:p.name,look:p.look,pose:p.away?p.socket?.pose:undefined,
        stack:p.stack,online:p.online,bet:p.bet,folded:p.folded,action:p.action,
        moving:p.moving,away:!!p.away,npc:p.npc,pledges:p.pledges,
        sitOut:!!p.sitOut,won:p.won||0,extensions:i===you?p.extensions??EXTENSIONS:undefined,
        cards:i===you || (open && !p.folded) ? p.cards : p.cards.map(()=>null)
      }))}
  }
}

export function practice(name,stack=BUY_IN,bomb=false,npcs=[]) {
  const g=new Game()
  for(const [i,n] of [[0,name],[2,'Theo'],[4,'Maya'],[6,'Alex']])g.players[i]=player(n,i!==0,i===0?stack:BUY_IN)
  for(const p of g.players)if(p)g.ledger.enroll(p)
  for(const {id} of opponents)if(npcs.includes(id))g.toggleNPC(0,id)
  g.dealer=g.players[7]?6:5
  if(bomb)g.zyn=g.players[7]?7:6
  g.deal()
  while(g.playing && !g.board.length){
    if(g.players[g.turn].npc==='aarush')botAction(g)
    else g.act(g.turn,'call')
  }
  return g
}
