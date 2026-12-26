const $=id=>document.getElementById(id)
function el(tag,text,cls){
  const node=document.createElement(tag)
  if(text!==undefined)node.textContent=text
  if(cls)node.className=cls
  return node
}
const amount=n=>(n<0?'−':n>0?'+':'')+'$'+(Math.abs(n)/100).toFixed(2)
const color=n=>n<0?'down':n>0?'up':''
const percent=(wins,total)=>total?(100*wins/total).toFixed(1)+'%':'—'
const date=value=>new Date(value).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})

export function summarize(sessions){
  const t={high:0,low:0}
  for(const key of ['net','hands','holdem','plo','holdem_hands','vpip','pfr','raises','chances','aggressive','calls','showdowns','wins','scoops']){
    t[key]=sessions.reduce((sum,s)=>sum+s[key],0)
  }
  // Older databases only return dollar totals. Don't assume a fixed blind.
  if(sessions.every(s=>Number.isFinite(s.holdem_bb))){
    const bb=sessions.reduce((sum,s)=>sum+s.holdem_bb,0)
    t.bb=t.holdem_hands?(100*bb/t.holdem_hands).toFixed(1):'—'
  }
  t.profitable=percent(sessions.filter(s=>s.net>0).length,sessions.length)
  for(const s of sessions){
    t.high=Math.max(t.high,s.net)
    t.low=Math.min(t.low,s.net)
  }
  return t
}

function chart(sessions){
  const points=[0]
  for(const s of sessions)points.push(points.at(-1)+s.net)
  const high=Math.max(...points),low=Math.min(...points)
  const y=v=>high===low?56:101-90*(v-low)/(high-low)
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 560 112')
  svg.setAttribute('preserveAspectRatio','none')
  svg.setAttribute('aria-label','Cumulative net by session from '+date(sessions[0].started)+' to '+amount(points.at(-1)))
  function path(d,cls){
    const p=document.createElementNS(svg.namespaceURI,'path')
    p.setAttribute('d',d)
    p.setAttribute('class',cls)
    svg.append(p)
    return p
  }
  const line=points.map((v,i)=>560*i/sessions.length+','+y(v)).join(' L')
  path('M0,'+y(0)+' H560','zero')
  path('M'+line+' V112 H0 Z','area')
  path('M'+line,'trend')
  const marker=path('','cursor')
  const detail=el('small')
  const wrap=el('div',undefined,'careerChart')
  wrap.append(svg,detail)
  let index=sessions.length
  function select(i){
    index=Math.max(1,Math.min(sessions.length,i))
    const x=560*index/sessions.length
    marker.setAttribute('d','M'+x+' 0 V112')
    const s=sessions[index-1]
    detail.textContent=date(s.started)+' · Session '+amount(s.net)+' · Total '+amount(points[index])
    svg.setAttribute('aria-valuenow',index)
    svg.setAttribute('aria-valuetext',detail.textContent)
  }
  svg.setAttribute('role','slider')
  svg.setAttribute('tabindex','0')
  svg.setAttribute('aria-valuemin','1')
  svg.setAttribute('aria-valuemax',sessions.length)
  svg.onpointerdown=svg.onpointermove=e=>{
    const rect=svg.getBoundingClientRect()
    select(Math.round(sessions.length*(e.clientX-rect.left)/rect.width))
  }
  svg.onkeydown=e=>{
    if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return
    e.preventDefault()
    select(e.key==='Home'?1:e.key==='End'?sessions.length:index+(e.key==='ArrowRight'?1:-1))
  }
  select(index)
  return wrap
}

function metrics(items){
  const grid=el('div',undefined,'careerGrid')
  for(const [label,value,description,cls] of items){
    const cell=el('div')
    cell.append(el('small',label),el('strong',value,cls))
    if(description)cell.append(el('small',description))
    grid.append(cell)
  }
  return grid
}

function table(columns,rows){
  const wrap=el('div',undefined,'careerTable'),table=el('table')
  const header=table.createTHead().insertRow()
  for(const column of columns)header.append(el('th',column))
  const body=table.createTBody()
  for(const values of rows){
    const row=body.insertRow()
    for(const value of values){
      const cell=row.insertCell()
      if(typeof value==='number'){
        cell.textContent=amount(value)
        cell.className=color(value)
      }else cell.textContent=value
    }
  }
  wrap.append(table)
  return wrap
}

function dashboard(container,{sessions,board}){
  const t=summarize(sessions)
  const hero=el('div',undefined,'careerHero')
  const headline=el('div')
  headline.append(el('small','Lifetime net'),el('strong',amount(t.net),color(t.net)))
  const counts=el('div',undefined,'counts')
  const count=(n,label)=>n.toLocaleString()+' '+label+(n===1?'':'s')
  counts.append(el('b',count(t.hands,'hand')),el('small',count(sessions.length,'session')))
  hero.append(headline,counts)
  if(sessions.length)hero.append(chart(sessions))
  container.append(hero)
  if(!sessions.length){
    container.append(el('p','Your first result will appear after a private hand with other people. Practice and hands with bots are excluded.'))
    return
  }
  const tabs=el('div',undefined,'careerTabs'),page=el('div')
  container.append(tabs,page)
  const pages={
    Overview(){
      const pnl=(label,value)=>[label,amount(value),null,color(value)]
      page.append(metrics([
        pnl('Hold’em',t.holdem),pnl('Double-board PLO',t.plo),
        t.bb!==undefined?['Hold’em BB / 100',t.bb]:['Hold’em $ / 100',t.holdem_hands?amount(Math.round(t.holdem*100/t.holdem_hands)):'—'],
        pnl('Biggest win',t.high),pnl('Biggest loss',t.low),['Profitable sessions',t.profitable]
      ]))
    },
    Play(){
      page.append(metrics([
        ['VPIP',percent(t.vpip,t.holdem_hands),'Voluntary preflop calls or raises'],
        ['PFR',percent(t.pfr,t.holdem_hands),'Raised before the flop'],
        ['3-bet',percent(t.raises,t.chances),'Re-raised when eligible'],
        ['Aggression',t.calls?(t.aggressive/t.calls).toFixed(2):t.aggressive?'∞':'—','Postflop bets and raises per call'],
        ['Showdown',percent(t.wins,t.showdowns),'Won a share at showdown'],
        ['PLO scoop',percent(t.scoops,t.hands-t.holdem_hands),'Won both boards outright']
      ]),el('p','Preflop stats use Hold’em only. A dash means there are no qualifying hands yet.'))
    },
    Sessions(){
      page.append(table(['Started','Hands','Hold’em','PLO','Net'],sessions.slice().reverse().map(s=>
        [date(s.started),String(s.hands),s.holdem,s.plo,s.net])))
    },
    Friends(){
      page.append(el('h2','Lifetime leaderboard'),table(['Rank','Player','Hands','Net'],board.map((p,i)=>
        [String(i+1),p.name+(p.me?' · You':''),String(p.hands),p.net])))
      const rivals=board.filter(p=>!p.me && p.duels)
      page.append(el('h2','Heads-up record'))
      if(rivals.length)page.append(table(['Opponent','Hands','W / L / Tie','Your net'],rivals.map(p=>
        [p.name,String(p.duels),[p.victories,p.losses,p.duels-p.victories-p.losses].join(' / '),p.versus])))
      else page.append(el('p','Play a hand with exactly one signed-in opponent to start a heads-up record.'))
      page.append(el('p','Only signed-in players you’ve shared a hand with appear here. Wins and losses use your net change per heads-up hand.'))
    }
  }
  for(const [name,render] of Object.entries(pages)){
    const b=el('button',name)
    b.onclick=()=>{
      for(const tab of tabs.children)tab.setAttribute('aria-pressed',tab===b)
      page.replaceChildren()
      render()
    }
    tabs.append(b)
  }
  tabs.firstChild.click()
}

export function careerPanel({halt,freeMouse,takeMouse}){
  const panel=$('career'),body=$('careerBody'),info=$('careerInfo')
  let account={},failed=false
  function signIn(){
    const room=location.hash.slice(1)
    location.assign('/auth/google'+(/^[a-f0-9]{24}$/.test(room)?'?room='+room:''))
  }
  async function init(){
    failed=new URLSearchParams(location.search).get('login')==='failed'
    if(failed)history.replaceState(null,'',location.pathname+location.hash)
    try{
      const response=await fetch('/api/account')
      if(!response.ok)throw new Error()
      account=await response.json()
    }catch{account={unavailable:true}}
    $('openCareer').classList.toggle('connected',!!account.profile)
    if(failed)info.textContent='Google sign-in failed. Please retry.'
    if(failed && !location.hash)open()
    return account.profile
  }
  function prompt(visible){
    const b=$('tableAccount')
    b.hidden=!visible || !account.enabled
    b.textContent=account.profile?'Signed in · View career':failed?'Sign-in failed · Retry Google':'Sign in with Google to track stats'
    b.onclick=account.profile?open:signIn
  }
  async function open(){
    halt()
    freeMouse()
    panel.showModal()
    body.replaceChildren()
    $('careerTitle').textContent=account.profile?.nickname||'Player career'
    $('signOut').hidden=!account.profile
    info.textContent=''
    if(!account.profile){
      body.append(el('h2','Your game over time'),el('p','Keep your avatar, follow your net by session and compare results with friends. Only private hands without bots count.'))
      if(account.enabled){
        const b=el('button','Sign in with Google','gold')
        b.onclick=signIn
        body.append(b)
        info.textContent=failed?'Sign-in failed. Check the provider and redirect settings, then retry.':'Players you face can see your poker name, lifetime net and hand count. You can also play as a guest.'
      }else info.textContent=account.unavailable?'Account service unavailable. Reload to retry.':'This server is in guest mode. Connect Supabase to enable sign-in.'
      return
    }
    info.textContent='Loading results…'
    try{
      const res=await fetch('/api/career')
      if(!res.ok)throw new Error(res.status===401?'Reload to sign in again.':'Could not load results. Reopen to retry.')
      const data=await res.json()
      body.replaceChildren()
      $('careerTitle').textContent=data.board.find(row=>row.me)?.name||account.profile.nickname||'Player career'
      dashboard(body,data)
      info.textContent=data.synced?'Play money · Completed private hands without bots, including open sessions.':'Cloud save pending. Reopen in a moment for the latest results.'
    }catch(error){info.textContent=error.message}
  }
  $('signOut').onclick=async()=>{
    try{
      const res=await fetch('/auth/logout',{method:'POST'})
      if(!res.ok)throw new Error()
      location.replace('/')
    }catch{info.textContent='Sign-out failed. Please retry.'}
  }
  $('openCareer').onclick=open
  $('careerClose').onclick=()=>panel.close()
  panel.onclose=()=>takeMouse()
  panel.onclick=e=>{if(e.target===panel)panel.close()}
  return {init,prompt}
}
