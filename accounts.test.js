import test from 'node:test'
import assert from 'node:assert/strict'
import {accounts,configure} from './accounts.js'

const render={
  RENDER_EXTERNAL_URL:'https://table.onrender.com',
  SUPABASE_URL:'https://project.example.org',
  SUPABASE_PUBLISHABLE_KEY:'test-public',
  SUPABASE_SECRET_KEY:'test-secret'
}

test('Render supplies the default origin and an explicit domain takes precedence',()=>{
  assert.equal(configure({RENDER_EXTERNAL_URL:render.RENDER_EXTERNAL_URL}),null)
  assert.equal(configure(render).origin,render.RENDER_EXTERNAL_URL)
  assert.equal(configure({...render,APP_ORIGIN:' https://table.example.org/ '}).origin,'https://table.example.org')
  assert.equal(configure({...render,APP_ORIGIN:'http://127.0.0.1:3000/'}).origin,'http://127.0.0.1:3000')
  for(const origin of ['https://table.example.org/auth/callback','http://table.example.org','invalid']){
    assert.throws(()=>configure({...render,APP_ORIGIN:origin}),/APP_ORIGIN/)
  }
})

test('startup reports missing account settings without printing credentials',()=>{
  assert.throws(()=>configure({...render,SUPABASE_SECRET_KEY:'  ',SUPABASE_PUBLISHABLE_KEY:''}),
    {message:'Missing account settings: SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY'})
  assert.throws(()=>configure({...render,RENDER_EXTERNAL_URL:undefined}),/Missing account settings: APP_ORIGIN/)
  assert.throws(()=>configure({...render,SUPABASE_URL:render.SUPABASE_SECRET_KEY}),
    {message:'SUPABASE_URL must be an HTTPS project URL.'})
})

function setup(){
  const calls=[]
  const handler=accounts({
    origin:'https://table.test',
    login:()=>({
      signInWithOAuth:async ({provider,options})=>{
        assert.equal(provider,'google')
        assert.equal(options.redirectTo,'https://table.test/auth/callback')
        return {data:{url:'https://example.org/authorize'}}
      },
      exchangeCodeForSession:async code=>code==='ok'?{data:{session:{access_token:'token'}}}:{error:true},
      getUser:async token=>token==='token'?{data:{user:{id:'verified'}}}:{error:true}
    }),
    store:{
      profile:async id=>({nickname:'Morgan'}),
      career:async id=>{calls.push(id);return {board:[],sessions:[]}}
    }
  },session=>calls.push('logout '+session.id),async()=>true)
  async function request(url,cookie='',method='GET',origin='https://table.test'){
    const response={
      setHeader(name,value){this[name]=value},
      writeHead(status,headers){this.status=status;Object.assign(this,headers)},
      end(body){this.body=body}
    }
    await handler.route({url,method,headers:{host:'table.test',cookie,origin}},response)
    return response
  }
  return {request,calls}
}

test('login requires the originating browser, consumes the code once and preserves a private invite',async()=>{
  const {request,calls}=setup()
  const room='a'.repeat(24)
  const start=await request('/auth/google?room='+room)
  assert.equal(start.status,303)
  assert.match(start['Set-Cookie'],/HttpOnly; SameSite=Lax.*; Secure/)
  const verifier=start['Set-Cookie'].split(';')[0]
  const callback='/auth/callback?code=ok'
  assert.match((await request(callback)).Location,/failed/)
  const signed=await request(callback,verifier)
  assert.equal(signed.Location,'/#'+room)
  assert.match((await request(callback,verifier)).Location,/failed/)
  const sid=signed['Set-Cookie'][1].split(';')[0]
  assert.equal((await request('/api/career')).status,401)
  assert.equal((await request('/api/career?viewer=another',sid)).status,200)
  assert.deepEqual(calls,['verified'])
  assert.deepEqual(JSON.parse((await request('/api/account',sid)).body),{enabled:true,profile:{nickname:'Morgan'}})
  assert.equal((await request('/auth/logout',sid,'POST','https://other.test')).status,403)
  assert.equal((await request('/auth/logout',sid,'POST')).status,200)
  assert.equal((await request('/api/career',sid)).status,401)
  assert.deepEqual(calls,['verified','logout verified'])
})

test('an invalid authorization code never issues a session or redirects off site',async()=>{
  const {request}=setup()
  const start=await request('/auth/google?room=//attacker.test')
  const verifier=start['Set-Cookie'].split(';')[0]
  const res=await request('/auth/callback?code=invalid',verifier)
  assert.equal(res.Location,'/?login=failed')
  assert.doesNotMatch(res['Set-Cookie'],/session/)
  assert.equal(configure({}),null)
  assert.throws(()=>configure({SUPABASE_URL:'https://example.org'}))
})
