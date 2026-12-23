// Each card uses six bits, lowest position first. Shared by the server and worker.
export function pack(cards){
  return cards.reduce((out,card,i)=>{
    const rank='23456789TJQKA'.indexOf(card[0]), suit='shcd'.indexOf(card[1])
    if(rank<0 || suit<0 || card.length!==2 || i>=5)throw new Error('Invalid card')
    return out | (4*rank+suit)<<(6*i)
  },0)
}
