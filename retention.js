import {readdir,readFile,unlink} from 'node:fs/promises'

export const sessions=new URL('./.sessions/',import.meta.url)
export const roomLifetime=30*24*60*60*1000

function pastDeadline(closed,now){
  return Number.isSafeInteger(closed) && closed>0 && closed<=now-roomLifetime
}

export function expired(game,now=Date.now()){
  return pastDeadline(game?.ledger?.closed,now)
}

export async function cleanup({store,folder=sessions,busy=()=>false,now=Date.now()}={}){
  const keep=new Set()
  const pending=new Map()
  const counts={local:0,cloud:0,errors:0}
  async function remove(code){
    try{
      await unlink(new URL(code+'.json',folder))
      counts.local++
    }catch(error){
      if(error.code!=='ENOENT'){keep.add(code);counts.errors++}
    }
  }

  let files=[]
  try{files=await readdir(folder,{withFileTypes:true})}
  catch(error){if(error.code!=='ENOENT')throw error}
  for(const file of files){
    const code=/^([a-f0-9]{24})\.json$/.exec(file.name)?.[1]
    if(!code)continue
    if(!file.isFile() || busy(code)){keep.add(code);continue}
    try{
      const data=JSON.parse(await readFile(new URL(file.name,folder),'utf8'))
      if(data.code!==code || !expired(data,now) || busy(code))keep.add(code)
      // Disk saves precede the cloud transaction. Confirm any results in
      // the local outbox made it into a committed revision before removal.
      else if(data.pendingResults?.length)pending.set(code,data.revision)
      else await remove(code)
    }catch{
      keep.add(code)
      counts.errors++
    }
  }

  if(store){
    let after=''
    while(true){
      const rows=await store.expiredRooms(now-roomLifetime,after)
      if(!rows.length)break
      for(const {code,revision,closed} of rows){
        if(typeof code!=='string' || !/^[a-f0-9]{24}$/.test(code) || !Number.isSafeInteger(revision) ||
           !pastDeadline(closed,now) || keep.has(code) || busy(code))continue
        if(pending.has(code)){
          const local=pending.get(code)
          if(!Number.isSafeInteger(local) || revision<local)continue
          await remove(code)
          if(keep.has(code) || busy(code))continue
        }
        try{
          if(await store.deleteRoom({code,revision,closed}))counts.cloud++
        }catch{counts.errors++}
      }
      after=rows.at(-1).code
    }
  }
  return counts
}

export async function scheduleCleanup(options){
  try{
    const counts=await cleanup(options)
    if(counts.errors)console.warn('Room cleanup had errors',counts)
    else if(counts.local || counts.cloud)console.log('Expired room snapshots removed',counts)
  }catch{
    console.warn('Room cleanup failed. Will retry at midnight UTC.')
  }finally{
    const midnight=new Date().setUTCHours(24,0,0,0)
    setTimeout(()=>scheduleCleanup(options),midnight-Date.now()).unref()
  }
}
