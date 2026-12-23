import {evaluate} from './rules.js'

// Aarush can edit the undealt deck only. A low, rainbow starting hand
// comes from his own cards and the stub, leaving the normal board in place.
export function weakHand(game,bot){
  const pool=game.deck.slice(0,game.deck.length-(game.bomb?10:5)).concat(bot.cards)
  const cards=[]
  for(const rank of '45273689TJQKA'){
    const matches=pool.filter(c=>c[0]===rank)
    const card=matches.find(c=>!cards.some(k=>k[1]===c[1])) || matches[0]
    if(card)cards.push(card)
    if(cards.length===bot.cards.length)break
  }
  const rest=pool.filter(c=>!cards.includes(c))
  game.deck.splice(0,rest.length,...rest)
  bot.cards=cards
}

function* subsets(cards,n,from=0,picked=[]){
  if(!n){yield picked.slice();return}
  for(let i=from;i<=cards.length-n;i++){
    picked.push(cards[i])
    yield* subsets(cards,n-1,i+1,picked)
    picked.pop()
  }
}

export function findWin(game,bot){
  const {deck,board,second,bomb}=game
  const own=bot.cards
  const rivals=game.active.filter(p=>p!==bot).map(p=>p.cards)
  const remaining=5-board.length
  const available=deck.slice().reverse()
  function* candidates(row){
    // Equal hole ranks always tie unless Aarush can use a hole card for
    // a flush. Avoid searching a million irrelevant pre-flop boards.
    if(!bomb && rivals.some(r=>own.every(c=>r.some(k=>k[0]===c[0])))){
      for(const suit of new Set(bot.cards.map(c=>c[1]))){
        const suited=c=>c[1]===suit
        const need=5-bot.cards.filter(suited).length-row.filter(suited).length
        for(let n=Math.max(0,need);n<=remaining;n++){
          for(const suitedCards of subsets(available.filter(suited),n)){
            for(const rest of subsets(available.filter(c=>!suited(c)),remaining-n))yield suitedCards.concat(rest)
          }
        }
      }
    }else yield* subsets(available,remaining)
  }
  function* wins(row){
    for(const extra of candidates(row)){
      const full=row.concat(extra)
      const best=evaluate(own,full).rank
      if(rivals.every(hand=>evaluate(hand,full).rank<best))yield extra
    }
  }
  const a=wins(board)
  let first=a.next().value
  if(!bomb){
    if(!first)return false
    moveToTop(deck,first)
    return true
  }
  // Pair compatible runouts on A and B. With at most two cards missing
  // per board, each board needs only one pass through its combinations.
  const b=wins(second)
  let other=b.next().value
  if(!first && !other)return false
  if(first && other && first.some(c=>other.includes(c))){
    const alternatives=[other,...b]
    for(const left of [first,...a]){
      const right=alternatives.find(r=>!left.some(c=>r.includes(c)))
      if(right){first=left;other=right;break}
    }
    if(first.some(c=>other.includes(c)))other=null
  }
  first??=available.filter(c=>!other.includes(c)).slice(0,remaining)
  other??=available.filter(c=>!first.includes(c)).slice(0,remaining)
  moveToTop(deck,first.flatMap((c,i)=>[c,other[i]]))
  return true
}

function moveToTop(deck,cards){
  for(const c of cards)deck.splice(deck.indexOf(c),1)
  deck.push(...cards.reverse())
}
