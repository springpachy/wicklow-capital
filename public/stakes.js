// All game amounts are integer cents of play money.
export const BUY_IN = 2000
export const SMALL = 10
export const BIG = 20
export const defaults = Object.freeze({small:SMALL,big:BIG,mode:'rotation'})
export function validRules(r){
  return validAmount(r?.small) && validAmount(r.big) && r.small<=r.big &&
    ['rotation','holdem','plo'].includes(r.mode)
}
const stake=n=>n<100?n+'¢':money(n)
export const blinds=r=>stake(r.small)+' / '+stake(r.big)+' blinds'
export const gameLabel=r=>r.mode==='rotation'?'ZYN rotation':r.mode==='plo'?'Double-board PLO':'Hold’em'
export const chips = [
  {name:'Cream', value:10, color:'#f5dfb5', label:'10¢'},
  {name:'Pink', value:25, color:'#ee72a0', label:'25¢'},
  {name:'Blue', value:100, color:'#2862d7', label:'$1'},
  {name:'Purple', value:500, color:'#8245c1', label:'$5'}
]
export const ANTE = chips[1].value * 2
export const money = cents => '$'+(cents/100).toFixed(2)
export const validAmount = cents => Number.isSafeInteger(cents) && cents>0 && cents<=Number.MAX_SAFE_INTEGER/16

// Reserve change before making large chips. Unrepresentable cents stay in the balance.
export function counts(cents) {
  const result=[0,0,0,0]
  const spend=(i,n)=>{
    result[i]+=n
    cents-=n*chips[i].value
  }
  if(cents>=500){
    spend(0,10)
    spend(1,8)
  }
  if(cents>=700)spend(2,Math.min(7,Math.floor((cents-500)/100)))
  for(const i of [3,2,1]){
    let n=Math.floor(cents/chips[i].value)
    const left=cents-n*chips[i].value
    if(i>1 && (left%10>=5 && left<25) && n)n--
    if(i===1 && n && left%10>=5)n--
    spend(i,n)
  }
  spend(0,Math.floor(cents/10))
  return result
}
