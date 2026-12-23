// Seat numbers can be reused. A session account stays with its original player.
export class Ledger {
  opened = Date.now()
  closed = null
  accounts = []
  hands = []
  bank = 0
  mode = 'prepaid'

  enroll(p){
    if(p.id!==undefined)return
    p.id=this.accounts.length
    this.accounts.push({id:p.id,name:p.name,token:p.token,npc:p.npc,holdem:0,plo:0,
      deposits:[],total:0,balance:0,settled:false})
    this.fund(p,p.stack)
  }

  fund(p,amount,item){
    const row=this.accounts[p.id]
    row.deposits.push({amount,time:Date.now(),item})
    row.total+=amount
    row.balance+=amount
  }

  record(game){
    const mode=game.bomb?'plo':'holdem'
    const changes=[]
    for(const p of game.players){
      if(!p?.cards.length)continue
      const row=this.accounts[p.id]
      const delta=p.stack-row.balance
      row[mode]+=delta
      row.balance=p.stack
      changes.push({id:p.id,delta})
    }
    this.hands.push({number:game.number,mode,changes})
  }

  report(game,viewer){
    const rows=this.accounts.map(({token,...row})=>{
      const p=game.players.find(p=>p?.id===row.id)
      return {...row,online:!!p?.online,stack:p?.stack??row.balance,
        committed:p?.paid??0,net:row.balance-row.total}
    })
    const total=rows.reduce((sum,r)=>sum+r.total,0)
    const balanced=Number.isSafeInteger(total) &&
      rows.every(r=>r.balance===r.stack+r.committed && r.net===r.holdem+r.plo) &&
      total===rows.reduce((sum,r)=>sum+r.stack,game.pot)
    const plo=this.hands.filter(h=>h.mode==='plo').length
    return {rows,total,balanced,plo,holdem:this.hands.length-plo,opened:this.opened,
      closed:this.closed,bank:this.bank,mode:this.mode,viewer}
  }

  close(game,actor,bank,mode){
    if(actor!==0 || game.playing || this.closed || !Number.isInteger(bank) ||
      !this.accounts[bank] || this.accounts[bank].npc || !['prepaid','net'].includes(mode) || !this.report(game,actor).balanced)return false
    this.bank=bank
    this.mode=mode
    this.closed=Date.now()
    return true
  }

  mark(actor,id,value){
    if(!this.closed || (actor!==0 && actor!==this.bank) || !Number.isInteger(id) ||
       !this.accounts[id] || id===this.bank || typeof value!=='boolean')return false
    this.accounts[id].settled=value
    return true
  }
}
