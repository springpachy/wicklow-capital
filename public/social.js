// The same small vocabulary drives customization, rendering and server validation.
export const tones=['#ffdab3','#f3b085','#c88358','#9e5d42','#77402f','#502b22','#dba066','#38201b']
export const colors=['#19776a','#ca553c','#425aa5','#b78732','#874f91','#283043','#df88a1','#e6ddbe',
  '#1b1a21','#f6f3ec','#9c2338','#34603c','#6fb0d6','#e08a3c']
export const hairColors=['#261c21','#663a2a','#b55330','#e6b866','#ced1d7','#634bb5','#f1e6c8','#dd7ba3','#3d7cc0','#4a9565']
export const styles=['Crop','Curls','Long','Bun','Shaved','Afro','Ponytail','Locs','Mohawk','Quiff','Bob']
export const glasses=['None','Specs','Shades','Square','Aviators']
export const fits=['Varsity','Sweater','Tracksuit','Hoodie','Suit','T-shirt','Aloha']
export const hats=['None','Cap','Beanie','Snapback','Visor','Cowboy','Fedora','Bucket','Crown']
export const beards=['None','Stubble','Mustache','Goatee','Full beard']
export const mouths=['Smile','Poker face','Smirk','Grin']
// The first trim picks a color that suits the shirt.
export const trims=[null,...colors]
export const pants=['#313852','#1f1e25','#b59a6d','#6c707b','#6a2a35','#e9e3d3','#4c5a3a']
export const shoes=['#ffefd2','#211e2a','#b5382f','#7a4b2c','#3d66ad','#d9a93f']
export const extras=['None','Headphones','Gold chain','Earrings','Scarf']
export const drinks=['No drink','Tipp’s Purple Monster','Black coffee','Diet Dr Pepper','White Monster']
export const drinkIndex=13
// A look is one index into each of these, in this order. Only add to the end of
// a list, so saved looks keep their meaning.
export const options=[tones,colors,hairColors,styles,glasses,fits,hats,beards,mouths,trims,pants,shoes,extras,drinks]
export const reactions=[
  ['👋','Hey'],['👏','Nice hand'],['😂','LOL'],['♥','Love it'],['🤔','Thinking'],['😎','Cool'],
  ['🃏','folding material'],null, // Keep retired ID 7 unavailable to older clients.
  ['🙅','fade dat'],['💸','shit whats 5 dollars'],
  ['🙌','liquidated'],['🏆','Thasshowedoit']
]
// Looks saved before hats and glasses could be combined have six parts. Their
// fifth is none, specs, shades, cap or beanie.
export function validLook(a){
  return Array.isArray(a) && (a.length===6 || a.length===13 || a.length===options.length) &&
    a.every((v,i)=>Number.isInteger(v) && v>=0 && v<options[i].length)
}
export function fullLook(a){
  if(a.length===options.length)return a
  const look=options.map((_,i)=>a[i]??0)
  if(a.length===6 && a[4]>2){look[4]=0;look[6]=a[4]-2}
  return look
}
export function defaultLook(name){
  if(name==='Theo')return [3,1,0,1,0,2]
  if(name==='Maya')return [2,0,1,3,1,0]
  if(name==='Alex')return [0,2,3,0,3,1]
  let n=0
  for(const c of name)n=(n*31+c.charCodeAt(0))>>>0
  return [n%6,(n>>3&7),n%4,n%5,(n>>5&3),n%3]
}
