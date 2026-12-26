// Metres in the room. Seats 7, 0, 1 and 2 share the sectional.
export const tableOrigin=[-.38,.14]
export const seats=[[0,.58],[-.68,.56],[-1.14,.2],[-.84,-.52],[0,-.58],[.78,-.527],[1.14,0],[.68,.56]]
export const balcony=[2.57,-1.0575]
// Everyone but the cat is drawn at this fraction of their modeled size.
export const avatarSize=.93
export const standingHip=.895*avatarSize
export const visitDuration=15000
export const opponents=[
  {id:'sathvik',name:'Sathvik',rule:'Gets extra draws against the future board.'},
  {id:'steven',name:'Steven',rule:'Calls anything, even if he has to put up his car.'},
  {id:'aarush',name:'Aarush Tippa',rule:'Starts weak and changes the runout to win. Folds when drawing dead.'}
]

// Where chips go on the felt, in metres from the middle of the table. The felt's
// ends are half circles around x = ±straight. Bets and the pot stay inside the
// printed white line, and each player's own chips stay outside it.
export const straight=.553
// One holder to the right of each seat, following the rail counterclockwise.
const corner=straight+.389
export const cupPlaces=[
  [.337,.519],[-.337,.519],[-corner,.344],[-corner,-.344],
  [-.337,-.519],[.337,-.519],[corner,-.344],[corner,.344]
]
export const chipRadius=.0215
export const chipGap=.046
export const line={straight:.597,radius:.228}
export const lineWidth=.0035
// How far a point is past the line. Negative is inside.
export function pastLine([x,z]){
  return Math.hypot(x-Math.max(-line.straight,Math.min(line.straight,x)),z)-line.radius
}
// The four stacks of a row of chips whose middle is at [x, z].
export const rowOfChips=(x,z,turn=0)=>[-1.5,-.5,.5,1.5].map(n=>
  [x+Math.cos(turn)*n*chipGap,z-Math.sin(turn)*n*chipGap])
// A bet lies along the line in front of its player, as far out as it fits.
export function betPlace(seat){
  const [x,z]=seats[seat],near=Math.max(-line.straight,Math.min(line.straight,x))
  const turn=Math.atan2(x-near,z),clear=chipRadius+lineWidth/2+.009
  let out=line.radius-clear
  const at=()=>[near+Math.sin(turn)*out,Math.cos(turn)*out]
  while(rowOfChips(...at(),turn).some(p=>pastLine(p)>-clear))out-=.001
  return {at:at(),turn}
}
// The pot sits past the river card, inside the line and between any bets. Table
// view enlarges a single board, which moves the pot and the print beside the
// cards farther out. A double board has no room to grow inside the line.
export const potPlace=[.476,0]
export const roomy={scale:1.28,pot:[.622,-.035],out:.092}
// The middle of a player's cards, and what lies around them.
export const cardDepth=.374
export function seatPlace(seat){
  const [x,z]=seats[seat],near=Math.max(-straight,Math.min(straight,x))
  const turn=Math.atan2(x-near,z)
  return {at:[near+Math.sin(turn)*cardDepth,Math.cos(turn)*cardDepth],turn}
}
export const stackOffset=seat=>[.123,seat===2 || seat===6?-.051:-.027]
// The dealer and ZYN buttons, from the middle of the cards. A player with both
// gets the second place. Seats 1 and 5 have a neighbor's chips on their usual
// side, so their buttons go past their own chips. The end seats only have
// room for two one behind the other.
export const buttonRadius=.043
export function buttonPlaces(seat){
  if(seat===2 || seat===6)return [[-.19,-.102],[-.178,.024]]
  const depth=seat===5?-.0975:-.035
  return (seat===1 || seat===5?[.335,.425]:[-.142,-.232]).map(x=>[x,depth])
}
