import {randomBytes} from 'node:crypto'
import {createClient} from '@supabase/supabase-js'
import {supabaseStore} from './cloud.js'

const random=()=>randomBytes(32).toString('hex')
const minute=60000
const lifetime=12*60*minute

export function configure(env=process.env){
  const url=env.SUPABASE_URL?.trim()
  const pub=env.SUPABASE_PUBLISHABLE_KEY?.trim()
  const secret=env.SUPABASE_SECRET_KEY?.trim()
  if(!url && !pub && !secret)return null
  // Use the deployment's trusted URL, never the Host header from a request.
  const origin=(env.APP_ORIGIN?.trim() || env.RENDER_EXTERNAL_URL?.trim())?.replace(/\/$/,'')
  const missing=[]
  if(!url)missing.push('SUPABASE_URL')
  if(!pub)missing.push('SUPABASE_PUBLISHABLE_KEY')
  if(!secret)missing.push('SUPABASE_SECRET_KEY')
  if(!origin)missing.push('APP_ORIGIN')
  if(missing.length)throw new Error('Missing account settings: '+missing.join(', '))
  if(!URL.canParse(url) || new URL(url).protocol!=='https:'){
    throw new Error('SUPABASE_URL must be an HTTPS project URL.')
  }
  if(!URL.canParse(origin) || new URL(origin).origin!==origin ||
    !/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)){
    throw new Error('Set APP_ORIGIN to the game origin without a path, for example https://wicklow-capital.onrender.com')
  }
  return {
    origin,store:supabaseStore(url,secret),
    // Each pending attempt has its own private PKCE verifier. Never sign in
    // the service-role database client or send either key to the browser.
    login:()=>createClient(url,pub,{auth:{
      flowType:'pkce',persistSession:false,detectSessionInUrl:false,autoRefreshToken:false
    }}).auth
  }
}

export function accounts(config,onLogout,ready){
  const attempts=new Map(),sessions=new Map()
  const origin=config?.origin
  const secure=origin?.startsWith('https:')
  const prefix=secure?'__Host-wicklow-':'wicklow-'
  function cookie(key,value,age){
    return prefix+key+'='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+(secure?'; Secure':'')
  }
  function read(req,key){
    const start=prefix+key+'='
    return req.headers.cookie?.split(/;\s*/).find(pair=>pair.startsWith(start))?.slice(start.length)
  }
  function revoke(id){
    const session=sessions.get(id)
    if(!session)return
    sessions.delete(id)
    onLogout(session)
  }
  function current(req){
    const id=read(req,'session')
    const session=sessions.get(id)
    if(session?.expires<=Date.now()){revoke(id);return}
    return session
  }
  setInterval(()=>{
    const now=Date.now()
    for(const [k,v] of attempts)if(v.expires<=now)attempts.delete(k)
    for(const [k,v] of sessions)if(v.expires<=now)revoke(k)
  },minute).unref()

  async function route(req,res){
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Referrer-Policy','no-referrer')
    function json(status,body){
      res.writeHead(status,{'Content-Type':'application/json'})
      res.end(JSON.stringify(body))
    }
    function redirect(location){
      res.writeHead(303,{Location:location})
      res.end()
    }
    const url=new URL(req.url,'http://local')
    const path=url.pathname
    if(!config){
      if(path==='/api/account')return json(200,{enabled:false})
      return json(404,{error:'Accounts are not configured.'})
    }
    if(req.headers.host!==new URL(origin).host)return json(403,{error:'Open the configured game address.'})
    const user=current(req)
    try{
      if(path==='/auth/logout' && req.method==='POST'){
        if(req.headers.origin!==origin)return json(403,{})
        revoke(read(req,'session'))
        res.setHeader('Set-Cookie',cookie('session','',0))
        return json(200,{})
      }
      if(req.method!=='GET')return json(405,{})
      if(path==='/auth/google'){
        if(attempts.size>=500)return json(429,{error:'Try again shortly.'})
        const room=url.searchParams.get('room')
        const hash=/^[a-f0-9]{24}$/.test(room)?'#'+room:''
        const auth=config.login()
        const {data,error}=await auth.signInWithOAuth({provider:'google',options:{
          redirectTo:origin+'/auth/callback',skipBrowserRedirect:true
        }})
        if(error || !data.url)throw new Error('Login unavailable')
        const key=random()
        attempts.set(key,{auth,hash,expires:Date.now()+10*minute})
        res.setHeader('Set-Cookie',cookie('login',key,600))
        return redirect(data.url)
      }
      if(path==='/auth/callback'){
        const key=read(req,'login'),attempt=attempts.get(key)
        attempts.delete(key)
        const code=url.searchParams.get('code')
        res.setHeader('Set-Cookie',cookie('login','',0))
        if(!attempt || !code || attempt.expires<=Date.now())return redirect('/?login=failed'+(attempt?.hash||''))
        try{
          const {data,error}=await attempt.auth.exchangeCodeForSession(code)
          if(error || !data.session)throw new Error('Invalid code')
          const verified=await attempt.auth.getUser(data.session.access_token)
          const id=verified.data.user?.id
          if(verified.error || !id)throw new Error('User verification failed')
          const profile=await config.store.profile(id)
          revoke(read(req,'session'))
          const sid=random()
          sessions.set(sid,{id,profile:profile||{},expires:Date.now()+lifetime})
          res.setHeader('Set-Cookie',[cookie('login','',0),cookie('session',sid,lifetime/1000)])
          return redirect('/'+attempt.hash)
        }catch{return redirect('/?login=failed'+attempt.hash)}
      }
      if(path==='/api/account')return json(200,{enabled:true,profile:user?.profile||null})
      if(path==='/api/career'){
        if(!user)return json(401,{})
        const synced=await ready()
        return json(200,{...await config.store.career(user.id),synced})
      }
      return json(404,{})
    }catch{return json(503,{error:'Account service unavailable.'})}
  }

  function update(user,values){
    if(!user)return
    for(const u of sessions.values())if(u.id===user.id)Object.assign(u.profile,values)
    // Serialize edits from this login to avoid rolling back a newer look.
    user.saving=(user.saving||Promise.resolve()).then(()=>config.store.edit(user.id,values))
      .catch(()=>{console.warn('Profile save failed')})
  }
  return {route,current,update}
}

// An authenticated seat can only be resumed by its account, including
// after reconnecting on another device. Guest tokens retain their old role.
export function findSeatAccount(game,token,user){
  const rows=game.ledger.accounts
  const owner=row=>game.owners?.[row.id]
  const own=user && rows.find(row=>owner(row)===user.id)
  if(own)return own
  const guest=rows.find(row=>row.token===token)
  if(guest && owner(guest))return null
  return guest
}
