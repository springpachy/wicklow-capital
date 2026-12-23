import {randomUUID} from 'node:crypto'

// Account links live on the private game, never on a row sent to the table.
// Freeze eligibility at deal time so a later login can't claim a winning hand.
export function beginHand(g){
  const players=g.active
  if(!g.code || players.some(p=>p.bot || p.npc) || !players.some(p=>g.owners?.[p.id]))return null
  g.sessionId??=randomUUID()
  const rows={}
  for(const p of players){
    const user_id=g.owners[p.id]
    if(!user_id)continue
    rows[p.id]={user_id,seat_id:p.id,session_id:g.sessionId,hand_no:g.number,
      mode:g.bomb?'plo':'holdem',heads_up:players.length===2,
      vpip:0,pfr:0,three_chance:0,three_bet:0,aggressive:0,calls:0}
  }
  return {rows,raises:0}
}

// Only accepted actions reach here. Blinds, antes, checks and rejected bets
// are never voluntary calls. Bomb pots have no preflop action.
export function noteAction(g,p,type,paid,couldRaise){
  const hand=g.tracking
  if(!hand)return
  const row=hand.rows[p.id]
  const raise=type==='raise',call=type==='call' && paid>0
  if(g.street==='Pre-flop'){
    if(row){
      if(raise || call)row.vpip=1
      if(raise)row.pfr=1
      if(hand.raises===1 && couldRaise){
        row.three_chance=1
        if(raise)row.three_bet=1
      }
    }
    if(raise)hand.raises++
  }else if(row){
    if(raise)row.aggressive++
    if(call)row.calls++
  }
}

export function completeHand(g,awards,showdown){
  if(!g.tracking)return
  const {rows}=g.tracking
  g.tracking=null
  const changes=g.ledger.hands.at(-1).changes
  const played_at=new Date().toISOString()
  for(const {id,delta} of changes){
    const row=rows[id]
    if(!row)continue
    const seen=showdown && g.active.some(p=>p.id===id)
    const winner=a=>a.id===id
    const won=awards.some(board=>board.some(winner))
    const scoop=awards.length===2 && awards.every(board=>board.length===1 && winner(board[0]))
    g.pendingResults??=[]
    g.pendingResults.push({...row,played_at,net:delta,showdown:+seen,
      showdown_win:+(seen && won),scoop:+scoop})
  }
}
