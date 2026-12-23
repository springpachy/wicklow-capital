import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readdir,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import {cleanup,expired,roomLifetime,scheduleCleanup} from './retention.js'
import {persistence,supabaseStore} from './cloud.js'

const now=Date.UTC(2026,11,23)
const cutoff=now-30*86400000
const code=n=>n.toString(16).padStart(24,'0')
const room=(n,closed=cutoff)=>({code:code(n),ledger:{closed},revision:2})

async function fixtures(t){
  const path=await mkdtemp(join(tmpdir(),'wicklow-test-'))
  t.after(()=>rm(path,{recursive:true,force:true}))
  const folder=pathToFileURL(path+sep)
  const put=(data,name=data.code+'.json')=>writeFile(new URL(name,folder),JSON.stringify(data))
  return {folder,put}
}

test('expiry requires a valid close time at least 30 days ago',()=>{
  assert.equal(roomLifetime,30*86400000)
  assert.ok(expired(room(1),now))
  for(const closed of [null,0,-1,NaN,1.25,String(cutoff),true,cutoff+1,now+1])
    assert.equal(expired(room(1,closed),now),false)
  assert.equal(expired({},now),false)
})

test('disk cleanup respects open rooms, writes in progress and unrelated files',async t=>{
  const {folder,put}=await fixtures(t)
  await put(room(1))
  await put(room(2,cutoff+1))
  await put({...room(3,null),updated_at:1})
  await put(room(4))
  await put(room(5),code(6)+'.json')
  await put(room(7),'notes.json')
  await put(room(8),code(8)+'.tmp')
  await writeFile(new URL(code(9)+'.json',folder),'{')
  const options={folder,now,busy:key=>key===code(4)}
  const before=await readdir(folder)
  assert.deepEqual(await cleanup(options),{local:1,cloud:0,errors:1})
  assert.deepEqual(await readdir(folder),before.filter(f=>f!==code(1)+'.json'))
  assert.equal((await cleanup(options)).local,0)
})

test('cleanup pages through cloud rooms and protects pending results and live games',async t=>{
  const {folder,put}=await fixtures(t)
  await put(room(1,null))
  for(const n of [2,3,4])await put({...room(n),pendingResults:[{}]})
  const deleted=[]
  const store={
    async expiredRooms(before,after){
      assert.equal(before,cutoff)
      const page=[1,2,3,5,6,7,8].filter(n=>code(n)>after).slice(0,2)
      return page.map(n=>({code:code(n),revision:n===2?1:2,closed:n===6?cutoff+1:cutoff}))
    },
    async deleteRoom(row){
      deleted.push(row.code)
      return row.code!==code(7) // Changed after the scan.
    }
  }
  const result=await cleanup({folder,store,now,busy:key=>key===code(5)})
  assert.deepEqual(deleted,[code(3),code(7),code(8)])
  assert.deepEqual(result,{local:1,cloud:2,errors:0})
  assert.deepEqual((await readdir(folder)).sort(),[1,2,4].map(n=>code(n)+'.json'))
})

test('expired snapshots cannot be loaded or saved again before the next sweep',async()=>{
  const closed=room(10,Date.now()-roomLifetime)
  let writes=0
  const storage=persistence({room:async()=>closed,persist:async()=>{writes++}})
  assert.equal(await storage.load(closed.code),null)
  storage.save(closed)
  assert.equal(writes,0)
  closed.ledger.closed=Date.now()
  assert.equal((await storage.load(closed.code)).code,closed.code)
})

test('startup runs cleanup and a cloud failure still schedules a midnight UTC retry',async t=>{
  const {folder}=await fixtures(t)
  const fixed=Date.UTC(2026,11,23,23,55)
  t.mock.timers.enable({apis:['Date'],now:fixed})
  const timers=[]
  t.mock.method(globalThis,'setTimeout',(fn,delay)=>{
    timers.push(delay)
    return {unref(){}}
  })
  const warn=t.mock.method(console,'warn',()=>{})
  const store={expiredRooms:async()=>{throw new Error('offline')}}
  await scheduleCleanup({folder,store})
  assert.equal(warn.mock.callCount(),1)
  assert.deepEqual(timers,[5*60000])
})

test('Supabase deletes only the scanned room revision and close time',async t=>{
  const calls=[]
  t.mock.method(globalThis,'fetch',async(input,init)=>{
    calls.push({url:new URL(input),method:init.method})
    return Response.json([])
  })
  const store=supabaseStore('https://example.invalid','test')
  await store.expiredRooms(cutoff,code(1))
  assert.equal(await store.deleteRoom({code:code(2),revision:5,closed:cutoff}),false)
  const [scan,del]=calls
  assert.equal(scan.method,'GET')
  assert.deepEqual(scan.url.searchParams.getAll('snapshot->ledger->closed'),['gte.1','lte.'+cutoff])
  assert.equal(scan.url.searchParams.get('code'),'gt.'+code(1))
  assert.equal(del.method,'DELETE')
  assert.equal(del.url.pathname,'/rest/v1/wicklow_rooms')
  assert.equal(del.url.searchParams.get('code'),'eq.'+code(2))
  assert.equal(del.url.searchParams.get('revision'),'eq.5')
  assert.equal(del.url.searchParams.get('snapshot->ledger->closed'),'eq.'+cutoff)
})
