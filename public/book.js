import {money} from './stakes.js'

const $=id=>document.getElementById(id)
const signed=n=>n<0?'−'+money(-n):n>0?'+'+money(n):'—'
const tone=n=>n<0?'negative':n>0?'positive':'muted'
const date=n=>new Date(n).toLocaleString()
function node(type,text,cls){
  const e=document.createElement(type)
  e.textContent=text
  if(cls)e.className=cls
  return e
}

export function sessionBook(send){
  let current,book,lines=[]
  const dialog=$('book')
  const bank=$('bank'),method=$('method')
  function open(){
    if(!book)return
    draw()
    if(!dialog.open)dialog.showModal()
  }
  function update(g){
    const changed=!book || book.opened!==g.ledger.opened
    const closed=g.ledger.closed && (changed || !book.closed)
    if(changed){
      bank.replaceChildren()
      method.value='prepaid'
      dialog.close()
    }
    current=g
    book=g.ledger
    if(closed)open()
    else if(dialog.open)draw()
  }
  function handCount(n){return n+(n===1?' hand':' hands')}
  function draw(){
    const {rows,closed,total,holdem,plo,balanced,viewer}=book
    const host=viewer===0
    const live=current.turn>=0 || !!current.pending
    const finalizable=!live && balanced
    $('bookDate').textContent=(current.room?'Private table':'Practice')+' · '+date(book.opened)
    $('bookTitle').textContent=closed?'Final ledger':'Session ledger'
    $('bookStats').replaceChildren()
    for(const [label,value] of [['Total in',money(total)],['Hold’em',handCount(holdem)],['PLO',handCount(plo)]]){
      const stat=node('div',label)
      stat.append(node('strong',value))
      $('bookStats').append(stat)
    }
    const note=$('bookNotice')
    note.className=balanced && current.saved?'positive':'negative'
    note.textContent=!balanced?'Totals differ. Settlement is blocked.':
      live?'Balanced · '+money(current.pot)+' in play. Net includes completed hands only.':
      closed?'Balanced · Closed '+date(closed):'Balanced · Stacks match all buy-ins.'
    if(!current.saved)note.textContent+=' Local save failed. Export a CSV now.'
    $('stackTitle').textContent=closed?'Cash-out':'Stack'
    $('accounts').replaceChildren()
    $('entries').replaceChildren()
    const choice=closed?book.bank:Number(bank.value)
    bank.replaceChildren()
    for(const r of rows){
      const tr=document.createElement('tr')
      const name=node('td',r.name+(r.npc?' · NPC':''))
      const info=[r.id===viewer?'You':'',!r.online?'Away':'',r.committed?money(r.committed)+' in play':''].filter(Boolean)
      if(info.length)name.append(node('small',info.join(' · ')))
      tr.append(name,node('td',money(r.total)),node('td',signed(r.holdem),tone(r.holdem)),
        node('td',signed(r.plo),tone(r.plo)),node('td',money(r.stack)),node('td',signed(r.net),tone(r.net)))
      const heads=$('book').querySelectorAll('th')
      Array.from(tr.cells).forEach((cell,i)=>cell.dataset.heading=heads[i].textContent)
      $('accounts').append(tr)
      if(!r.npc)bank.add(new Option(r.name,String(r.id)))
      r.deposits.forEach((d,i)=>{
        const entry=node('div',r.name+' · '+(d.item || (i?'Rebuy':'Buy-in')))
        entry.append(node('small',date(d.time),'muted'),node('b',money(d.amount)))
        $('entries').append(entry)
      })
    }
    bank.value=String(choice)
    if(closed)method.value=book.mode
    $('settle').hidden=!finalizable || (!host && !closed)
    $('setup').hidden=!!closed || !host
    $('endSession').hidden=!host || !!closed || !finalizable
    $('copyPayments').hidden=!closed
    $('confirmEnd').hidden=true
    $('copyFallback').hidden=true
    $('copyPayments').textContent='Copy payouts'
    if(finalizable)payments()
  }
  function payments(){
    const {rows,viewer,closed}=book
    const banker=rows[+bank.value]
    const prepaid=method.value==='prepaid'
    $('payoutTitle').textContent=closed?'Settlement checklist':'Settlement preview'
    $('payments').replaceChildren()
    const own=prepaid?banker.balance:banker.net
    const ownNote=prepaid?'keeps '+money(own):own<0?'contributes '+money(-own):'keeps '+money(own)
    const note='Banker · '+banker.name+' '+ownNote+'. '+(prepaid?'Buy-ins collected upfront.':'Only net gains and losses change hands.')
    lines=['Wicklow Capital · '+date(book.opened),note]
    let remaining=0
    for(const row of rows){
      if(row===banker)continue
      const n=prepaid?row.balance:row.net
      if(!n)continue
      const who=row.name+(row.npc?' (NPC · play credit)':'')
      const direction=n>0?banker.name+' → '+who:who+' → '+banker.name
      const label=node('label',direction,row.settled?'done':'')
      label.append(node('b',money(Math.abs(n))))
      if(closed){
        const mark=document.createElement('input')
        mark.type='checkbox'
        mark.checked=row.settled
        mark.disabled=viewer!==0 && viewer!==banker.id
        mark.onchange=()=>{
          mark.disabled=true
          send('mark',{id:row.id,value:mark.checked})
        }
        label.prepend(mark)
      }
      if(!row.settled)remaining++
      lines.push((row.settled?'[Paid] ':'[Due] ')+direction+' '+money(Math.abs(n)))
      $('payments').append(label)
    }
    $('bankNote').textContent=note+(closed?' '+(remaining?remaining+' remaining.':'All settled.'):'')
  }
  function csv(history){
    const records=[['Wicklow Capital',date(book.opened),book.closed?'Final':'Live'],
      ['Player','Total in','Holdem net','PLO net','Stack','In play','Net','Banker','Settlement','Transfer','Amount','Status']]
    for(const r of book.rows){
      const n=book.mode==='prepaid'?r.balance:r.net
      const due=book.closed && r.id!==book.bank && n
      records.push([r.name,r.total/100,r.holdem/100,r.plo/100,r.stack/100,r.committed/100,r.net/100,
        book.closed?book.rows[book.bank].name:'',book.closed?book.mode:'',
        due?(n>0?'From bank':'To bank'):'',due?Math.abs(n)/100:'',due?(r.settled?'Paid':'Due'):''])
    }
    records.push([],['Time','Player','Entry','Amount'])
    for(const r of book.rows)r.deposits.forEach((d,i)=>records.push([date(d.time),r.name,d.item || (i?'Rebuy':'Buy-in'),d.amount/100]))
    records.push([],['Hand','Game','Player','Net'])
    for(const h of history)for(const c of h.changes)records.push([h.number,h.mode,book.rows[c.id].name,c.delta/100])
    const quote=v=>{
      const escaped=typeof v==='string' && /^\s*[=+@-]/.test(v)?"'"+v:String(v)
      return '"'+escaped.replaceAll('"','""')+'"'
    }
    const data=records.map(row=>row.map(quote).join(',')).join('\r\n')
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob(['\uFEFF',data],{type:'text/csv;charset=utf-8'}))
    link.download='wicklow-'+book.opened+'.csv'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),5000)
  }
  $('openBook').onclick=open
  $('bookClose').onclick=()=>dialog.close()
  $('csv').onclick=()=>send('history')
  bank.onchange=method.onchange=()=>{payments();$('confirmEnd').hidden=true}
  $('endSession').onclick=()=>{$('confirmEnd').hidden=false;$('lock').focus()}
  $('cancelEnd').onclick=()=>$('confirmEnd').hidden=true
  $('lock').onclick=()=>send('endSession',{bank:+bank.value,mode:method.value})
  $('copyPayments').onclick=async()=>{
    const text=lines.join('\n')
    try{await navigator.clipboard.writeText(text);$('copyPayments').textContent='Copied!'}
    catch{
      const field=$('copyFallback')
      field.value=text
      field.hidden=false
      field.select()
    }
  }
  return {open,update,csv}
}
