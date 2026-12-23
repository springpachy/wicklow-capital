// Aarush can edit the undealt deck only. A low, rainbow starting hand
// comes from his own cards and the stub, leaving the normal board in place.
const ranks='23456789TJQKA'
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

// Compare many possible boards without allocating solver objects for every
// five-card subset. Actual pot awards still go through the regular solver.
function* subsets(cards,n,from=0,picked=[]){
  if(!n){yield picked.slice();return}
  for(let i=from;i<=cards.length-n;i++){
    picked.push(cards[i])
    yield* subsets(cards,n-1,i+1,picked)
    picked.pop()
  }
}
const encode=c=>(ranks.indexOf(c[0])+2)*4+'shcd'.indexOf(c[1])
const holdem=[0,1,2,3,4,5,6]
const omaha=[...subsets([0,1,2,3],2)].flatMap(pair=>
  [...subsets([4,5,6,7,8],3)].map(triple=>pair.concat(triple)))

// A bit for each rank. Hold'em can evaluate all seven cards in one pass.
const high=mask=>31-Math.clz32(mask)
function straight(mask){
  if(mask & (1<<14))mask|=2 // ace also plays low
  return Math.max(0,high(mask & (mask<<1) & (mask<<2) & (mask<<3) & (mask<<4)))
}
function top(mask,n){
  let result=0
  for(let i=0;i<n;i++){
    if(!mask)return 0
    const rank=high(mask)
    result=result*16+rank
    mask^=1<<rank
  }
  return result
}
function rankCards(cards,indices){
  const suits=[0,0,0,0]
  let ranks=0,pairs=0,trips=0,quads=0
  for(const index of indices){
    const card=cards[index],bit=1<<(card>>2)
    suits[card&3]|=bit
    quads|=trips&bit
    trips|=pairs&bit
    pairs|=ranks&bit
    ranks|=bit
  }
  // Each category has five hexadecimal digits for ordered tie breakers.
  // A five-card flush leaves too few other cards for quads or a full house.
  for(const suit of suits){
    const flush=top(suit,5)
    if(flush){
      const run=straight(suit)
      return run?0x800000+run:0x500000+flush
    }
  }
  if(quads)return 0x700000+high(quads)*16+high(ranks^quads)
  const three=high(trips)
  if(trips && (pairs^(1<<three)))return 0x600000+three*16+high(pairs^(1<<three))
  const run=straight(ranks)
  if(run)return 0x400000+run
  if(trips)return 0x300000+three*256+top(ranks^trips,2)
  if(!pairs)return top(ranks,5)
  const first=high(pairs),second=high(pairs^(1<<first))
  if(second>0)return 0x200000+first*256+second*16+high(ranks^(1<<first)^(1<<second))
  return 0x100000+first*4096+top(ranks^pairs,3)
}

export function score(hole,board){
  const cards=hole.concat(board)
  if(hole.length===2)return rankCards(cards,holdem)
  let best=0
  for(const combo of omaha)best=Math.max(best,rankCards(cards,combo))
  return best
}

export function findWin(game,bot){
  const {deck,board,second,bomb}=game
  const own=bot.cards.map(encode)
  const rivals=game.active.filter(p=>p!==bot).map(p=>p.cards.map(encode))
  const remaining=5-board.length
  const available=deck.slice().reverse()
  function* candidates(row){
    // Equal hole ranks always tie unless Aarush can use a hole card for
    // a flush. Avoid searching a million irrelevant pre-flop boards.
    if(!bomb && rivals.some(r=>own.every(c=>r.some(k=>(k>>2)===(c>>2))))){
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
      const full=row.concat(extra).map(encode)
      const best=score(own,full)
      if(rivals.every(hand=>score(hand,full)<best))yield extra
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
