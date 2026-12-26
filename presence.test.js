import test from 'node:test'
import assert from 'node:assert/strict'
import {dress,presence} from './presence.js'
import {reactions,options,validLook,fullLook,defaultLook,drinkIndex,drinks} from './public/social.js'
import {Game,player} from './game.js'

function session(){
  const g=new Game()
  g.code='private'
  const sockets=[0,1].map(seat=>({game:g,seat}))
  for(const socket of sockets)g.players[socket.seat]={...player('Player '+socket.seat),socket}
  const messages=[]
  const emit=msg=>presence(sockets[0],msg,(socket,event)=>messages.push([socket.seat,event]))
  return {g,messages,emit}
}

test('avatars allow only known customization options, and emotes stay at the sender’s seat',()=>{
  const {g,emit,messages}=session()
  const p=g.players[0]
  dress(p,[0,1,2,3,4,1])
  emit({type:'look',look:[0,2,5,1,-1,8]})
  emit({type:'emote',id:reactions.length})
  emit({type:'emote',id:7})
  assert.equal(messages.length,0)
  assert.deepEqual(p.look,[0,1,2,3,4,1])
  emit({type:'look',look:[2,3,1,0,0,2]})
  assert.deepEqual(g.view(1).players[0].look,[2,3,1,0,0,2])
  messages.length=0
  emit({type:'emote',id:1,seat:1})
  emit({type:'emote',id:2})
  assert.deepEqual(messages,[0,1].map(i=>[i,{type:'emote',seat:0,id:1}]))
})

test('looks saved with six parts still work and keep their hat or glasses',()=>{
  assert.ok(validLook(defaultLook('Theo')) && validLook([5,7,5,4,4,2]))
  assert.deepEqual(fullLook([2,0,1,3,1,0]),[2,0,1,3,1,0,0,0,0,0,0,0,0,0])
  assert.deepEqual(fullLook([0,2,3,0,3,1]),[0,2,3,0,0,1,1,0,0,0,0,0,0,0])
  assert.deepEqual(fullLook([0,2,3,0,4,1]),[0,2,3,0,0,1,2,0,0,0,0,0,0,0])
})

test('adding drinks preserves newer glasses and hats, and broadcasts only the sender’s choice',()=>{
  const old=[2,0,1,3,4,0,8,1,0,2,4,3,2]
  assert.ok(validLook(old))
  assert.deepEqual(fullLook(old),[...old,0])
  for(let id=0;id<drinks.length;id++){
    const {g,emit,messages}=session()
    const look=fullLook(old).with(drinkIndex,id)
    emit({type:'look',seat:1,look})
    assert.deepEqual(messages,[0,1].map(i=>[i,{type:'look',seat:0,look}]))
    assert.ok(g.move(0,3))
    assert.equal(g.view(1).players[3].look[drinkIndex],id)
    assert.equal(g.players[1].look,undefined)
  }
  for(const id of [-1,1.5,'coffee',drinks.length])assert.equal(validLook([...old,id]),false)
})

test('a full look reaches the table, and one with an unknown part does not',()=>{
  const {g,emit,messages}=session()
  const last=options.map(list=>list.length-1)
  assert.equal(fullLook(last),last)
  for(let i=0;i<last.length;i++)assert.equal(validLook(last.with(i,last[i]+1)),false)
  assert.equal(validLook([...last,0]),false)
  assert.equal(validLook(last.slice(0,9)),false)
  emit({type:'look',look:last})
  assert.equal(messages.length,2)
  assert.deepEqual(g.view(1).players[0].look,last)
})

test('each table phrase reaches both players with its own emote ID',()=>{
  const phrases=[[6,'folding material'],[8,'fade dat'],[9,'shit whats 5 dollars'],[10,'liquidated'],[11,'Thasshowedoit']]
  for(const [id,phrase] of phrases){
    const {messages,emit}=session()
    assert.equal(reactions[id][1],phrase)
    emit({type:'emote',id})
    assert.deepEqual(messages,[0,1].map(i=>[i,{type:'emote',seat:0,id}]))
  }
})

test('walk updates require an away player and transfer only finite, bounded pose fields',()=>{
  const {g,emit,messages}=session()
  const pose={type:'pose',x:0,z:-1.4,yaw:1}
  emit(pose)
  g.players[0].away=true
  emit({...pose,x:NaN})
  emit({...pose,z:300})
  assert.equal(messages.length,0)
  emit({...pose,token:'hidden',seat:1})
  assert.deepEqual(messages[1],[1,{type:'pose',seat:0,pose:{x:0,z:-1.4,yaw:1}}])
  assert.deepEqual(g.view(1).players[0].pose,messages[1][1].pose)
  g.players[0].away=false
  assert.equal(g.view(1).players[0].pose,undefined)
})

test('a short all-in cannot reopen betting for the original raiser',()=>{
  const g=new Game()
  for(const i of [0,1,2])g.players[i]=player('Player '+i,false,i===1?115:1000)
  g.deal()
  assert.ok(g.act(g.turn,'raise',100))
  assert.ok(g.act(g.turn,'raise',115))
  assert.ok(g.act(g.turn,'call'))
  assert.equal(g.options(0).raise,false)
  assert.equal(g.act(0,'raise',200),false)
  assert.equal(g.options(0).call,15)
})
