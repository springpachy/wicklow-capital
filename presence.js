import {noteEmote} from './session-stats.js'
import {defaultLook,validLook,reactions} from './public/social.js'

// Presence is transient. Movement and emotes never call update(), save a
// snapshot, or reset someone else's betting controls or away timer.
export function presence(ws,msg,send){
  const g=ws.game, seat=ws.seat, p=g.players[seat]
  const now=performance.now()
  const emit=fields=>{
    for(const q of g.players)if(q?.socket)send(q.socket,{type:msg.type,seat,...fields})
  }
  switch(msg.type){
    case 'look':
      if(validLook(msg.look) && !(now<ws.nextLook)){
        ws.nextLook=now+250
        p.look=msg.look
        emit({look:p.look})
      }
      return true
    case 'pose': {
      if(!p.away || !g.code || now<ws.nextPose)return true
      const {x,z,yaw}=msg
      if(![x,z,yaw].every(Number.isFinite) || x < -12 || x>5.5 || z < -7.6 || z>0)return true
      ws.nextPose=now+60
      ws.pose={x,z,yaw:yaw%(2*Math.PI)}
      emit({pose:ws.pose})
      return true
    }
    case 'emote':
      if(!p.away && Number.isInteger(msg.id) && reactions[msg.id] && !(now<ws.nextEmote)){
        ws.nextEmote=now+1200
        noteEmote(g,p.id,msg.id)
        emit({id:msg.id})
      }
      return true
    default:return false
  }
}

export function dress(p,look){
  p.look=validLook(look)?look:p.look??defaultLook(p.name)
}
