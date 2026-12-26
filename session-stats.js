import {evaluate} from './rules.js'
import {reactions} from './public/social.js'
import {BIG} from './public/stakes.js'

// All session counters use the ledger's stable player ID, never a reusable seat.
// Keep only counts, not the cards or a log of individual decisions.
function counters(g,id){
  g.running??={}
  return g.running[id]??={hands:0,holdem:0,uncontested:0,folds:0,
    vpip:0,pfr:0,three_chance:0,three_bet:0,aggressive:0,calls:0,
    showdown:0,showdown_win:0,scoop:0,rivals:{},emotes:{}}
}
function versus(g,id,other){
  return counters(g,id).rivals[other]??={wins:0,losses:0,ties:0,foldedTo:0,foldedOut:0}
}

export function noteEmote(g,id,reaction){
  if(g.ledger.closed || id===undefined)return
  const {emotes}=counters(g,id)
  emotes[reaction]=(emotes[reaction]||0)+1
}

export function addResult(g,id,row,uncontested){
  const s=counters(g,id)
  s.hands++
  if(row.mode==='holdem')s.holdem++
  if(uncontested)s.uncontested++
  for(const k of ['vpip','pfr','three_chance','three_bet','aggressive','calls','showdown','showdown_win','scoop']){
    s[k]+=row[k]
  }
}

export function addMatchups(g,hand,showdown){
  for(const [id,raiser] of hand.folds||[]){
    counters(g,id).folds++
    if(raiser===null)continue
    versus(g,id,raiser).foldedTo++
    versus(g,raiser,id).foldedOut++
  }
  if(!showdown)return
  // A pair plays once per shared board, independent of side-pot eligibility.
  const live=g.active
  for(const board of g.bomb?[g.board,g.second]:[g.board]){
    const ranks=live.map(p=>evaluate(p.cards,board).rank)
    for(let i=0;i<live.length;i++)for(let j=0;j<live.length;j++){
      if(i===j)continue
      const pair=versus(g,live[i].id,live[j].id)
      if(ranks[i]>ranks[j])pair.wins++
      else if(ranks[i]<ranks[j])pair.losses++
      else pair.ties++
    }
  }
}

const rate=(n,d)=>d?(100*n/d).toFixed(1)+'%':''
const sum=values=>values.reduce((n,v)=>n+v,0)
function top(entries,score){
  // Report ties instead of always giving the first seat the credit.
  const best=entries.reduce((n,x)=>Math.max(n,score(x)),0)
  return best?entries.filter(x=>score(x)===best):[]
}
function describe(g,r,money){
  const s=g.running?.[r.id]
  const pairs=Object.entries(s?.rivals||{}).map(([id,p])=>({...p,name:g.ledger.accounts[id].name}))
  const favorite=Object.entries(s?.emotes||{}).filter(([id])=>reactions[id])
  const leaders=key=>top(pairs,p=>p[key]).map(p=>p.name+' ('+p[key]+')').join(' / ')
  const record=key=>top(pairs,p=>p[key]).map(p=>p.name+' ('+[p.wins,p.losses,p.ties].join('–')+')').join(' / ')
  return {
    name:r.name,npc:!!r.npc,buyIn:r.deposits[0].amount,rebuys:r.deposits.length-1,
    total:r.total,balance:r.balance,holdem:r.holdem,plo:r.plo,net:r.balance-r.total,...money,
    tracked:s?.hands||0,folds:s?.folds,uncontested:s?.uncontested,
    vpip:rate(s?.vpip,s?.holdem),pfr:rate(s?.pfr,s?.holdem),
    threeBet:rate(s?.three_bet,s?.three_chance),
    aggression:s?.calls?(s.aggressive/s.calls).toFixed(2):s?.aggressive?'∞':'',
    showdowns:s?.showdown,won:s?.showdown_win,winRate:rate(s?.showdown_win,s?.showdown),
    scoops:s?.scoop,foldsCaused:sum(pairs.map(p=>p.foldedOut)),
    foldedTo:leaders('foldedTo'),foldedOut:leaders('foldedOut'),
    winsAgainst:record('wins'),nemesis:record('losses'),
    emotes:sum(favorite.map(([,n])=>n)),
    favorite:top(favorite,([,n])=>n).map(([id,n])=>reactions[id][1]+' ('+n+')').join(' / ')
  }
}

// Rebuild money stats from settled deltas. Open pots and rebuys never
// inflate the streak, high-water mark or recovery from a low point.
export function sessionReport(g){
  const {accounts,hands,opened,closed}=g.ledger
  const stats=accounts.map(()=>({hands:0,holdemHands:0,holdemBB:0,ploHands:0,positive:0,
    streak:0,best:0,worst:0,comeback:0,run:0,netSoFar:0,low:0}))
  for(const h of hands)for(const {id,delta} of h.changes){
    const s=stats[id]
    s.hands++
    if(h.mode==='plo')s.ploHands++
    else{
      s.holdemHands++
      s.holdemBB+=delta/(h.big??BIG)
    }
    if(delta>0)s.positive++
    s.run=delta>0?s.run+1:0
    s.streak=Math.max(s.streak,s.run)
    s.best=Math.max(s.best,delta)
    s.worst=Math.min(s.worst,delta)
    s.netSoFar+=delta
    s.low=Math.min(s.low,s.netSoFar)
    if(s.low<0)s.comeback=Math.max(s.comeback,s.netSoFar-s.low)
  }
  const rows=accounts.map(r=>{
    const {run,netSoFar,low,...money}=stats[r.id]
    return describe(g,r,money)
  })
  return {opened,closed,through:hands.at(-1)?.number||0,rows}
}
