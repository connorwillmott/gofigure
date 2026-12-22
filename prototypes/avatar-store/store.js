// Local synthetic state only. No social client or score API.
const root=document.getElementById('friends-content'),av=GoFigureAvatars
const groups={Common:[2,6,7,8,10,13,16,19,22,24,25,28,30,31,33,36,37,40],Uncommon:[1,5,9,12,17,21,23,27,29,34,35,39],Rare:[3,11,14,18,20,32,38,42],Legendary:[4,15,26,41]}
const free=av.presets.slice(0,20),items=av.presets.slice(20).map((p,i)=>({...p,n:i+1,tier:Object.keys(groups).find(t=>groups[t].includes(i+1))}))
const key='gf.local.avatar-packs.shell2'
const fresh=()=>({shiny:[],wear:false,earned:1080,spent:0,owned:[],last:[],equipped:free[0].id,view:'Profile'})
let data=fresh(),durable=true,timer
try{data=JSON.parse(localStorage.getItem(key)||'null')||fresh()}catch{durable=false}
const icon=p=>av.render({kind:'preset',id:p.id},'Demo'),tag=p=>'<span class="tag '+p.tier+'">'+p.tier+'</span>'
const remaining=()=>items.filter(p=>!data.owned.includes(p.id))
const value={Common:80/3,Uncommon:55,Rare:118,Legendary:327}
const recipes={Common:['Common','Common'],Rare:['Rare','Uncommon'],Legendary:['Uncommon','Rare','Legendary']}
const covers={Common:2,Rare:11,Legendary:41}
const balance=()=>data.earned-data.spent
const heading=t=>'<header>Go Figure<span>'+t+'</span></header>'
function shine(p){
 const body=p.art.replaceAll('#2339bd','#2a115c')
 return '<span class="gf-avatar gem" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="32" cy="32" r="32" fill="#fb199e"/><g transform="translate(3.2 3.2) scale(.9)"><g stroke="#fff8e7" stroke-width="5.4">'+body+'</g><g stroke="#2a115c" stroke-width="2.4">'+body+'</g></g><path fill="#fff8e7" d="M49 7l1.6 4.4L55 13l-4.4 1.6L49 19l-1.6-4.4L43 13l4.4-1.6ZM13 43l1.2 3.8L18 48l-3.8 1.2L13 53l-1.2-3.8L8 48l3.8-1.2Z"/></svg></span>'
}
const rate=boost=>boost?0.0075:0.005
const odds=(n,boost)=>100*(1-(1-rate(boost))**n)
const fee=base=>Math.floor((15*base+50)/100)
function bonus(roll,boost=false){return roll<rate(boost)}
function boostBox(base,n){
 const extra=fee(base),short=base+extra-balance()
 return '<div class="boost"><label><input type="checkbox" autocomplete="off" aria-describedby="chances" id="boost" '+(short>0?'disabled':'')+'><strong>✦ Shiny Boost</strong><b>+'+extra+' XP</b></label><div id="chances"><b class="normal">0.50%</b> → <b class="higher">0.75%</b> per avatar</div>'+(short>0?'<small>Need '+short+' more XP for Boost</small>':'')+'</div>'
}
root.onchange=e=>{
 if(e.target.id!=='boost'||data.view!=='Review')return
 const d=offers(remaining()).find(p=>p.name===data.pending)
 const extra=e.target.checked?fee(d.cost):0
 root.querySelector('#open').textContent='Open · '+(d.cost+extra)+' XP'
 document.getElementById('ledger').textContent='Boost '+(extra?'on':'off')+'. Total '+(d.cost+extra)+' XP.'
}
function commit(changes){
 const next={...data,...changes}
 try{localStorage.setItem(key,JSON.stringify(next))}catch{durable=false}
 data=next
}

const wildWeights={Common:[880,90,25,5],Rare:[780,160,50,10]}
function offers(pool){
 const count=Object.fromEntries(Object.keys(value).map(t=>[t,pool.filter(p=>p.tier===t).length]))
 return Object.entries(recipes).map(([name,recipe])=>{
  const left={...count},slots=[]
  if(count[name])for(const tier of recipe)if(left[tier]>0){left[tier]--;slots.push(tier)}
  const weights=Object.keys(value).map((t,i)=>left[t]&&count[name]&&wildWeights[name]?wildWeights[name][i]:0)
  const total=weights.reduce((a,b)=>a+b,0)
  if(total)slots.push('Wildcard')
  return {name,slots,weights,total,cost:Math.round(slots.reduce((s,t)=>s+(t==='Wildcard'?value.Common:value[t]),0))}
 })
}
function drawTier(d,roll){
 let x=roll*d.total
 for(let i=0;i<d.weights.length;i++){x-=d.weights[i];if(x<0)return Object.keys(value)[i]}
 throw Error('Empty wildcard')
}
function contents(slots){
 const order=slots.includes('Legendary')?slots.slice().reverse():slots
 return [...new Set(order)].map(t=>slots.filter(s=>s===t).length+' '+(t==='Wildcard'?'wildcard':t)).join(' + ')
}
function oddsPanel(d){if(!d.total)return ""
 return '<details class="tiers"><summary>Wildcard odds</summary><div class="wild"><table aria-label="Wildcard tier odds"><thead><tr>'+Object.keys(value).map(t=>'<th scope="col">'+t+'</th>').join('')+'</tr></thead><tbody><tr>'+d.weights.map(w=>'<td>'+Number((100*w/d.total).toFixed(2))+'%</td>').join('')+'</tr></tbody></table></div></details>'
}
function previewTitle(d){
 return '<div class="compact"><div aria-hidden="true" class="foil '+d.name+'">'+icon(items[covers[d.name]-1])+'</div><div><h1 tabindex="-1" style="outline:none">'+d.name+' pack</h1><b>'+contents(d.slots)+'</b></div></div>'+oddsPanel(d)
}
function singles(pool){
 return pool.some(p=>p.tier==='Rare'||p.tier==='Legendary')?[]:pool.filter(p=>p.tier==='Uncommon')
}
function openPack(name,id,boost=false){
 if(data.view!=="Review"||data.pending!==name||id!==data.single)return
 const pool=remaining(),deal=offers(pool).find(x=>x.name===name)
 let last=[],cost
 if(id){
  if(boost||!singles(pool).some(x=>x.id===id))return
  cost=value.Uncommon;last=[id];name='Uncommon'
 }else{
  if(!deal?.cost||balance()<deal.cost)return
  cost=deal.cost+(boost?fee(deal.cost):0)
  if(cost>balance())return
  for(const slot of deal.slots){
   const t=slot==='Wildcard'?drawTier(deal,Math.random()):slot
   const available=pool.filter(p=>p.tier===t&&!last.includes(p.id))
   last.push(data.force&&name==='Legendary'&&t==='Legendary'?'disco-otter':available[Math.floor(Math.random()*available.length)].id)
  }
 }
 if(cost>balance())return
 const bonusIds=last.filter(x=>data.force&&x==='disco-otter'||bonus(Math.random(),boost))
 commit({wild:deal?.total?last.at(-1):null,extra:boost?fee(deal.cost):0,shiny:data.shiny.concat(bonusIds),forced:!!data.force,force:false,owned:data.owned.concat(last),last,spent:data.spent+cost,cost,name,view:"Opening"})
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){finish();return}
 render(true);postDebit();window.scrollTo(0,0);root.querySelector('h1').focus({preventScroll:true})
}
function tile(p,large=false,i=0,special=false){
 const starter=free.includes(p),owned=starter||data.owned.includes(p.id),on=data.equipped===p.id&&data.wear===special
 return '<button style="--i:'+i+'" data-id="'+p.id+'" data-wear="'+special+'" aria-pressed="'+on+'" '+(owned?'':'disabled')+'>'+(special?shine(p):icon(p))+p.name+(large?tag(p)+(p.id===data.wild?'<small class="wildmark">Wildcard</small>':''):'')+(special?'<span class="spark">✦ Shiny</span>':'')+'<small>'+(on?'Equipped':!owned?'Locked':large?'Equip':starter?'Free':'Owned')+'</small></button>'
}

function shop(pool){
 const options=offers(pool).map(({name,slots,cost})=>{
  const text=!cost?'All '+name+' avatars owned':contents(slots)
  return '<section class="offer"><div class="foil '+name+'">'+icon(items[covers[name]-1])+'</div><div><h2>'+name+' pack</h2><p>'+text+'</p><button data-pack="'+name+'" '+(!cost||cost>balance()?'disabled':'')+'>'+(!cost?'Complete':cost>balance()?cost+' XP · Need '+(cost-balance())+' more':'Preview · '+cost+' XP')+'</button></div></section>'
 }).join('')
 const remainingSingles=singles(pool)
 return options+(remainingSingles.length?'<h2>Choose an Uncommon</h2><p class="lead">No Rare or Legendary avatars left. Pick any remaining Uncommon for 55 XP.</p><div class="singles">'+remainingSingles.map(p=>'<button data-single="'+p.id+'" '+(balance()<55?'disabled':'')+'>'+icon(p)+p.name+'<b>55 XP</b></button>').join('')+'</div>':'')
}
const fmt=x=>x.toLocaleString('en-US')
const walletArt='<svg viewBox="0 0 58 56" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path fill="#fff8e7" d="M6 24q0-4 5-5l31-7v16H6Z"/><circle cx="28" cy="16" r="12" fill="#ffd34b"/><path d="m28 8 2.2 5.1 5.5.5-4.2 3.7 1.2 5.3-4.7-2.8-4.7 2.8 1.2-5.3-4.2-3.7 5.5-.5Z" fill="currentColor" stroke="none"/><path d="M6 23q0 3 5 3h35q4 0 4 4v16q0 5-5 5H11q-5 0-5-5Z" fill="#fff8e7"/><path d="M52 33H40a5 5 0 0 0 0 10h12Z" fill="#ffd34b"/><circle cx="41" cy="38" r="1.7" fill="currentColor" stroke="none"/><path d="M12 31h17M12 46h16" stroke-dasharray="2 4" stroke-width="1.5"/></svg>'
function wallet(face,v,animate){
 const posted=v==='Opening'||v==='Results'
 return '<div class="'+(animate&&v==='Opening'?'posting':'')+'"><div class="wallet"><div class="purse" role="group" aria-label="XP wallet"><span class="coinArea">'+walletArt+(v==='Opening'?'<span class="debit" aria-hidden="true">−'+data.cost+'</span>':'')+'</span><div><small>Available XP</small><strong id="money" aria-label="'+fmt(balance())+' XP available">'+fmt(balance())+'</strong></div></div><div class="career">'+face+'<div><b>Level '+(1+Math.floor(data.earned/100))+'</b><small>'+fmt(data.earned)+' lifetime XP</small></div></div></div>'+'</div>'
}
function goal(pool){
 const choices=offers(pool).filter(x=>x.cost).map(x=>({label:x.name+' pack',cost:x.cost}))
 if(singles(pool).length)choices.push({label:'Uncommon unlock',cost:55})
 const g=choices.filter(c=>c.cost>balance()).sort((a,b)=>a.cost-b.cost)[0]
 if(!g)return ''
 const diff=g.cost-balance()
 return '<section class="goal"><div><b>'+g.label+'</b><span>'+diff+' XP to go</span></div><progress aria-label="'+g.label+'" aria-valuetext="'+balance()+' of '+g.cost+' XP, '+diff+' XP to go" max="'+g.cost+'" value="'+balance()+'"></progress><div><span>'+balance()+' XP available</span><span>'+g.cost+' XP needed</span></div></section>'
}
function postDebit(){
 const live=document.getElementById('ledger')
 live.textContent='Spent '+data.cost+' XP. '+fmt(balance())+' XP available. Lifetime XP unchanged at '+fmt(data.earned)+'.'
 const node=document.querySelector('#money')
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const start=performance.now(),end=balance(),debit=data.cost
 function tick(now){
 if(!node.isConnected)return
 const f=Math.min(1,Math.max(0,1-(now-start)/480))
 node.textContent=fmt(end+Math.round(debit*f*f))
 if(f>0)requestAnimationFrame(tick)
 }
 tick(start)
}
function go(view,changes={}){clearTimeout(timer);commit({...changes,view});render();window.scrollTo(0,0);root.querySelector('h1')?.focus({preventScroll:true})}
function finish(){
 if(data.view!=='Opening')return
 clearTimeout(timer);commit({view:'Results'});render()
 root.querySelector('h1').focus({preventScroll:true})
 document.getElementById('ledger').textContent=fmt(balance())+' XP available. '+Array.from(root.querySelectorAll('.slot button'),b=>(b.dataset.wear==='true'?'Shiny ':'')+items.find(p=>p.id===b.dataset.id).name).join(', ')
}
function render(animate=false){
 const pool=remaining(),last=data.last.map(id=>items.find(p=>p.id===id)),v=data.view
 const owned=items.filter(p=>data.owned.includes(p.id)),equipped=av.presets.find(p=>p.id===data.equipped)
 const deal=offers(pool).find(x=>x.name===data.pending)
 const pack=name=>'<div aria-hidden="true" class="bigpack '+name+(v==='Opening'?' tearing':'')+'">Go Figure'+icon(data.single?items.find(p=>p.id===data.single):items[covers[name]-1])+'<small>'+name+'</small></div>'
 const bar='<div class="bar"><h2>Pack collection</h2><b>'+owned.length+' / 42</b></div><div class="progress"><div style="width:'+owned.length/42*100+'%"></div></div>'
 const face=data.wear?shine(equipped):icon(equipped)
 const grid=ps=>'<div class="avatar-grid">'+ps.map(p=>tile(p)).join('')+'</div>'
 const heading1=t=>'<h1 style="outline:none" tabindex="-1">'+t+'</h1>'
 let html=''
 if(v==='Profile')html='<div class="profile">'+bar+'<button class="buy" data-view="Store">Visit the avatar store →</button><button class="link" data-view="Collection">Change avatar</button></div>'
 if(v==='Store')html=heading1(pool.length?'Choose a pack':'Collection complete!')+(pool.length?'':'<p class="lead">You own all 42 pack avatars.</p>')+(pool.length?goal(pool)+shop(pool):bar)+(last.length?'<button class="link" data-view="Results">View last opening</button>':'')
 if(v==='Review'){
 const cost=data.single?55:deal.cost
 html='<div class="center">'+(!data.single?previewTitle(deal):heading1(data.single?'Unlock '+items.find(x=>x.id===data.single).name+'?':data.pending+' pack')+pack(data.pending)+'<b>'+(data.single?'One selected Uncommon':contents(deal.slots))+'</b>')+(data.single?'<p>0.50% Shiny chance · No Boost</p>':boostBox(cost,deal.slots.length))+(data.pending==='Legendary'&&pool.some(p=>p.id==='disco-otter')?'<label class="sample"><input type="checkbox" id="force"> Force Shiny Disco Otter · Demo only</label>':'')+'<button class="buy" id="open">Open · '+cost+' XP</button><button class="link" data-view="Store">Cancel</button></div>'
 }
 if(v==='Opening'||v==='Results'){
 const moving=v==='Opening'
 const cover='<div class="foil '+data.name+' PART">'+icon(data.single?last[0]:items[covers[data.name]-1])+'</div>'
 const wrap='<div class="parcel">'+cover.replace('PART','pouch')+cover.replace('PART','lid')+'</div>'
 last.sort((a,b)=>value[a.tier]-value[b.tier])
 let clock=980
 const beats=last.map((p,i)=>{
 const final=i===last.length-1,legend=p.tier==='Legendary',rare=p.tier==='Rare'
 const pre=legend?(final?410:215):rare?(final?185:130):0
 const hold=legend?(final?830:510):rare?(final?485:410):310
 const style='--cue:'+clock+'ms;--pre:'+pre+'ms;--start:'+(clock+pre)+'ms;--span:'+(pre+360+hold)+'ms;--hold:'+hold+'ms;'
 clock+=pre+360+hold
 return (pre?' featured':'')+(legend?' topPick':'')+'" style="'+style
 })
 if(moving){clearTimeout(timer);timer=setTimeout(finish,clock)}
 html=heading1(moving?'Opening…':data.name+(data.name==='Uncommon'?' unlocked':' pack opened'))+(data.forced?'<p class="demo">'+(moving?'Forced demo':'Forced demo · Shiny Disco Otter')+'</p>':'')+'<div style="--n:'+last.length+'" class="cards '+(moving?'deal" inert aria-hidden="true':'')+'">'+last.map((p,i)=>'<div class="slot'+beats[i]+'--offset:'+((last.length-1)/2-i)+'">'+tile(p,true,i,data.shiny.includes(p.id))+(moving?'<div class="back"><i>1</i><i>2</i><i>3</i></div>':'')+'</div>').join('')+(moving?wrap:'')+'</div>'+(moving?'<button class="buy" id="skip">Reveal all</button>':'<button class="buy" data-view="Store">Back to store</button>'+bar+'<button class="link" data-view="Collection">See collection →</button>')
 }
 if(v==='Collection')html=heading1('Your avatars')+'<p class="lead">Tap an unlocked avatar to equip it.</p>'+bar+(owned.length?'<h2>Owned</h2><div class="avatar-grid">'+owned.map(p=>tile(p)+(data.shiny.includes(p.id)?tile(p,false,0,true):'')).join('')+'</div>':'')+'<div class="bar"><h2>Always free</h2><b>20</b></div>'+grid(free)+(pool.length?'<div class="bar"><h2>Locked</h2><b>'+pool.length+'</b></div>'+grid(pool):'')
 if(v==='Reset')html=heading1('Reset this demo?')+'<p class="lead">Restore 1,080 sample XP and clear your local demo collection.</p><button class="buy" id="confirm">Reset demo</button><button class="link" data-view="Profile">Cancel</button>'
 root.innerHTML='<section class="friends-panel"><div class="top">'+'<nav class="friends-scope" aria-label="Avatar store">'+['Profile','Store','Collection'].map(t=>'<button class="'+(t===v||t==='Store'&&['Review','Opening','Results'].includes(v)?'is-selected':'')+'" data-view="'+t+'" aria-pressed="'+(t===v||t==='Store'&&['Review','Opening','Results'].includes(v))+'">'+t+'</button>').join('')+'</nav>'+(v==='Profile'?'<div class="profile-identity has-avatar"><button class="avatar-edit-button" data-view="Collection" aria-label="Change your picture">'+face.replace('gf-avatar','gf-avatar avatar-profile')+'</button><div>'+heading1('Demo player')+'<p>Your profile</p><p class="player-experience">Level '+(1+Math.floor(data.earned/100))+' · '+fmt(data.earned)+' XP</p></div></div>':wallet(face,v,animate))+'</div><div class="wrap">'+html+'<footer><span>'+(durable?'Demo only · Saved locally':'Demo only · Storage unavailable')+'</span><button data-view="Reset">Reset demo</button></footer></div></section>'
}
document.querySelector('.hub-mast').addEventListener('click',e=>{
 if(!e.target.closest('a'))return
 e.preventDefault()
 if(e.target.closest('.hub-brand'))go('Profile')
 else document.querySelector('#offline').showModal()
})
root.onclick=e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return
 if(b.dataset.view)return go(b.dataset.view)
 if(b.id==='confirm'){document.getElementById('ledger').textContent='Demo reset. 1,080 XP available.';return go('Profile',fresh())}
 if(b.dataset.pack||b.dataset.single)return go('Review',{force:false,pending:b.dataset.pack||'Uncommon',single:b.dataset.single||null})
 if(b.id==='open'){if(durable&&localStorage.getItem(key)!==JSON.stringify(data)){data=JSON.parse(localStorage.getItem(key))||fresh();go('Store');return}
 data.force=!!root.querySelector('#force:checked');return openPack(data.pending,data.single,!!root.querySelector('#boost:checked'))}
 if(b.id==='skip')return finish()
 const id=b.dataset.id
 if(!free.some(p=>p.id===id)&&!data.owned.includes(id))return
 const wear=b.dataset.wear==='true'
 if(wear&&!data.shiny.includes(id))return
 commit({equipped:id,wear});render();root.querySelector('[data-id="'+id+'"][data-wear="'+wear+'"]').focus({preventScroll:true})
}
if(data.view==='Opening')finish();else render()
