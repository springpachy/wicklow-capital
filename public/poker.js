import {cast,portrait} from './avatars.js'
import {tones,colors,hairColors,options,reactions,validLook,fullLook} from './social.js'

const $=id=>document.getElementById(id)
function loadLook(){
  try{
    const saved=JSON.parse(localStorage.getItem('wicklow-look'))
    if(validLook(saved))return fullLook(saved)
  }catch{}
  return undefined
}
export let look=loadLook()
let signedIn=false
export function setProfile(profile){
  signedIn=true
  if(validLook(profile.look))look=fullLook(profile.look)
}

export function pokerUI({send,draw,freeMouse,takeMouse,getState,focus}){
  const people=cast(draw)
  const editor=$('wardrobe'),emoji=$('reactions'),stats=$('estimate')
  let preview,draft
  function open(panel){
    freeMouse()
    panel.showModal()
  }
  for(const panel of [editor,emoji,stats]){
    panel.querySelector('.dismiss').onclick=()=>panel.close()
    panel.onclick=e=>{if(e.target===panel)panel.close()}
    // However it was closed, the mouse goes back to what it was doing.
    panel.addEventListener('close',()=>takeMouse())
  }
  let current=look
  function updateLook(){
    if(!current)return
    $('profile').style.setProperty('--cloth',colors[current[1]])
    $('profile').style.setProperty('--tone',tones[current[0]])
    $('profile').style.setProperty('--hair',hairColors[current[2]])
  }
  updateLook()
  const shades=['Teal','Coral','Cobalt','Honey','Plum','Navy','Rose','Oat','Black','White','Crimson','Forest','Sky','Orange']
  // Each row edits one part of the look, by its place in the options. Rows with
  // color names show swatches.
  const tabs=[
    ['Face',[
      ['Skin',0,['Ivory','Peach','Amber','Chestnut','Umber','Espresso','Golden','Ebony']],
      ['Mouth',8],['Facial hair',7]
    ]],
    ['Hair',[
      ['Hair',3],
      ['Hair color',2,['Black','Brown','Auburn','Blond','Silver','Violet','Platinum','Pink','Blue','Green']]
    ]],
    ['Clothes',[
      ['Outfit',5],['Main color',1,shades],['Trim',9,['Auto',...shades]],
      ['Pants',10,['Denim','Black','Khaki','Gray','Burgundy','Cream','Olive']],
      ['Shoes',11,['Cream','Black','Red','Brown','Blue','Gold']]
    ]],
    ['Extras',[['Hat',6],['Glasses',4],['Extra',12]]]
  ]
  const buttons=[]
  let tab=0
  function paint(){
    preview??=portrait($('mirror'))
    preview(draft,tabs[tab][0]==='Clothes')
    buttons.forEach((row,i)=>row.forEach((b,j)=>b.setAttribute('aria-pressed',j===draft[i])))
  }
  function show(i){
    tab=i
    Array.from($('lookTabs').children).forEach((b,j)=>b.setAttribute('aria-pressed',j===i))
    Array.from($('choices').children).forEach((page,j)=>page.classList.toggle('off',j!==i))
  }
  tabs.forEach(([title,rows],i)=>{
    const b=document.createElement('button')
    b.textContent=title
    b.onclick=()=>{show(i);paint()}
    $('lookTabs').append(b)
    const page=document.createElement('div')
    page.role='group'
    page.ariaLabel=title
    for(const row of rows)page.append(choice(...row))
    $('choices').append(page)
  })
  show(0)
  $('randomLook').onclick=()=>{
    draft=options.map(list=>Math.floor(Math.random()*list.length))
    paint()
  }
  function choice(name,i,names){
    const values=options[i]
    const row=document.createElement('div')
    const title=document.createElement('span')
    title.textContent=name
    row.append(title)
    const choices=document.createElement('div')
    buttons[i]=[]
    values.forEach((value,j)=>{
      const b=document.createElement('button')
      if(value===null){
        b.textContent=names[j]
        b.ariaLabel=name+' · '+names[j]
      }else if(names){
        b.className='swatch'
        b.style.setProperty('--color',value)
        b.title=names[j]
        b.ariaLabel=name+' · '+names[j]
      }else b.textContent=value
      b.onclick=()=>{draft[i]=j;paint()}
      buttons[i].push(b)
      choices.append(b)
    })
    row.append(choices)
    return row
  }
  $('profile').onclick=()=>{
    draft=current.slice()
    open(editor)
    paint()
  }
  $('saveLook').onclick=()=>{
    current=look=draft.slice()
    if(!signedIn)localStorage.setItem('wicklow-look',JSON.stringify(look))
    updateLook()
    send('look',{look})
    editor.close()
  }
  let cooling=false
  $('react').onclick=()=>open(emoji)
  reactions.forEach((reaction,id)=>{
    if(!reaction)return
    const [icon,name]=reaction
    const b=document.createElement('button')
    const glyph=document.createElement('span')
    glyph.textContent=icon
    b.append(glyph,name)
    b.onclick=()=>{
      send('emote',{id})
      emoji.close()
      cooling=true
      $('react').disabled=true
      setTimeout(()=>{
        cooling=false
        $('react').disabled=!!getState()?.ledger.closed
      },1250)
    }
    $('reactionList').append(b)
  })
  $('focusTable').onclick=focus
  $('odds').onclick=()=>open(stats)
  let stop
  function message(msg){
    const state=getState()
    const player=state?.players[msg.seat]
    if(!player)return
    if(msg.type==='look'){
      player.look=msg.look
      people.sync(state)
      draw()
      return
    }
    if(msg.type==='pose')player.pose=msg.pose
    if(msg.type==='emote'){
      if(!reactions[msg.id])return
      const who=msg.seat===state.you?'You':player.name
      $('reactionNote').textContent=who+'  '+reactions[msg.id].join('  ')
      clearTimeout(stop)
      stop=setTimeout(()=>$('reactionNote').textContent='',2400)
    }
    people.message(msg)
  }

  let last='',job=0,worker
  function odds(g){
    const me=g.players[g.you]
    const players=g.players.filter(p=>p?.cards.length && !p.folded).length
    // Private tables play without help. Practice shows the odds.
    const live=!g.room && g.turn>=0 && g.board.length>=3 && !me.folded && me.cards.length && players>=2
    $('odds').hidden=!live
    if(!live){
      if(stats.open)stats.close()
      if(last)job++
      last=''
      return
    }
    $('oddsEffects').hidden=!g.players.some(p=>p?.npc==='sathvik' || p?.npc==='aarush')
    // Never send opponent cards, room state, tokens or the remaining deck.
    const data={cards:me.cards,board:g.board,second:g.second,players}
    const key=JSON.stringify([g.room,g.number,data])
    if(last===key)return
    last=key
    const id=++job
    const plo=!!g.trigger
    $('oddsNow').textContent=plo?'Equity …':'Win …'
    $('oddsText').textContent='Sampling possible hands…'
    $('oddsRows').replaceChildren()
    function failed(){
      if(job!==id)return
      $('oddsNow').textContent='Odds unavailable'
      $('oddsText').textContent='Could not load the local odds engine.'
      worker?.terminate()
      worker=null
    }
    try{
      worker??=new Worker('/odds-worker.js',{type:'module'})
      worker.onerror=failed
      worker.onmessage=({data:result})=>{
        if(result.id!==job)return
        if(result.error)return failed()
        const [winA,winB,tieA,tieB,equity,scoop]=result.values
        const pct=n=>(n*100).toFixed(1)+'%'
        $('oddsNow').textContent=(plo?'Equity ':'Win ')+pct(plo?equity:winA)
        const entries=plo?[['Expected share',equity],['Win both outright',scoop],['Win A',winA],['Tie A',tieA],['Win B',winB],['Tie B',tieB]]:
          [['Win outright',winA],['Tie',tieA],['Expected share',equity]]
        for(const [name,value] of entries){
          const row=document.createElement('div')
          const amount=document.createElement('b')
          amount.textContent=pct(value)
          row.append(name,amount)
          $('oddsRows').append(row)
        }
        const opponents=players-1
        $('oddsText').textContent=result.trials.toLocaleString()+' simulated deals against '+opponents+' random '+(opponents===1?'hand':'hands')+'. Expected share includes ties'+(plo?' and gives each board half the pot':'')+'. Assumes everyone reaches showdown. Ignores betting ranges and side pots.'
      }
      worker.postMessage({id,...data})
    }catch{failed()}
  }
  function sync(g){
    const mine=g.players[g.you].look
    if(validLook(mine)){
      current=fullLook(mine)
      updateLook()
    }
    people.sync(g)
    odds(g)
    $('react').disabled=cooling || !!g.ledger.closed
  }
  let lastPose='',sent=0,pending
  function walk(walker,yaw){
    const state=getState()
    if(!state?.room || !state.players[state.you].away){
      lastPose=''
      return
    }
    const pose={x:+walker.x.toFixed(3),z:+walker.z.toFixed(3),yaw:+yaw.toFixed(3)}
    const key=JSON.stringify(pose)
    if(key===lastPose)return
    const wait=100-(performance.now()-sent)
    clearTimeout(pending)
    if(wait>0){
      pending=setTimeout(draw,Math.ceil(wait)+1)
      return
    }
    lastPose=key
    sent=performance.now()
    send('pose',pose)
  }
  return {sync,message,walk,animate:people.animate,resetWalk(){lastPose='';clearTimeout(pending)}}
}
