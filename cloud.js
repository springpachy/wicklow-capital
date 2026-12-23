import {expired} from './retention.js'
import {createClient} from '@supabase/supabase-js'
import {hydrate,restore,save,snapshot} from './storage.js'

async function checked(query){
  const {data,error}=await query
  if(error)throw new Error('Supabase request failed',{cause:error})
  return data
}

export function supabaseStore(url,key){
  const db=createClient(url,key,{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.timeout(10000)})}
  })
  return {
    profile:id=>checked(db.from('wicklow_profiles').select('nickname,look').eq('user_id',id).maybeSingle()),
    edit:(id,values)=>checked(db.from('wicklow_profiles').upsert({user_id:id,...values})),
    career:id=>checked(db.rpc('wicklow_career',{viewer:id})),
    room:async code=>(await checked(db.from('wicklow_rooms').select('snapshot').eq('code',code).maybeSingle()))?.snapshot,
    expiredRooms:(cutoff,after)=>checked(db.from('wicklow_rooms')
      .select('code,revision,closed:snapshot->ledger->closed')
      .gte('snapshot->ledger->closed',1).lte('snapshot->ledger->closed',cutoff)
      .gt('code',after).order('code').limit(100)),
    // A room changed since the scan must survive until the next check.
    deleteRoom:async ({code,revision,closed})=>(await checked(db.from('wicklow_rooms')
      .delete().eq('code',code).eq('revision',revision)
      .eq('snapshot->ledger->closed',closed).select('code'))).length>0,
    persist:payload=>checked(db.rpc('wicklow_save',payload))
  }
}

// One in-flight write per room. If more actions arrive, the next snapshot
// includes all unacknowledged results. Failed requests never block a turn.
export function persistence(store,notify=()=>{}){
  const jobs=new Map()
  function queue(game){
    const job=jobs.get(game.code)
    if(job){job.dirty=true;return}
    const next={dirty:true}
    jobs.set(game.code,next)
    async function flush(){
      try{
        while(next.dirty){
          next.dirty=false
          const {pendingResults=[],...room_state}=snapshot(game)
          const results=pendingResults.slice()
          await store.persist({room_code:game.code,version_no:game.revision,room_state,results})
          game.pendingResults?.splice(0,results.length)
        }
        jobs.delete(game.code)
        if(next.failed)notify(game,'Cloud save restored.')
      }catch{
        if(!next.failed)notify(game,'Cloud save delayed. Retrying automatically.')
        next.failed=next.dirty=true
        setTimeout(()=>{next.running=flush()},10000).unref()
      }
    }
    next.running=flush()
  }
  return {
    busy:code=>jobs.has(code),
    async ready(){
      await Promise.all([...jobs.values()].map(j=>j.running))
      return jobs.size===0
    },
    save(game){
      if(expired(game))return true
      if(store)game.revision=(game.revision||0)+1
      const local=save(game)
      if(store)queue(game)
      return local
    },
    async load(code){
      if(typeof code!=='string' || !/^[a-f0-9]{24}$/.test(code))return null
      const local=restore(code)
      // Never overwrite a newer remote room with a stale local copy.
      const remote=await store?.room(code)
      const game=remote && (!local || remote.revision>=(local.revision||0))?hydrate(remote):local
      return expired(game)?null:game
    }
  }
}
