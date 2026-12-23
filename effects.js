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

// Milliseconds. A turn lasts the same whether the player is seated or walking around.
export const TURN=30000
export const EXTENSION=30000
const OFFLINE=15000, RETURN=10000
const paces={street:700,runout:1700,showdown:1600}

// What the table is waiting for, and for how long. Practice waits for the player.
function waiting(game){
  const {number,turn,board,price,pending}=game
  if(pending)return {key:[number,pending,board.length].join(),delay:paces[pending]}
  const p=game.players[turn]
  if(p)return {key:[number,turn,board.length,price,p.paid].join(),
    delay:p.bot?650:!p.online?OFFLINE:game.code?TURN:0,human:!p.bot}
  if(game.dealsNext)return {key:number+',deal',delay:game.street==='Showdown'?8000:4500}
  return {delay:0}
}

// Measure deadlines in table time. During the doorway scene the clock stays
// at the instant the cat arrived, even across seat changes and reconnects.
const turns=new WeakMap()
export function clearTurnClock(game){turns.delete(game)}
export function turnClock(game,now=Date.now()){
  const {key,delay,human}=waiting(game)
  if(!delay){
    turns.delete(game)
    return
  }
  const elapsed=game.cat?Math.min(visitDuration,Math.max(0,now-game.cat.started)):0
  const tableTime=now-elapsed
  let clock=turns.get(game)
  if(clock?.key!==key){
    clock={key,delay,until:tableTime+delay}
    turns.set(game,clock)
  }else if(clock.delay!==delay){
    // Losing the connection shortens the turn. Coming back restores what was left
    // of it, with a moment to look at the table, so refreshing never buys more time.
    if(delay===OFFLINE && human){
      clock.seated=clock.until
      clock.until=tableTime+delay
    }else clock.until=clock.seated?Math.max(clock.seated,tableTime+RETURN):tableTime+delay
    clock.delay=delay
  }
  return Math.max(0,clock.until-tableTime)
}

// Spend one of the player's extensions on the turn in progress.
export function extend(game,seat){
  const p=game.players[seat],clock=turns.get(game)
  if(!game.code || game.turn!==seat || !clock || !(p.extensions>0))return false
  p.extensions--
  clock.until+=EXTENSION
  return true
}
