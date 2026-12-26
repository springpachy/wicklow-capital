import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {PGlite} from '@electric-sql/pglite'
import {Game,player,practice} from './game.js'
import {hydrate,snapshot} from './storage.js'
import {summarize} from './public/career.js'
import {findSeatAccount} from './accounts.js'

const alice=randomUUID(),bob=randomUUID(),carol=randomUUID()
function table(){
  const g=new Game()
  g.code='a'.repeat(24)
  g.players[0]=player('A')
  g.players[4]=player('B')
  for(const p of g.players)if(p)g.ledger.enroll(p)
  g.owners={0:alice,1:bob}
  return g
}

test('account ownership wins over a seat token and stays private',()=>{
  const g=table()
  g.ledger.accounts[0].token='old'
  assert.equal(findSeatAccount(g,'old'),null)
  assert.equal(findSeatAccount(g,'old',{id:carol}),null)
  assert.equal(findSeatAccount(g,'new',{id:alice}).id,0)
  assert.equal(findSeatAccount(g,'old',{id:bob}).id,1)
  g.deal()
  g.act(g.turn,'fold')
  const client=JSON.stringify([g.view(0),g.ledger.hands])
  for(const value of [alice,bob,g.sessionId,'"token"'])assert.ok(!client.includes(value))
})

test('practice, NPC hands, guests and late logins never get retroactive stats',()=>{
  const bots=practice('You')
  bots.owners={0:alice}
  while(bots.playing)bots.act(bots.turn,'call')
  assert.equal(bots.pendingResults,undefined)
  const g=table()
  g.players[4].bot=true
  g.deal()
  g.act(g.turn,'fold')
  assert.equal(g.pendingResults,undefined)
  const guests=table()
  delete guests.owners[1]
  guests.deal()
  guests.owners[1]=bob
  guests.act(guests.turn,'fold')
  assert.deepEqual(guests.pendingResults.map(r=>r.user_id),[alice])
})

test('only legal actions count, including a 3-bet and a postflop call across a restart',()=>{
  let g=table()
  g.deal()
  assert.equal(g.act(0,'raise',1),false)
  assert.equal(g.act(0,'raise',60),true)
  assert.equal(g.act(4,'raise',180),true)
  g=hydrate(JSON.parse(JSON.stringify(snapshot(g))))
  g.act(0,'call')
  g.act(4,'raise',80)
  g.act(0,'call')
  while(g.playing)assert.ok(g.act(g.turn,'call'))
  const rows=g.pendingResults.sort((a,b)=>a.seat_id-b.seat_id)
  assert.deepEqual(rows.map(r=>[r.vpip,r.pfr,r.three_chance,r.three_bet,r.aggressive,r.calls,r.showdown]),
    [[1,1,0,0,0,1,1],[1,1,1,1,1,0,1]])
  assert.equal(rows[0].net+rows[1].net,0)
  assert.deepEqual(rows.map(r=>r.net),g.ledger.accounts.map(r=>r.holdem))
})

test('PLO requires both boards outright to scoop and skips preflop stats',()=>{
  const g=table()
  g.zyn=0
  g.deal()
  g.players[0].cards=['Ah','Ad','As','Ac']
  g.players[4].cards=['Kh','Kd','Ks','Kc']
  g.board=['5h','9d','3s']
  g.second=['8d','4s','2c']
  g.deck=['Jc','Ts','6d','Qh']
  while(g.playing)g.act(g.turn,'call')
  assert.deepEqual(g.pendingResults.map(r=>[r.mode,r.net,r.scoop,r.showdown_win,r.vpip]),
    [['plo',50,1,1,0],['plo',-50,0,0,0]])
})

test('SQL migration enforces privacy, atomic snapshots, deduplication and friend scope',async t=>{
  const db=new PGlite()
  t.after(()=>db.close())
  await db.exec(`
    create schema auth;
    create table auth.users(id uuid primary key);
    create role service_role bypassrls;
    create role authenticated;
    create role anon;
    insert into auth.users values ('${alice}'),('${bob}'),('${carol}');
  `)
  await db.exec(await readFile(new URL('./supabase/migrations/202612230001_career.sql',import.meta.url),'utf8'))
  await db.exec(await readFile(new URL('./supabase/migrations/202612250001_blinds.sql',import.meta.url),'utf8'))
  for(const role of ['anon','authenticated']){
    await db.exec('set role '+role)
    await assert.rejects(db.exec('select * from public.wicklow_rooms'),/permission denied/)
    await assert.rejects(db.exec('select * from public.wicklow_profiles'),/permission denied/)
    await assert.rejects(db.exec('select * from public.wicklow_results'),/permission denied/)
    await assert.rejects(db.exec('select public.wicklow_career(null)'),/permission denied/)
    await assert.rejects(db.exec('select public.wicklow_save(null,null,null,null)'),/permission denied/)
    await db.exec('reset role')
  }
  await db.exec('set role service_role')
  const g=table()
  g.deal()
  g.act(0,'fold')
  const commit=(v,rows)=>db.query('select public.wicklow_save($1,$2,$3,$4)',
    [g.code,v,JSON.stringify({revision:v}),JSON.stringify(rows)])
  await commit(1,g.pendingResults)
  await commit(2,g.pendingResults)
  await commit(1,[])
  await assert.rejects(commit(3,[{...g.pendingResults[0],user_id:randomUUID(),hand_no:9}]))
  assert.equal((await db.query('select revision from wicklow_rooms')).rows[0].revision,2)
  await commit(4,[{...g.pendingResults[0],user_id:carol,session_id:randomUUID()}])
  assert.equal((await db.query('delete from wicklow_rooms where code=$1 returning code',[g.code])).rows.length,1)
  const {sessions,board}=(await db.query('select wicklow_career($1) as data',[alice])).rows[0].data
  assert.equal(sessions.length,1)
  assert.equal(sessions[0].net,-10)
  assert.equal(sessions[0].vpip,0)
  assert.equal(summarize(sessions).bb,'-50.0')
  assert.equal(board.length,2)
  assert.equal(board[0].versus,-10)
  assert.equal(board[0].losses,1)
  assert.equal(board[1].me,true)
  assert.ok(!JSON.stringify(board).includes(bob))
  const row=g.pendingResults.find(r=>r.user_id===alice)
  assert.equal(row.big_blind,20)
  await commit(5,[{...row,hand_no:2,net:50,big_blind:50},{...row,hand_no:3,net:20,big_blind:undefined}])
  const mixed=(await db.query('select wicklow_career($1) as data',[alice])).rows[0].data
  assert.equal(summarize(mixed.sessions).bb,'50.0')
})
