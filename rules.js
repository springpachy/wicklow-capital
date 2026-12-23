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

// The five cards that make a hand, so the table can point them out. The Rust
// engine decides who wins. This only finds the cards behind its answer.
export function bestFive(cards,board){
  const pick=(row,n)=>n?row.flatMap((c,i)=>pick(row.slice(i+1),n-1).map(rest=>[c,...rest])):[[]]
  const hands=cards.length===4
    ?pick(cards,2).flatMap(two=>pick(board,3).map(three=>[...two,...three]))
    :pick([...cards,...board],5)
  const score=five=>{
    const values=five.map(c=>'23456789TJQKA'.indexOf(c[0])+2)
    const count=v=>values.filter(x=>x===v).length
    const groups=[...new Set(values)].sort((a,b)=>count(b)-count(a) || b-a)
    const wheel=groups.join()==='14,5,4,3,2'
    const straight=groups.length===5 && (wheel || groups[0]-groups[4]===4)
    const flush=five.every(c=>c[1]===five[0][1])
    const [a,b=0]=groups.map(count)
    const kind=straight && flush?8:a===4?7:a===3 && b===2?6:flush?5:straight?4:a===3?3:a===2 && b===2?2:a===2?1:0
    // Compare the kind of hand first, then each group of cards from most to least important.
    return [kind,...(wheel?[5]:groups),0,0,0,0].slice(0,6).reduce((n,v)=>n*15+v,0)
  }
  let best,top=-1
  for(const hand of hands){
    const n=score(hand)
    if(n>top){top=n;best=hand}
  }
  return best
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
      if(amount)board.push({p,id:p.id,player:p.name,amount,hand:hands[b].name,rank:hands[b].rank})
    })
    p.paid=p.bet=0
  })
  // Main-pot winners precede side-pot winners. Ties retain clockwise order.
  for(const row of awards)row.sort((a,b)=>b.rank-a.rank)
  return awards
}
