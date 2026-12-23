// The same small vocabulary drives customization, rendering and server validation.
export const tones=['#ffdab3','#f3b085','#c88358','#9e5d42','#77402f','#502b22']
export const colors=['#19776a','#ca553c','#425aa5','#b78732','#874f91','#283043','#df88a1','#e6ddbe']
export const hairColors=['#261c21','#663a2a','#b55330','#e6b866','#ced1d7','#634bb5']
export const styles=['Crop','Curls','Long','Bun','Shaved']
export const gear=['None','Specs','Shades','Cap','Beanie']
export const fits=['Varsity','Sweater','Tracksuit']
export const reactions=[
  ['👋','Hey'],['👏','Nice hand'],['😂','LOL'],['♥','Love it'],['🤔','Thinking'],['😎','Cool'],
  ['🃏','folding material'],null, // Keep retired ID 7 unavailable to older clients.
  ['🙅','fade dat'],['💸','shit whats 5 dollars'],
  ['🙌','liquidated'],['🏆','Thasshowedoit']
]
export function validLook(a){
  return Array.isArray(a) && a.length===6 &&
    [tones,colors,hairColors,styles,gear,fits].every((list,i)=>Number.isInteger(a[i]) && a[i]>=0 && a[i]<list.length)
}
export function defaultLook(name){
  if(name==='Theo')return [3,1,0,1,0,2]
  if(name==='Maya')return [2,0,1,3,1,0]
  if(name==='Alex')return [0,2,3,0,3,1]
  let n=0
  for(const c of name)n=(n*31+c.charCodeAt(0))>>>0
  return [n%6,(n>>3&7),n%4,n%5,(n>>5&3),n%3]
}
