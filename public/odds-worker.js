import {pack} from './pack.js'

let engine
self.onmessage=async ({data})=>{
  const {id,cards,board,second,opponents}=data
  try{
    engine??=WebAssembly.instantiateStreaming(fetch('/poker.wasm'))
    const {instance:{exports:core}}=await engine
    const trials=5000
    const seed=crypto.getRandomValues(new Uint32Array(1))[0]
    opponents.forEach((hand,i)=>core.opponent(i,pack(hand)))
    if(!core.simulate(pack(cards),pack(board),pack(second),cards.length,board.length,opponents.length+1,trials,seed)){
      throw new Error('Invalid sample')
    }
    const exact=(5-board.length)*(cards.length/2)<=2
    postMessage({id,values:Array.from({length:6},(_,i)=>core.probability(i)),trials,exact})
  }catch{
    engine=undefined
    postMessage({id,error:true})
  }
}
