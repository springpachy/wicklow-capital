import {mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {Game} from './game.js'
import {Ledger} from './ledger.js'
import {sessions as folder} from './retention.js'

// Save the exact hand as well as the balance sheet so a restart never
// treats a half-played pot as settled. These files are outside the web root.
export function snapshot(game){
  const {timer,visitTimer,expire,...state}=game
  // Retain counters across reconnects only while the session is running.
  // The live final ledger can still export them until this room unloads.
  if(game.ledger.closed)delete state.running
  state.players=game.players.map(p=>{
    if(!p)return null
    const {socket,...data}=p
    return {...data,online:!!p.bot}
  })
  return state
}

export function hydrate(data){
  const game=Object.assign(new Game(),data)
  game.ledger=Object.assign(new Ledger(),data.ledger)
  // A reopened table waits for someone to deal.
  if(!game.playing)game.auto=false
  // Drop manual payment flags from older room snapshots.
  for(const row of game.ledger.accounts)delete row.settled
  return game
}

export function save(game){
  try{
    mkdirSync(folder,{recursive:true,mode:0o700})
    const file=new URL(game.code+'.json',folder)
    const tmp=new URL(game.code+'.tmp',folder)
    writeFileSync(tmp,JSON.stringify(snapshot(game)),{mode:0o600})
    renameSync(tmp,file)
    return true
  }catch(error){
    console.error('Session save failed',error.code)
    return false
  }
}

export function restore(code){
  if(typeof code!=='string' || !/^[a-f0-9]{24}$/.test(code))return null
  try{
    const data=JSON.parse(readFileSync(new URL(code+'.json',folder),'utf8'))
    return hydrate(data)
  }catch(error){
    if(error.code!=='ENOENT')console.error('Session restore failed',error.code)
    return null
  }
}
