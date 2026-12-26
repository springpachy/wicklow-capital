// Only a locked all-in runout reveals the live hands before the river.
export function allInCards(g){
  if(g.pending!=='runout' || g.turn!==-1)return null
  const me=g.players[g.you]
  if(!me?.cards.length || me.folded)return null
  const live=g.players.filter(p=>p?.cards.length && !p.folded)
  if(live.length<2 || !live.some(p=>!p.stack) || live.some(p=>p.cards.includes(null)))return null
  const opponents=live.filter(p=>p!==me).map(p=>p.cards)
  return {cards:me.cards,board:g.board,second:g.second,opponents}
}

// Each card uses six bits, lowest position first. Shared by the server and worker.
export function pack(cards){
  return cards.reduce((out,card,i)=>{
    const rank='23456789TJQKA'.indexOf(card[0]), suit='shcd'.indexOf(card[1])
    if(rank<0 || suit<0 || card.length!==2 || i>=5)throw new Error('Invalid card')
    return out | (4*rank+suit)<<(6*i)
  },0)
}
