import {readFileSync} from 'node:fs'
import {pack} from './public/pack.js'

const module=new WebAssembly.Module(readFileSync(new URL('./public/poker.wasm',import.meta.url)))
const core=new WebAssembly.Instance(module).exports
const names=['High Card','Pair','Two Pair','Three of a Kind','Straight','Flush','Full House','Four of a Kind','Straight Flush']

export function evaluate(cards,board){
  if(![2,4].includes(cards.length) || board.length!==5)throw new Error('Incomplete showdown')
  const rank=core.evaluate(pack(cards),pack(board),cards.length)
  return {rank,name:names[rank>>>20]}
}

export function pay(p,amount){
  const paid=Number(core.payment(BigInt(p.stack),BigInt(amount)))
  p.bet+=paid
  p.paid+=paid
  p.stack-=paid
}

export const callsAnything=p=>p.npc==='steven'

// Copy out each result before another synchronous call can use the instance.
export function options(game,p,target=0){
  const opponents=game.active.filter(q=>q!==p)
  // Steven can cover a bet even with no chips left. He can only check/call.
  const facing=callsAnything(p)?0:Math.max(0,...opponents.map(q=>callsAnything(q)?game.price+1:q.stack+q.bet))
  const stack=callsAnything(p)?Math.max(p.stack,game.price-p.bet):p.stack
  const args=[stack,p.bet,game.price,game.increment,game.pot,p.actedAt??-1,facing]
  const legal=core.quote(...args.map(BigInt),+game.bomb,BigInt(target))
  const get=i=>Number(core.quoted(i))
  if(target)return legal?{charge:get(7),increment:get(8)}:null
  return {call:get(0),min:get(1),max:get(2),raise:!!get(3),sizes:[get(4),get(5),get(6)]}
}

export function distribute(game,showdown){
  const boards=showdown && game.bomb?[game.board,game.second]:[game.board]
  const rows=Array.from({length:8},(_,i)=>{
    const p=game.players[(game.dealer+1+i)%8]
    const hands=boards.map(row=>!p?.cards.length || p.folded ? {rank:0} :
      showdown?evaluate(p.cards,row):{rank:1})
    core.seat(i,BigInt(p?.paid||0),hands[0].rank,hands[1]?.rank??0)
    return {p,hands}
  })
  core.settle(boards.length)
  const awards=boards.map(()=>[])
  rows.forEach(({p,hands},i)=>{
    if(!p)return
    p.stack+=Number(core.payout(i,2))
    awards.forEach((board,b)=>{
      const amount=Number(core.payout(i,b))
      p.stack+=amount
      if(amount)board.push({id:p.id,player:p.name,amount,hand:hands[b].name,rank:hands[b].rank})
    })
    p.paid=p.bet=0
  })
  // Main-pot winners precede side-pot winners. Ties retain clockwise order.
  for(const row of awards)row.sort((a,b)=>b.rank-a.rank)
  return awards
}
