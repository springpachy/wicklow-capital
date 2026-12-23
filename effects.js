import {seats,tableOrigin,balcony,visitDuration} from './public/layout.js'

export function nearestPlayer(players){
  let seat=-1, best=Infinity
  players.forEach((p,i)=>{
    if(!p?.online || p.bot || p.away)return
    const [x,z]=seats[i]
    const distance=Math.hypot(x+tableOrigin[0]-balcony[0],z+tableOrigin[1]-balcony[1])
    if(distance<best){best=distance;seat=i}
  })
  return seat
}

export function pauseLeft(game,now=Date.now()){
  return game.cat ? Math.max(0,game.cat.started+visitDuration-now) : 0
}

// One visit per room. Only the server chooses the time and the door opener.
// Keep the deadline across updates, disconnects and disk restores.
export function checkVisit(game,now=Date.now(),preview=false){
  if(game.cat || game.catOff || game.ledger.closed || (!preview && !game.playing))return
  const seat=nearestPlayer(game.players)
  if(seat<0)return
  game.catDue ??= now+45000+Math.floor(Math.random()*75000)
  if(now>=game.catDue || (preview && !game.code)){
    game.cat={started:now,seat,name:game.players[seat].name}
    delete game.catDue
  }
}

// One setting for the whole table. Turning it back on draws a new arrival time.
export function setCutscene(game,on){
  if(typeof on!=='boolean' || on===!game.catOff)return false
  game.catOff=!on
  delete game.catDue
  return true
}

// Measure deadlines in table time. During the doorway scene the clock stays
// at the instant the cat arrived, even across seat changes and reconnects.
const turns=new WeakMap()
export function clearTurnClock(game){turns.delete(game)}
export function turnClock(game,now=Date.now()){
  const p=game.players[game.turn]
  const delay=p?.bot?650:p && !p.online?15000:p?.away && game.code?30000:0
  if(!delay){
    turns.delete(game)
    return
  }
  const elapsed=game.cat?Math.min(visitDuration,Math.max(0,now-game.cat.started)):0
  const tableTime=now-elapsed
  const key=[game.number,game.turn,game.board.length,game.price,p.paid,delay].join()
  if(turns.get(game)?.key!==key)turns.set(game,{key,until:tableTime+delay})
  return Math.max(0,turns.get(game).until-tableTime)
}
