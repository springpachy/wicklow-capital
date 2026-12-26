import {sessionReport} from './session-stats.js'
import {presence,dress} from './presence.js'
import {watchCameras} from './cameras.js'
import {accounts,configure,findSeatAccount} from './accounts.js'
import {expired,scheduleCleanup} from './retention.js'
import {persistence} from './cloud.js'
import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {randomBytes} from 'node:crypto'
import {WebSocketServer, WebSocket} from 'ws'
import {Game, player, practice, botAction} from './game.js'
import {checkVisit,setCutscene,pauseLeft,turnClock,clearTurnClock,extend} from './effects.js'

import {BUY_IN, validAmount} from './public/stakes.js'

const config=configure()
const files = new Map(['career.js','career.css','avatars.js','drinks.js','social.js','pack.js','poker.wasm','poker.css','poker.js','odds-worker.js',
  'stakes.js','book.js','book.css','index.html','style.css','app.js','room.js','table.js','model.js',
  'house.js','walk.js','sight.js','decor.js','layout.js','effects.js','cat.js','patrol.js','kitchen.js','actors.js'].map(f=>['/'+f,'public/'+f]))
for (const f of ['three.module.js','three.core.js']) files.set('/'+f,'node_modules/three/build/'+f)
files.set('/rounded.js','node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js')
for (const f of ['dm-sans','cormorant-garamond']) {
  files.set('/'+f+'.woff2','node_modules/@fontsource/'+f+'/files/'+f+'-latin-600-normal.woff2')
}
const server = http.createServer(async (req,res)=>{
  const path = req.url.split('?')[0]
  if(path.startsWith('/auth/') || path.startsWith('/api/'))return auth.route(req,res)
  const file = files.get(path==='/'?'/index.html':path)
  if (!file) return res.writeHead(404).end()
  try {
    const data = await readFile(new URL(file,import.meta.url))
    const type = {wasm:'application/wasm',js:'text/javascript',css:'text/css',html:'text/html',woff2:'font/woff2'}[file.split('.').pop()]
    res.writeHead(200,{'Content-Type':type,'Cache-Control':file.startsWith('public/')?'no-cache':'public,max-age=86400'})
    res.end(data)
  } catch { res.writeHead(500).end() }
})

const rooms = new Map()
const wss = new WebSocketServer({server,maxPayload:1024})
const storage=persistence(config?.store,(game,notice)=>{
  for(const p of game.players)if(p?.socket)send(p.socket,{notice})
})
const auth=accounts(config,session=>{
  for(const ws of wss.clients)if(ws.account===session)ws.close(4002,'Sign in again')
},storage.ready)
watchCameras(wss)
function send(ws,data) {
  if (ws?.readyState===WebSocket.OPEN) ws.send(JSON.stringify(data))
}

function update(g) {
  clearTimeout(g.timer)
  clearTimeout(g.visitTimer)
  const now=Date.now()
  checkVisit(g,now)
  const remaining=pauseLeft(g,now)
  const delay=turnClock(g,now)
  const saved=g.code?storage.save(g):true
  // Everyone at a private table sees how long a player has left, or when the next hand starts.
  const clock=g.code && delay!==undefined && !g.pending && !g.players[g.turn]?.bot?delay+remaining:undefined
  g.players.forEach((p,i)=>{
    if(!p?.socket)return
    p.socket.seat=i
    send(p.socket,{...g.view(i),room:g.code || '',saved,cat:g.cat,catOff:!!g.catOff,now,clock})
  })
  // The visit owns the timer until the original deadline, even after a join.
  if(remaining){
    g.timer=setTimeout(()=>update(g),remaining)
    return
  }
  // A visit due while everyone is walking waits for someone to sit back down.
  if(g.playing && g.catDue>now){
    g.visitTimer=setTimeout(()=>update(g),g.catDue-now)
  }
  if(delay!==undefined){
    g.timer=setTimeout(()=>{
      const p=g.players[g.turn]
      if(g.pending)g.step()
      else if(!p)g.deal()
      else if(p.bot)botAction(g)
      else{
        // Someone who runs out of time in their seat may have left the computer.
        if(p.online && !p.away){
          p.sitOut=p.timedOut=true
          send(p.socket,{notice:'You ran out of time. You will sit out the next hand unless you play again first.'})
        }
        g.act(g.turn,g.options(g.turn).call?'fold':'call')
      }
      update(g)
    },delay)
  }
}

function detach(ws) {
  const g = ws.game
  if (!g) return
  const p = g.players[ws.seat]
  ws.game = null
  if (p?.socket!==ws) return
  p.socket = null
  p.online = false
  if (g.players.some(q=>q?.socket)) update(g)
  else {
    clearTimeout(g.timer)
    clearTimeout(g.visitTimer)
    clearTurnClock(g)
    if(g.code && storage.save(g)){
      const expire=()=>{
        if(storage.busy(g.code))g.expire=setTimeout(expire,60000)
        else rooms.delete(g.code)
      }
      g.expire=setTimeout(expire,60000)
    }
  }
}

async function join(ws,msg) {
  const name = String(msg.name||'').trim().slice(0,16) || 'You'
  let token = String(msg.token||'')
  if (!/^[a-f0-9]{32}$/.test(token)) return
  const buyIn=msg.buyIn===undefined?BUY_IN:msg.buyIn
  if(!validAmount(buyIn))return send(ws,{error:'Enter a positive buy-in in dollars and cents.'})
  let g,seat = 0
  if (msg.type==='practice') g = practice(name,buyIn,msg.bomb===true,Array.isArray(msg.npcs)?msg.npcs:[])
  else if (msg.type==='create') {
    g = new Game()
    g.code = randomBytes(12).toString('hex')
    if(msg.rules!==undefined && !g.setRules(0,msg.rules))return send(ws,{error:'Invalid table rules.'})
    rooms.set(g.code,g)
  } else {
    g=rooms.get(msg.room)
    if(!g){
      const restored=await storage.load(msg.room)
      if(ws.readyState!==WebSocket.OPEN)return
      g=rooms.get(msg.room)||restored
    }
    if (!g || expired(g)) return send(ws,{error:'This table has closed. Ask for a fresh link.'})
    const account=findSeatAccount(g,token,ws.account)
    if(account===null)return send(ws,{login:true,error:'Sign in with the account that owns this seat.'})
    if(account)token=account.token
    if(!account && (msg.resume || g.ledger.closed))
      return send(ws,{error:'This seat is unavailable. Check your original table tab.'})
    if(!account && g.ledger.accounts.some(r=>r.name.toLowerCase()===name.toLowerCase()))
      return send(ws,{error:'That name is already on the ledger. Use a different name or return to your original tab.'})
    seat=account?g.players.findIndex(p=>p?.id===account.id):-1
    if(seat<0){
      const place=g.openSeat()
      seat=place.seat
      send(place.bumped?.socket,{notice:'A new player needed the last open seat, so you are staying where you are.'})
      if(seat===undefined && !g.playing){
        const away=g.players.findIndex(p=>!p.online && p.id!==0)
        if(away>=0){
          seat=away
          g.players[seat]=null
        }
      }
      if(seat===undefined)return send(ws,{error:'All eight seats are taken.'})
      if(account)g.players[seat]={...player(account.name,false,account.balance),id:account.id}
    }
    rooms.set(g.code,g)
  }
  g.paced=true
  if(msg.type==='practice' && msg.catOff===true)setCutscene(g,false)
  detach(ws)
  clearTimeout(g.expire)
  ws.game = g
  ws.seat = seat
  const p = g.players[seat] ??= player(name,false,buyIn)
  if(p.socket && p.socket!==ws){
    p.socket.game=null
    p.socket.close(4001,'Seat resumed')
  }
  ws.pose=undefined
  dress(p,ws.account?.profile.look??msg.look)
  Object.assign(p,{online:true,away:msg.resume===true && msg.away===true,socket:ws,token})
  g.ledger.enroll(p)
  if(ws.account && g.code){
    g.owners??={}
    g.owners[p.id]=ws.account.id
    if(!ws.account.profile.nickname || !msg.resume){
      auth.update(ws.account,{nickname:p.name,look:p.look})
    }
  }
  update(g)
}

wss.on('connection',(ws,req)=>{
  if(config && req.headers.origin && req.headers.origin!==config.origin){
    ws.close(4003,'Check APP_ORIGIN')
    return
  }
  ws.account=auth.current(req)
  ws.alive = true
  ws.on('pong',()=>ws.alive=true)
  ws.on('error',()=>ws.terminate())
  ws.on('close',()=>detach(ws))
  ws.on('message',data=>{
    let msg
    try { msg = JSON.parse(data) } catch { return }
    if (!msg || typeof msg!=='object') return
    if(ws.joining || ws.readyState!==WebSocket.OPEN)return
    if(msg.type==='tableInfo' && !ws.game && !ws.previewed && typeof msg.room==='string'){
      ws.previewed=true
      const preview=g=>{
        if(g && !expired(g) && !g.ledger.closed)send(ws,{tableInfo:g.nextRules||g.rules,room:g.code})
      }
      if(rooms.has(msg.room))preview(rooms.get(msg.room))
      else storage.load(msg.room).then(preview).catch(()=>{})
      return
    }
    if(['practice','create','join'].includes(msg.type)){
      ws.joining=true
      return join(ws,msg).catch(()=>send(ws,{error:'Cannot load this table right now. Try again shortly.'}))
        .finally(()=>{ws.joining=false})
    }
    const g = ws.game
    if (!g) return
    if(presence(ws,msg,send)){
      if(msg.type==='look' && msg.look && msg.look===g.players[ws.seat].look){
        auth.update(ws.account,{look:msg.look})
      }
      return
    }
    const actor=g.players[ws.seat].id
    if(msg.type==='rules'){
      if(g.setRules(actor,msg.rules))update(g)
      else send(ws,{notice:'Only the host can set valid rules for an open table.'})
      return
    }
    if(msg.type==='sessionStats'){
      send(ws,{sessionStats:sessionReport(g)})
      return
    }
    if(msg.type==='history'){
      send(ws,{history:g.ledger.hands})
      return
    }
    // Reconnecting while walking can restore away status even during the visit.
    if(msg.type==='away' && !g.ledger.closed){
      if(!!g.players[ws.seat].away===(msg.away===true))return
      if(!msg.away)ws.pose=undefined
      g.players[ws.seat].away=msg.away===true
      update(g)
      return
    }
    if(pauseLeft(g))return
    if(msg.type==='visit' && !g.code && !g.cat && !g.ledger.closed){
      checkVisit(g,Date.now(),true)
      update(g)
      return
    }
    if(msg.type==='endSession'){
      if(g.ledger.close(g,actor,msg.bank,msg.mode))update(g)
      else send(ws,{notice:'Ledger update declined. Only the host can close a balanced session between hands.'})
      return
    }
    if(g.ledger.closed)return
    if(msg.type==='cutscene'){
      if(setCutscene(g,msg.on))update(g)
      return
    }
    if(msg.type==='seat'){
      if(g.move(ws.seat,msg.to))update(g)
      else send(ws,{notice:'That seat is no longer open.'})
      return
    }
    if(msg.type==='npc'){
      if(g.toggleNPC(actor,msg.npc))update(g)
      else send(ws,{notice:'Only the host can change NPCs between hands. Check for a free seat and name.'})
      return
    }
    if(msg.type==='rebuy'){
      if(g.rebuy(ws.seat,msg.buyIn))update(g)
      return
    }
    const p=g.players[ws.seat]
    if(msg.type==='sitOut'){
      if(!g.code || typeof msg.on!=='boolean' || msg.on===!!p.sitOut)return
      p.sitOut=msg.on
      p.timedOut=false
      update(g)
      return
    }
    if(msg.type==='extend'){
      if(extend(g,ws.seat))update(g)
      return
    }
    if(msg.type==='pause'){
      if(g.playing || !g.auto)return
      g.auto=false
      update(g)
      return
    }
    if(msg.type==='deal'){
      if(!g.deal())return
      g.auto=true
      update(g)
      return
    }
    if(!g.act(ws.seat,msg.type,msg.to))return
    // Acting again after running out of time shows they never left.
    if(p.timedOut)p.sitOut=p.timedOut=false
    update(g)
  })
})
setInterval(()=>{
  for (const ws of wss.clients) {
    if(expired(ws.game))ws.close(4004,'Room expired')
    else if (!ws.alive) ws.terminate()
    else { ws.alive=false; ws.ping() }
  }
},25000).unref()
server.listen(process.env.PORT || 3000,process.env.HOST || '127.0.0.1',()=>{
  console.log('Wicklow Capital listening on port '+server.address().port)
  scheduleCleanup({
    store:config?.store,
    busy:code=>storage.busy(code) || (rooms.has(code) && !expired(rooms.get(code)))
  })
})
