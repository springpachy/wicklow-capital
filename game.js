import {Ledger} from './ledger.js'
import {shuffle} from './shuffle.js'
import solver from 'pokersolver'

import { BUY_IN, SMALL, BIG, ANTE, money, validAmount } from './public/stakes.js'

function combinations(cards,n) {
  if(!n) return [[]]
  return cards.flatMap((c,i)=>combinations(cards.slice(i+1),n-1).map(rest=>[c,...rest]))
}

export function omaha(cards,board) {
  const triples=combinations(board,3)
  const hands=combinations(cards,2).flatMap(pair=>
    triples.map(triple=>solver.Hand.solve([...pair,...triple])))
  return solver.Hand.winners(hands)[0]
}

export const seats = 8
export const player = (name, bot = false, stack = BUY_IN) => ({
  name, bot, online: true, stack, cards: [], bet: 0, paid: 0, folded: false
})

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
  get bomb(){return !!this.trigger}

  rebuy(i,amount){
    const p=this.players[i]
    if(this.ledger.closed || !validAmount(amount) || !p || p.stack || (this.playing && p.cards.length))return false
    this.ledger.enroll(p)
    this.ledger.fund(p,amount)
    p.stack=amount
    return true
  }

  get playing() { return this.turn >= 0 }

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
    // Someone walking around the house keeps the seat but isn't dealt in.
    const ready=p=>p?.online && !p.away && (p.stack>0 || p.bot)
    if(this.ledger.closed || this.playing || this.players.filter(ready).length<2)return false
    const {deck,source}=shuffle()
    for(const p of this.players.filter(p=>p?.moving!==undefined))this.settle(p)
    this.dealer=this.next(this.dealer,ready)
    if(this.zyn<0)this.zyn=this.next(this.dealer,ready,-1)
    else if(!ready(this.players[this.zyn]))this.zyn=this.next(this.zyn,ready,-1)
    const hit=this.dealer===this.zyn
    this.trigger=hit ? (this.queued?'ZYN + suited flop':'ZYN') : this.queued?'Suited flop':''
    this.queued=false
    this.deck=deck
    this.shuffleSource=source
    this.board=[]
    this.second=[]
    this.street='Pre-flop'
    this.result=''
    this.number++
    this.price=this.increment=BIG
    for(const p of this.players){
      if(!p)continue
      this.ledger.enroll(p)
      if(p.bot && !p.stack)this.rebuy(this.players.indexOf(p),BUY_IN)
      Object.assign(p,{bet:0,paid:0,folded:false,actedAt:null,action:'',
        cards:ready(p)?this.deck.splice(-1*(this.bomb?4:2)):[]})
    }
    if(this.bomb){
      for(const p of this.active)this.pay(p,ANTE)
      this.reveal()
      this.advance(this.dealer)
      return true
    }
    const seated=p=>p.cards.length
    const small = this.active.length===2 ? this.dealer : this.next(this.dealer, seated)
    const big = this.next(small, seated)
    this.pay(this.players[small],SMALL)
    this.pay(this.players[big],BIG)
    this.advance(big)
    return true
  }

  pay(p,amount) {
    amount = Math.min(amount,p.stack)
    p.bet += amount
    p.paid += amount
    p.stack -= amount
  }

  options(i) {
    if (i < 0 || this.turn !== i) return null
    const p = this.players[i]
    const call = this.price-p.bet
    // Pot-limit maximum is the call plus the pot after calling, expressed as a street total.
    const max = Math.min(p.stack+p.bet,this.bomb ? this.price+this.pot+call : Infinity)
    const min = this.price+this.increment
    const reopen = p.actedAt===null || this.price-p.actedAt>=this.increment
    return { call:Math.min(p.stack,call), min:Math.min(max,min), max,
      raise:reopen && max>this.price && this.active.some(q=>q!==p && q.stack+q.bet>this.price) }
  }

  act(i,type,to) {
    const opt = this.options(i)
    if (!opt) return false
    const p = this.players[i]
    if (type==='fold') {
      p.folded = true
      p.action = 'Fold'
    } else if (type==='call') {
      this.pay(p,opt.call)
      p.action = opt.call ? 'Call' : 'Check'
    } else if (type==='raise' && opt.raise && Number.isInteger(to) && to>=opt.min && to<=opt.max) {
      p.action = this.price ? 'Raise' : 'Bet'
      this.increment = Math.max(this.increment,to-this.price)
      this.price = to
      this.pay(p,to-p.bet)
    } else return false
    p.actedAt = this.price
    this.advance(i)
    return true
  }

  advance(from) {
    while (this.active.length>1) {
      const withChips = this.active.filter(p=>p.stack)
      const next = this.next(from,p=>withChips.includes(p) &&
        (p.bet<this.price || (p.actedAt===null && withChips.length>1)))
      if (next>=0) {
        this.turn = next
        return
      }
      if (this.board.length===5) break
      this.reveal()
      from = this.dealer
    }
    this.finish()
  }

  reveal(){
    this.street=this.board.length===0?'Flop':this.board.length===3?'Turn':'River'
    for(const row of this.bomb?[this.board,this.second]:[this.board]){
      const n=row.length?1:3
      for(let j=0;j<n;j++)row.push(this.deck.pop())
    }
    if(!this.bomb && this.street==='Flop' && this.board.every(c=>c[1]===this.board[0][1])){
      this.queued=true
    }
    for(const p of this.players)if(p)Object.assign(p,{bet:0,actedAt:null,action:''})
    this.price=0
    this.increment=BIG
  }

  finish(){
    this.turn=-1
    const live=this.active
    const showdown=live.length>1
    this.street=showdown?'Showdown':'Hand over'
    const boards=this.bomb && showdown?[this.board,this.second]:[this.board]
    const scores=boards.map(row=>new Map(live.map(p=>[p,!showdown?null:
      this.bomb?omaha(p.cards,row):solver.Hand.solve([...row,...p.cards])])))
    const awards=boards.map(()=>new Map())
    const order=Array.from({length:seats},(_,i)=>this.players[(this.dealer+i+1)%seats]).filter(Boolean)
    const levels=[...new Set(order.map(p=>p.paid))].sort((a,b)=>a-b)
    let prev=0
    for(const level of levels){
      if(!level)continue
      const contributors=order.filter(p=>p.paid>=level)
      const amount=(level-prev)*contributors.length
      prev=level
      const eligible=contributors.filter(p=>live.includes(p))
      if(!eligible.length || contributors.length===1){
        for(const p of contributors)p.stack+=amount/contributors.length
        continue
      }
      // Split each side pot independently. Board A gets the odd cent,
      // then any remainder goes clockwise from the dealer among tied winners.
      scores.forEach((hands,b)=>{
        const part=Math.floor(amount/boards.length)+Number(b<amount%boards.length)
        const best=showdown?solver.Hand.winners(eligible.map(p=>hands.get(p))):[null]
        const winners=eligible.filter(p=>best.includes(hands.get(p)))
        winners.forEach((p,i)=>{
          const share=Math.floor(part/winners.length)+Number(i<part%winners.length)
          p.stack+=share
          if(share)awards[b].set(p,(awards[b].get(p)||0)+share)
        })
      })
    }
    this.result=awards.map((row,b)=>(awards.length>1?(b?'B · ':'A · '):'')+
      [...row].map(([p,n])=>p.name+' wins '+money(n)+(showdown?' · '+scores[b].get(p).name:'')).join(', ')
    ).join('\n')
    for(const p of order)p.paid=p.bet=0
    this.ledger.record(this)
    if(this.zyn===this.dealer)this.zyn=this.next(this.zyn,p=>p.online && p.cards.length,-1)
  }

  view(you){
    const {street,board,second,number,dealer,zyn,turn,price,result,pot,queued,trigger}=this
    return {you,shuffleSource:this.shuffleSource,ledger:this.ledger.report(this,this.players[you]?.id),street,board,second,number,dealer,zyn,turn,price,result,pot,queued,trigger,options:this.options(you),
      players:this.players.map((p,i)=>p && ({
        name:p.name,stack:p.stack,online:p.online,bet:p.bet,folded:p.folded,action:p.action,moving:p.moving,away:!!p.away,
        cards:i===you || (street==='Showdown' && !p.folded) ? p.cards : p.cards.map(()=>null)
      }))}
  }
}

export function practice(name,stack=BUY_IN,bomb=false) {
  const g=new Game()
  for(const [i,n] of [[0,name],[2,'Theo'],[4,'Maya'],[6,'Alex']])g.players[i]=player(n,i!==0,i===0?stack:BUY_IN)
  g.dealer=4
  if(bomb)g.zyn=6
  g.deal()
  while(g.playing && !g.board.length)g.act(g.turn,'call')
  return g
}
