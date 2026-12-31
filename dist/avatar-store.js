/* Signed-in store. All spend/drop decisions come from the authenticated API. */
(()=>{
 const social=window.GoFigureSocial,av=window.GoFigureAvatars,host=document.querySelector('#store-content');if(!host||!social||!av)return;
 let packPresets=av.packPresets;
 const all=new Map(av.allPresets.map(p=>[p.id,p])),tierValue={Common:1,Uncommon:2,Rare:3,Legendary:4};
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const track=(event,props={})=>{try{window.GoFigureAnalytics?.track(event,props);}catch{}};
 const once=new Set();
 function trackOnce(event,id,props){
  if(!id)return;
  const key=event+':'+id;
  if(once.has(key))return;
  once.add(key);track(event,props);
 }
 const errorClass=e=>e?.status===429?'rate_limited':e?.status===401?'signed_out':
  [400,403,404,409].includes(e?.status)?'rejected':e?.name==='TimeoutError'?'timeout':'unavailable';
 const tiers=new Set(['common','uncommon','rare','legendary']);
 const packProps=value=>{
  const kind=(value.avatarId||value.pack==='uncommon')?'single_avatar':'pack';
  return {item_type:kind,pack_tier:tiers.has(value.pack)?value.pack:null,xp_cost:value.cost};
 };
 const fmt=n=>Number(n).toLocaleString('en-US'),label=p=>p[0].toUpperCase()+p.slice(1);
 let state=null,quote=null,receipt=null,view='shop',owner=null,pending=null,busy=false,message='',sequence=0,timer,visitOwner=null,visiting=null;
 // Like pending pack quotes, trades live only in this tab, keyed by signed-in account.
 let checkout=null;
 const tradeKey=account=>'gf-market-request-v1:'+account;
 const tradeLabels={quick:'Quick Sell',buy:'Purchase',list:'Listing',cancel:'Cancellation'};
 function savedTrade(account){
  try{
   const record=JSON.parse(sessionStorage.getItem(tradeKey(account)));
   if(record?.data?.expectedAccount===account&&Object.hasOwn(tradeLabels,record.data.action)&&
      typeof record.data.request==='string'&&typeof record.summary==='string')
    return Object.freeze({data:Object.freeze(record.data),summary:record.summary});
  }catch{}
  return null;
 }
 function beginTrade(intent){
  const item=state.market.listings.find(x=>x.key===intent.listing);
  const id=item?.id||intent.id;
  const price=item?.price??intent.price??state.market.prices[id].quick;
  const summary=all.get(id).name+' × '+(intent.quantity||1)+' · '+fmt(price*(intent.quantity||1))+' XP';
  const data=Object.freeze({...intent,expectedAccount:owner});
  // Never make a trade that cannot be recovered after navigation.
  try{sessionStorage.setItem(tradeKey(owner),JSON.stringify({summary,data}))}
  catch{message='Enable tab storage before trading.';render();announce(message);return false}
  checkout=Object.freeze({summary,data});return true;
 }
 function clearTrade(){
  try{sessionStorage.removeItem(tradeKey(owner))}catch{}
  checkout=null;
 }
 const market=window.GoFigureMarket({av,all,esc,fmt,host});
 function markVisit(account){
  try{localStorage.setItem('gf-avatar-store-notice-v1:'+account,'visited');}catch{}
  if(visitOwner===account||visiting===account)return;visiting=account;
  social.api('avatar-store-visit',{method:'POST',data:{}}).then(()=>{if(social.user?.id===account)visitOwner=account;}).catch(()=>{/* Retry on reconnect; the browser already suppresses this notice. */}).finally(()=>{if(visiting===account)visiting=null;});
 }
 const key=id=>'gf-avatar-purchase-v1:'+id;
 function remember(id){pending=id;try{id?sessionStorage.setItem(key(owner),id):sessionStorage.removeItem(key(owner));}catch{/* Server receipts still survive unavailable device storage. */}}
 function saved(id){try{const q=sessionStorage.getItem(key(id));return /^[0-9a-f-]{36}$/i.test(q||'')?q:null;}catch{return null;}}
 function announce(text){document.querySelector('#store-announcement').textContent=text;}
 function animateSpend(from){
  const node=host.querySelector('[data-balance]'),end=state.wallet.available;
  if(!node||from-end!==receipt.cost||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  node.setAttribute('aria-label',fmt(end)+' XP available');const start=performance.now();
  const debit=document.createElement('span');debit.className='store-debit';debit.setAttribute('aria-hidden','true');debit.textContent='−'+fmt(receipt.cost)+' XP';node.after(debit);
  function tick(now){if(!node.isConnected)return;const t=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,(now-start)/420);node.textContent=fmt(end+Math.round((from-end)*(1-t)*(1-t)));if(t<1)requestAnimationFrame(tick);}
  requestAnimationFrame(tick);
 }
 function cover(pack){const tier=label(pack),p=packPresets.find(p=>p.tier===tier)||packPresets[0];return `<div class="store-pack ${esc(pack)}" aria-hidden="true">${av.render({kind:'preset',id:p.id},'')}</div>`;}
 function wallet(){const w=state.wallet;return `<div class="store-wallet"><div><small>Available XP</small><strong data-balance>${pending?'Checking…':fmt(w.available)}</strong></div><div class="store-career">${av.render(state.avatar,state.name)}<div><b>Level ${w.level}</b><small>${fmt(w.earned)} lifetime XP</small></div></div></div>`;}
 function contents(slots=[]){
  return [...new Set(slots)].map(t=>{
   const n=slots.filter(s=>s===t).length;
   return n+' '+t.toLowerCase()+(t==='Wildcard'&&n>1?'s':'');
  }).join(' + ');
 }
 function progress(){return `<div class="store-progress"><div><b>Pack avatars</b><span>${state.owned.length} / ${packPresets.length}</span></div><progress max="${packPresets.length}" value="${state.owned.length}" aria-label="Pack avatars collected"></progress></div>`;}
 function pullLabel(item){
  if(item.shiny&&!item.hadShiny)return item.copies>1?'Shiny upgrade':'New shiny';
  return item.copies>1?'Already owned':'New';
 }
 function tile(p,{shiny=false,owned=true,reveal=false,pull=null,copies=1,reserved=0}={}){
  const m=view==='collection'&&!shiny&&!pending&&state.market;
  const listed=m?reserved:0;
  const manage=listed||m?.enabled&&m.prices[p.id]?.available;
  if(listed){copies=(owned?copies:0)+listed;owned=true}
  const note=pull?pullLabel(pull):'';
  const count=copies>1?'<b class="store-count">×'+fmt(copies)+'</b>':'';
  const using=state.avatar?.kind==='preset'&&state.avatar.id===p.id&&!!state.avatar.shiny===shiny;
  return `<button class="store-tile" aria-description="${note?note+' · ':''}${copies>1?fmt(copies)+' copies · ':''}${p.tier||'Free'} · ${!owned?'Locked':using?'Using':'Available'}" ${manage?'data-go="manage" data-id="'+esc(p.id)+'"':''} data-equip="${esc(p.id)}" data-shiny="${shiny}" ${!owned||busy||reveal?'disabled':''} aria-pressed="${using}" aria-label="${esc(p.name)}${shiny?' · Shiny':''}${using?' · Using':''}">${av.render({kind:'preset',id:p.id,prize:p.picture?p:undefined,...shiny?{shiny:true}:{}},state.name)}<span>${esc(p.name)}${count}</span>${av.rarityBadge(p)}${note?'<small class="pull-note">'+(shiny?'✦ ':'')+note+'</small>':shiny?'<small>✦ Shiny</small>':''}<small>${listed?listed+' listed':manage?(using?'Using · Manage':'Use / Sell'):using?'Using':!owned?'Locked':view==='results'?'Use avatar':'Use'}</small></button>`;
 }
 function go(next){if(next==='collection'&&view!=='collection')track('avatar_collection_viewed',{from:view});clearTimeout(timer);view=next;message='';history.pushState(null,'',next==='collection'?'#collection':next==='shop'?location.pathname:'#'+next);render();scrollTo(0,0);host.querySelector('h2')?.focus({preventScroll:true});}
 // Spots run in place. The store wallet is updated only from a server receipt.
 const spots=window.GoFigureSpots,arcade=window.GoFigureArcade;
 const controller='<svg width="28" height="26" viewBox="0 0 28 26" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M8 5h12c3 0 4 2 5 6l2 9c0 3-3 4-5 2l-4-5h-8l-4 5c-2 2-5 1-5-2l2-9c1-4 2-6 5-6Z"/><path d="M6 11h6M9 8v6"/><circle cx="18" cy="12" r="1"/><circle cx="21" cy="9" r="1"/></svg>';
 let game=null,gameReceipt=null,batches=null,batch=null;
 function offers(){
  if(!arcade)return spots.adOffer();
  return `<div class="ways-to-earn">
   <button class="earn" data-games>${controller}<span>Play a game <small>No time limit</small></span><b>Earn XP</b></button>
   ${spots.adOffer()}</div>`
 }
 function picker(){
  return `<div class="game-picker">
   <header><h2 tabindex="-1">Choose a game</h2>
    <button class="picker-close" data-return aria-label="Back to store">×</button></header>
   ${arcade.games.map(({name,rate,id},i)=>{
    const best=state.wallet.gameBests?.[id];
    return `<button class="game-choice" data-game="${i}">
     <canvas aria-hidden="true"></canvas><span><strong>${name}</strong><small>${rate}</small></span>
     <span class="choice-best">Best<b>${best?fmt(best)+' XP':'—'}</b></span></button>`
   }).join('')}
  </div>`
 }
 function returnToShop(){
  const target=game||view==='games'?'[data-games]':'[data-earn]';
  game=null;gameReceipt=null;batches=null;batch=null;
  busy=false;view=state.market?market.returnView():'shop';render();
  host.querySelector(target)?.focus({preventScroll:true});
 }
 let stopClock=null,spotId=null;
 function endSpot(reason='closed'){
  if(spotId&&view==='spot'){
   const event=game?'store_mini_game_exited':stopClock?'reward_ad_skipped':'reward_ad_claim_abandoned';
   trackOnce(event,spotId,{...(game?{game_id:game.id}:{}),reason});
  }
  stopClock?.();stopClock=null;spotId=null;
  if(view!=='spot')return;
  sequence++;returnToShop();
 }
 async function watchSpot(index=null){
  if(!spots||busy||pending||!state.purchasesEnabled)return;
  gameReceipt=null;game=index===null?null:arcade.games[index];
  if(game?view!=='games':view!==(state.market?'earn':'shop'))return;
  track(game?'store_mini_game_selected':'reward_ad_selected',game?{game_id:game.id}:{});
  const seq=++sequence;
  busy=true;message='';render();
  const target=game?'[data-game="'+index+'"]':'[data-earn]';
  host.querySelector(target).textContent=game?'Loading game…':'Loading ad…';
  try{
   const {id,seed}=await social.api(game?'avatar-game-start':'avatar-store-start',{method:'POST',data:game?{game:game.id}:{}});
   if(seq!==sequence||owner!==social.user?.id)return;
   if(!id)throw Error('Couldn’t load. Try again.');
   spotId=id;view='spot';
   host.innerHTML='<section id="store-spot" aria-labelledby="spot-name"></section>';
   host.setAttribute('aria-busy','false');
   if(game){
    stopClock=arcade.mount(host.firstElementChild,index,{seed,best:state.wallet.gameBests?.[game.id],exit:()=>endSpot(),
     started:()=>trackOnce('store_mini_game_started',spotId,{game_id:game.id}),
     complete:run=>{trackOnce('store_mini_game_claim_requested',spotId,{game_id:game.id});batches=arcade.chunks(run);batch=batches.next().value;creditSpot()}
    });
   }else{
    stopClock=spots.play(host.firstElementChild,()=>endSpot(),()=>{
     trackOnce('reward_ad_watch_finished',spotId);creditSpot();
    });
    trackOnce('reward_ad_started',spotId);
   }
  }catch(e){
   if(seq!==sequence)return;
   track(game?'store_mini_game_load_failed':'reward_ad_load_failed',{...(game?{game_id:game.id}:{}),reason:errorClass(e)});
   message=e.message;returnToShop();announce(message);
  }
 }
 async function creditSpot(){
  if(!spotId||view!=='spot')return;
  const seq=++sequence;
  stopClock=null;
  const stage=host.querySelector('#store-spot');
  stage.removeAttribute('aria-labelledby');
  stage.innerHTML='<p role="status">Adding XP…</p>';
  try{
   let result;
   if(game){
    // Advance only after acknowledgement, so Check reward resends the same chunk.
    while(batch){
     result=await social.api('avatar-game-claim',{method:'POST',data:{id:spotId,...batch}});
     if(seq!==sequence||owner!==social.user?.id)return;
     if(result.receipt)break;
     batch=batches.next().value
    }
    if(!result?.receipt)throw Error('Missing receipt');
    gameReceipt=result.receipt;batches=null;batch=null;
   }else result=await social.api('avatar-store-claim',{method:'POST',data:{viewId:spotId}});
   if(seq!==sequence||owner!==social.user?.id)return;
   if(result.replayed===true){
    trackOnce(game?'store_mini_game_reward_recovered':'reward_ad_reward_recovered',spotId,game?{game_id:game.id}:{});
   }else if(result.replayed===false){
    if(game)trackOnce('store_mini_game_reward_claimed',spotId,{game_id:game.id,reward_xp:gameReceipt.xp,runs_verified:result.verifiedRuns??null});
    else trackOnce('reward_ad_completed',spotId,{reward_xp:result.rewardXp??spots.bonus});
   }
   state.wallet=result.wallet;
   spotId=null;busy=false;view='reward';render();
   host.querySelector('h2').focus({preventScroll:true});
   host.querySelector('.receipt').scrollIntoView({block:'center',behavior:'instant'});
   window.dispatchEvent(new CustomEvent('gf-store-reward'));
   announce(fmt(gameReceipt?.xp??spots.bonus)+' XP added. '+fmt(state.wallet.available)+' XP available.');
  }catch(e){
   if(seq!==sequence)return;
   track(game?'store_mini_game_claim_failed':'reward_ad_claim_failed',{...(game?{game_id:game.id}:{}),reason:errorClass(e)});
   if(['store_spot_expired','store_paused','avatar_locked','game_invalid','game_replaced'].includes(e.code)){
    message=e.message;endSpot('claim_rejected');announce(message);return;
   }
   stage.innerHTML='<p role="status">Couldn’t confirm your XP. Check again in a moment.</p><button class="store-primary">Check reward</button><button class="store-secondary">Back to store</button>';
   stage.querySelector('.store-primary').onclick=creditSpot;
   stage.querySelector('.store-secondary').onclick=()=>endSpot();
   stage.querySelector('button').focus();
  }
 }
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(stopClock)endSpot('escape');else if(view==='games'&&!busy)returnToShop();}});
 window.addEventListener('pagehide',e=>{if(!e.persisted&&spotId)endSpot('page_exit');});
 function bonusAvatar(){
  return av.gifts.find(p=>p.id===receipt?.oneOfOne&&p.id!=='stinky');
 }
 function bonusOdds(){
  if(quote.avatarId||state.oneOfOnesLeft==null)return '';
  return state.oneOfOnesLeft>0
   ?'<p>1 in 10,000 chance per pack to get a bonus one-of-one while any remain. Each design has just one owner.</p>'
   :'<p>All one-of-one avatars have been claimed.</p>';
 }
 function prize(animate){
  const p=bonusAvatar();
  if(!p)return '';
  const using=state.avatar?.kind==='preset'&&state.avatar.id===p.id;
  const stars=Array.from({length:18},(_,i)=>{
   const a=2*Math.PI*i/18,r=98+i%3*15;
   return `<use href="#prize-star" transform="translate(${(r*Math.cos(a)).toFixed(2)} ${(r*Math.sin(a)).toFixed(2)}) scale(${[.7,1,.5][i%3]})"/>`;
  }).join('');
  return `<section class="store-prize ${animate?'store-revealing':''}" aria-labelledby="prize-name">
   <div class="prize-medallion" aria-hidden="true">
    <svg viewBox="-145 -145 290 290"><defs><path id="prize-star" d="M0-11Q0 0 8 0Q0 0 0 11Q0 0-8 0Q0 0 0-11"/></defs>${stars}</svg>
    ${animate?'<span class="prize-back">?</span>':''}
    ${av.render({kind:'preset',id:p.id},'')}
   </div>
   <div class="prize-caption">
    <span class="prize-stamp">1 of 1</span>
    <h3 id="prize-name">${esc(p.name)}</h3>
    <p>You have the only one in Go Figure.</p>
    <button data-equip="${esc(p.id)}" data-shiny="false" aria-pressed="${using}" ${busy||using?'disabled':''}>${using?'Using':'Use avatar'}</button>
   </div>
  </section>`;
 }
 function render(animate=false){
  if(!state)return;
  if(checkout){
   const label=tradeLabels[checkout.data.action];
   document.querySelector('.store-nav [data-view]').disabled=true;
   host.setAttribute('aria-busy',String(busy));
   host.innerHTML=`<div class="store-preview"><h2 tabindex="-1">${label} pending</h2><p>${esc(checkout.summary)}</p>
    ${busy?'<p role="status">Checking…</p>':'<p role="status">Retry the same request to finish or recover its receipt.</p><button class="store-primary" data-retry-trade>Retry '+label+'</button>'}</div>`;
   return;
  }
  let html=wallet();
  const alert=message?`<p class="store-alert" role="status">${esc(message)}</p>`:'';
  if(view==='games'){
   html=picker();
  }else if(view==='reward'){
   const summary=gameReceipt?esc(game.name+' · '+gameReceipt.score):'';
   html+='<div id="store-spot">'+spots.receipt(fmt(state.wallet.available),gameReceipt?.xp,summary)+'</div>';
  }else if(view==='shop'){
   if(!pending&&state.market)html+=market.gates(state.market,controller,spots&&state.purchasesEnabled);
   else if(!pending&&spots&&state.purchasesEnabled)html+=offers();
   html+='<h2 tabindex="-1">Choose a pack</h2><p>Avatars can repeat. Every card has a chance to be shiny.</p>';
   if(pending)html+='<div class="store-alert" role="status">'+esc(message||'An opening needs a check. You won’t be charged twice.')+'<button data-recover>Check opening</button></div>';
   else html+=alert;
   if(!state.purchasesEnabled)html+='<p class="store-alert">Pack openings are paused. Your collection is saved.</p>';
   for(const offer of state.offers){html+=`<section class="store-offer">${cover(offer.pack)}<div><h3>${label(offer.pack)} pack</h3><p>${offer.complete?'Unavailable':contents(offer.slots)}</p></div><button data-pack="${offer.pack}" ${offer.complete||!state.purchasesEnabled||pending||busy?'disabled':''}>${offer.complete?'Unavailable':'Preview · '+fmt(offer.cost)+' XP'}</button></section>`;}
   if(state.singles?.length){html+='<h3>Choose an Uncommon</h3><p>No Rare or Legendary avatars left. Choose any remaining Uncommon for 55 XP.</p><div class="store-grid">'+state.singles.map(id=>{const p=all.get(id);return `<button class="store-tile" data-single="${esc(id)}" ${pending||busy||!state.purchasesEnabled?'disabled':''}>${av.render({kind:'preset',id},'')}<span>${esc(p.name)}</span>${av.rarityBadge(p)}<small>55 XP</small></button>`;}).join('')+'</div>';}
   html+=progress()+(state.lastReceipt?'<button class="store-secondary" data-last>View last pack</button>':'');
  }else if(view==='preview'&&quote){
   const left=state.wallet.available-quote.cost,w=quote.weights||{},total=Object.values(w).reduce((s,v)=>s+v,0);
   html+=`<div class="store-preview"><div class="store-preview-heading">${cover(quote.pack)}<div><h2 tabindex="-1">${quote.avatarId?esc(all.get(quote.avatarId).name):label(quote.pack)+' pack'}</h2><p>${quote.count===1?'1 avatar':quote.count+' cards · repeats possible'}</p></div></div><div class="store-contents">${quote.slots.map(t=>`<span class="store-slot-label ${esc(t)}">${esc(t)}</span>`).join('')}</div>${quote.slots.includes('Wildcard')?'<p class="store-note">A wildcard can be any rarity.</p>':''}<details class="store-details"><summary>Pack details</summary>${total?`<p>Odds per wildcard</p><table><thead><tr>${Object.keys(tierValue).map(t=>`<th scope="col">${esc(t)}</th>`).join('')}</tr></thead><tbody><tr>${Object.keys(tierValue).map(t=>`<td>${Number((100*w[t]/total).toFixed(2))}%</td>`).join('')}</tr></tbody></table>`:''}<p>Every card has a 0.5% chance to be shiny, even if you already own the avatar.</p>${bonusOdds()}</details>${alert}<button class="store-primary" ${quote.invalid?'data-refresh-quote':'data-open'} ${busy||(!quote.invalid&&left<0)||pending||!state.purchasesEnabled?'disabled':''}>${busy?'Opening…':quote.invalid?'Refresh preview':'Open for '+fmt(quote.cost)+' XP'}</button><p class="store-note">${left<0?fmt(-left)+' more XP needed':fmt(left)+' XP left after opening'}</p><button class="store-secondary" data-view="shop" ${busy?'disabled':''}>Back to store</button></div>`;
  }else if((view==='opening'||view==='results')&&receipt){
   const moving=view==='opening',items=[...receipt.items].sort((a,b)=>Number(a.shiny)-Number(b.shiny)||tierValue[a.tier]-tierValue[b.tier]);
   html+=`<div class="store-result"><h2 tabindex="-1">${moving?'Opening…':receipt.items.length===1?'Avatar unlocked':label(receipt.pack)+' pack opened'}</h2><p>${moving?'Dealing your cards…':(receipt.items.length+Number(!!bonusAvatar()))+(receipt.items.length===1&&!bonusAvatar()?' card':' cards')+' · '+fmt(receipt.cost)+' XP spent'}</p>${moving?'':prize(animate)}<div class="store-cards ${moving?'store-revealing':''}" style="--n:${items.length}" ${moving?'inert aria-hidden="true"':''}>${items.map((item,i)=>`<div class="store-card tier-${esc(item.tier.toLowerCase())}${item.shiny?' is-shiny':''}" style="--reveal:${1100+i*750+(item.shiny?400:item.tier==='Legendary'?250:0)}ms;--deal:${650+i*100}ms;--offset:${(items.length-1)/2-i}">${tile(all.get(item.id),{shiny:item.shiny,reveal:moving,pull:item})}${moving?'<svg class="store-sparks" viewBox="0 0 120 160" aria-hidden="true"><path d="M10 43l-6-8m32-18-3-9m58 22 7-8m13 49 9-2M9 108l-8 3m105 22 7 7"/><path class="store-sparks-accent" d="M13 70l-8-2m55-55v-9m41 38 7-6m-11 69 7 4M27 128l-5 8"/></svg>':''}${moving?'<div class="store-card-back"><span>Go<br>Figure</span></div>':''}</div>`).join('')}${moving?`<div class="store-pouch">${cover(receipt.pack).replace('store-pack ', 'store-pack store-pack-lid ')}${cover(receipt.pack).replace('store-pack ', 'store-pack store-pack-body ')}</div>`:''}</div>${moving?'<button class="store-primary" data-reveal>Reveal all</button>':alert+'<button class="store-primary" data-view="shop">Back to store</button>'+progress()+'<button class="store-secondary" data-view="collection">Your collection →</button>'}</div>`;
  }else if(view==='collection'){
   html+='<h2 tabindex="-1">Your collection</h2>'+(state.market?'':'<p>Choose an avatar to use on the leaderboard.</p>')+alert+progress();
   if(state.market&&!pending)html+='<div class="market">'+market.link('browse','Marketplace')+' · '+market.link('mine','My listings')+'</div>';
   // Count our active listings once for this render. Sold or other players'
   // listings must never unlock a tile or increase the displayed copy count.
   const reservations=new Map();
   for(const listing of state.market?.listings||[]){
    if(listing.mine&&!listing.sold)reservations.set(listing.id,(reservations.get(listing.id)||0)+1);
   }
   const gifts=av.gifts.filter(p=>state.gifts?.includes(p.id));
   const special=av.gift(state.privateGift);
   if(special&&state.gifts?.includes(special.id))gifts.push(special);
   if(gifts.length)html+='<h3>One of one</h3><div class="store-grid">'+gifts.map(p=>tile(p,{reserved:reservations.get(p.id)})).join('')+'</div>';
   const inventory=new Map(state.owned.map(item=>[item.id,item]));
   for(const tier of ['Legendary','Rare','Uncommon','Common','Free']){
    const owned=p=>tier==='Free'||inventory.has(p.id)||reservations.has(p.id);
    const group=tier==='Free'?[...av.presets]:packPresets.filter(p=>p.tier===tier);
    group.sort((a,b)=>Number(owned(b))-Number(owned(a))||a.name.localeCompare(b.name,'en'));
    html+='<h3>'+tier+'</h3><div class="store-grid">'+group.map(p=>
     tile(p,{reserved:reservations.get(p.id),owned:tier==='Free'||inventory.has(p.id),copies:inventory.get(p.id)?.copies})+(inventory.get(p.id)?.shiny?tile(p,{shiny:true}):'')
    ).join('')+'</div>';
   }
   html+='<button class="store-secondary" data-view="shop">Back to store</button>';
  }else{
   const wide=view==='browse'||view==='mine';
   html+=alert+'<div class="market '+(wide?'':'store-preview')+'">'+market.render(view,state,spots&&state.purchasesEnabled&&!pending?offers():'')+'</div>';
  }
  host.innerHTML=html;
  if(busy)host.querySelectorAll('.market button,.market input,.market select').forEach(el=>el.disabled=true);
  if(view==='games')host.querySelectorAll('.game-choice canvas').forEach((node,i)=>arcade.thumbnail(node,i));
  host.setAttribute('aria-busy',String(busy));
  document.querySelector('.store-nav [data-view]').disabled=busy||view==='opening';
 }
 async function preview(pack,avatarId){
  if(busy||pending)return;const seq=++sequence;busy=true;message='';render();
  try{const q=await social.api('avatar-store-quote',{method:'POST',data:{pack,catalogVersion:state.catalogVersion,...avatarId?{avatarId}:{}}});if(seq!==sequence)return;quote=q;state.wallet=q.wallet;busy=false;track('avatar_pack_previewed',packProps(quote));go('preview');}
  catch(e){if(seq!==sequence)return;busy=false;track('avatar_pack_preview_failed',{pack_tier:tiers.has(pack)?pack:null,reason:errorClass(e)});message=e.message;render();}
 }
 async function open(id=quote?.id){
  if(busy||!id)return;const account=owner,before=state.wallet.available;busy=true;message='';track('avatar_pack_open_requested',{...(quote?packProps(quote):{}),is_retry:pending===id});remember(id);render();
  try{const result=await social.api('avatar-store-purchase',{method:'POST',data:{quoteId:id}});if(owner!==account||social.user?.id!==account)return;if(result.receipt?.id!==id)throw Error('Could not confirm this opening. Check it again.');
   receipt=result.receipt;state.wallet=result.wallet;state.lastReceipt=receipt;state.market=result.market;
   if(result.replayed===true)trackOnce('avatar_pack_receipt_recovered',id,packProps(receipt));
   else if(result.replayed===false)trackOnce(packProps(receipt).item_type==='pack'?'avatar_pack_opened':'avatar_single_purchased',id,{...packProps(receipt),items_count:receipt.items.length});
   for(const item of receipt.items){
    let entry=state.owned.find(o=>o.id===item.id);
    if(!entry){entry={id:item.id};state.owned.push(entry);}
    entry.shiny=!!(entry.shiny||item.shiny||item.hadShiny);
    entry.copies=Math.max(entry.copies||1,item.copies||1);
   }
   const bonus=bonusAvatar();
   if(bonus&&!state.gifts?.includes(bonus.id)){
    state.gifts=[...(state.gifts||[]),bonus.id];
    state.oneOfOnesLeft=Math.max(0,state.oneOfOnesLeft-1);
   }
   remember(null);busy=false;view=result.replayed||matchMedia('(prefers-reduced-motion: reduce)').matches?'results':'opening';history.replaceState(null,'','#'+view);render();scrollTo(0,0);host.querySelector('h2')?.focus({preventScroll:true});
   if(view==='opening'){animateSpend(before);timer=setTimeout(()=>reveal(!matchMedia('(prefers-reduced-motion: reduce)').matches),1750+receipt.items.length*750);}else announceReceipt();
  }catch(e){if(owner!==account||social.user?.id!==account)return;busy=false;
   track('avatar_pack_open_failed',{...(quote?packProps(quote):{}),reason:errorClass(e)});
   if(['store_quote_unavailable','store_quote_expired','store_quote_stale','store_catalog_changed','store_insufficient_xp','store_paused'].includes(e.code)||e.status===400){remember(null);if(quote)quote.invalid=true;}
   message=pending?'We couldn’t confirm the opening. Check it again. You won’t be charged twice.':e.message;
   if(pending)view='shop';else{view=quote&&e.code!=='store_paused'?'preview':'shop';try{const latest=await social.api('avatar-store');if(owner!==account||social.user?.id!==account)return;state=latest;}catch{}}render();announce(message);
  }
 }
 function announceReceipt(){
  trackOnce('avatar_pack_reveal_viewed',receipt.id,packProps(receipt));
  window.dispatchEvent(new CustomEvent('gf-avatar-pack-revealed'));
  const bonus=bonusAvatar();
  announce((bonus?'One of one! '+bonus.name+'. ':'')+receipt.items.map(i=>all.get(i.id).name+' · '+pullLabel(i)).join(', ')+'. '+fmt(state.wallet.available)+' XP available.');
 }
 function reveal(animate=false){
  if(view!=='opening')return;
  clearTimeout(timer);view='results';history.replaceState(null,'','#results');
  render(animate);host.querySelector('h2')?.focus({preventScroll:true});
  const stage=host.querySelector('.store-prize.store-revealing');
  if(!stage){announceReceipt();return;}
  const bounds=stage.getBoundingClientRect();
  if(bounds.bottom>innerHeight-16||bounds.top<16){
   if(bounds.bottom-host.getBoundingClientRect().top<=innerHeight-16)host.scrollIntoView({block:'start',behavior:'instant'});
   else stage.scrollIntoView({block:'center',behavior:'instant'});
  }
  // Hold earned-badge notices until the bonus has landed.
  timer=setTimeout(()=>{
   if(view!=='results'||!receipt)return;
   stage.classList.remove('store-revealing');announceReceipt();
  },2700);
 }
 async function equip(id,shiny){
  if(busy)return;const account=owner;busy=true;message='';render();
  try{const p=await social.api('avatar-store-equip',{method:'POST',data:{id,shiny,version:state.avatarVersion}});if(owner!==account||social.user?.id!==account)return;state.avatar=p.avatar;state.avatarVersion=p.version;const item=all.get(id)||av.gift(state.privateGift);track('store_avatar_equipped',{rarity:item?.tier??'Free',shiny:!!shiny,from:view});message='You’re using '+item.name+(shiny?' · Shiny.':'.');window.dispatchEvent(new CustomEvent('gf-avatar-changed',{detail:p}));}
  catch(e){if(owner!==account||social.user?.id!==account)return;message=e.message;if(e.status===409)try{const latest=await social.api('avatar-store');if(owner!==account||social.user?.id!==account)return;state.avatar=latest.avatar;state.avatarVersion=latest.avatarVersion;}catch{}}
  finally{if(owner===account&&social.user?.id===account){busy=false;render();announce(message);host.querySelector(`[data-equip="${id}"][data-shiny="${shiny}"]`)?.focus({preventScroll:true});}}
 }
 async function load(){
  await social.ready;owner=social.user?.id;const request=++sequence,current=owner;trackOnce('avatar_store_viewed',owner||'guest');document.querySelector('.store-nav button').hidden=!owner||!window.GoFigureSocialConfig?.avatarStoreEnabled;
  if(!window.GoFigureSocialConfig?.avatarStoreEnabled){host.setAttribute('aria-busy','false');host.innerHTML='<h2>The store isn’t open yet</h2><p>Your current picture is unchanged.</p>';return;}
  if(!owner){host.setAttribute('aria-busy','false');host.innerHTML='<h2>Make it yours</h2><p>Sign in to collect avatars with the XP you earn by playing.</p><p><a href="/profile/">Sign in →</a></p>';return;}
  try{const snapshot=await social.api('avatar-store');if(social.user?.id!==current||request!==sequence)return;
   // Ship artwork ahead of the database without promising unreleased designs.
   const size=new Map([[1,42],[2,52],[3,52],[4,83],[5,83],[6,83]]).get(snapshot.catalogVersion);
   packPresets=av.packPresets.slice(0,size);
   if(!size||packPresets.length!==size)throw Error('New avatars are available. Refresh the store.');
   state=snapshot;checkout=savedTrade(owner);pending=saved(owner);view=location.hash==='#collection'?'collection':'shop';
   trackOnce('avatar_store_loaded',owner,{catalog_version:snapshot.catalogVersion,purchases_enabled:snapshot.purchasesEnabled});
   if(view==='collection')track('avatar_collection_viewed',{from:'direct'});
   if(pending&&snapshot.lastReceipt?.id===pending){receipt=snapshot.lastReceipt;remember(null);view='results';trackOnce('avatar_pack_receipt_recovered',receipt.id,packProps(receipt));}
   else if(!pending&&['#opening','#results'].includes(location.hash)&&snapshot.lastReceipt){receipt=snapshot.lastReceipt;view='results';track('avatar_pack_receipt_viewed',{...packProps(receipt),from:'return'});}
   busy=false;render();markVisit(current);
  }catch(e){if(social.user?.id!==current||request!==sequence)return;host.setAttribute('aria-busy','false');host.innerHTML='<h2>Couldn’t load the store</h2><p>'+esc(e.message)+'</p><button class="store-primary" data-reload>Try again</button>';}
 }
 // Reuse one immutable idempotency key and payload until a definitive outcome.
 async function settle(intent){
  if(!owner||owner!==social.user?.id||busy)return;
  if(!checkout&&(!intent||pending||!state.market||!beginTrade(intent)))return;
  intent=checkout.data;
  if(intent.expectedAccount!==owner)return;
  const account=owner,seq=++sequence,current=()=>seq===sequence&&owner===account&&social.user?.id===account;
  busy=true;message='';render();
  const retry='Trade pending. Retry to recover the receipt.';
  let confirmed=false;
  try{
   const reply=await social.api('avatar-market',{method:'POST',data:intent});
   if(!current())return;
   if(reply.receipt!==intent.request)throw Error();
   confirmed=true;
   const previous=state.avatarVersion;
   const latest=await social.api('avatar-store');
   if(!current())return;
   state=latest;clearTrade();
   if(previous!==state.avatarVersion)window.dispatchEvent(new CustomEvent('gf-avatar-changed',{detail:{avatar:state.avatar,version:state.avatarVersion}}));
   const received=intent.action==='buy'||intent.action==='quick';
   view=received?'collection':'mine';
   message={buy:'Purchased · Added to your collection',quick:'Quick Sell complete · '+fmt(state.wallet.available)+' XP available',list:'Listed · '+intent.quantity+(intent.quantity===1?' copy':' copies'),cancel:'Listing canceled'}[intent.action];
   history.replaceState(null,'','#'+view);
  }catch(e){
   if(!current())return;
   if(confirmed||!['market_invalid','market_changed','market_funds','market_unavailable','market_paused','avatar_locked'].includes(e.code))message=retry;
   else{
    clearTrade();message=e.message;view='shop';
    try{const next=await social.api('avatar-store');if(!current())return;state=next}catch{}
   }
  }
  if(!current())return;
  busy=false;render();announce(message);scrollTo(0,0);
  host.querySelector('h2')?.focus({preventScroll:true});
 }
 function changeMarket(e){
  if(busy)return;
  const focus=market.change(e);
  if(focus){render();host.querySelector(focus)?.focus({preventScroll:true})}
 }
 host.addEventListener('input',changeMarket);
 host.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.repeat&&e.target.id==='price'){e.preventDefault();host.querySelector('[data-go=review]')?.click()}
 });
 document.addEventListener('click',async e=>{const b=e.target.closest('.avatar-store button');if(!b||b.disabled||busy||(view==='opening'&&!b.hasAttribute('data-reveal')))return;
  if(checkout){if(b.hasAttribute('data-retry-trade'))return settle();return}
  if(b.dataset.go){
   const {next,intent,focus}=market.choose(b,view,state);
   if(intent)return settle(intent);
   if(focus){
    render();(host.querySelector(focus)||host.querySelector('.quantity button:enabled'))?.focus({preventScroll:true});
    announce(['output','#total','.fallback','[data-go=commit]'].map(k=>host.querySelector(k)?.textContent).filter(Boolean).join(' · '));return;
   }
   if(next)go(next);
   return;
  }
  if(b.hasAttribute('data-games')){
   track('store_mini_game_picker_viewed');view='games';render();host.querySelector('h2').focus({preventScroll:true});
   host.scrollIntoView({block:'nearest',behavior:'instant'});return
  }
  if(b.hasAttribute('data-return')){returnToShop();return}
  if(b.hasAttribute('data-game')){watchSpot(Number(b.dataset.game));return}
  if(b.hasAttribute('data-earn')){watchSpot();return;}
  if(view==='reward'&&b.dataset.view==='shop'){returnToShop();return;}
  if(b.dataset.view){if(!state)return;if(b.dataset.view==='shop'||(state.market&&view!=='results'&&b.dataset.view==='collection')){const account=owner,request=++sequence;busy=true;render();try{const latest=await social.api('avatar-store');if(owner!==account||social.user?.id!==account||request!==sequence)return;state=latest;}catch(e){if(owner!==account||social.user?.id!==account||request!==sequence)return;busy=false;message=e.message;render();return;}busy=false;}go(b.dataset.view);}
  else if(b.dataset.pack)preview(b.dataset.pack);
  else if(b.dataset.single)preview('uncommon',b.dataset.single);
  else if(b.hasAttribute('data-open'))open();
  else if(b.hasAttribute('data-refresh-quote'))preview(quote.pack,quote.avatarId);
  else if(b.hasAttribute('data-recover'))open(pending);
  else if(b.hasAttribute('data-reveal'))reveal();
  else if(b.hasAttribute('data-last')){receipt=state.lastReceipt;track('avatar_pack_receipt_viewed',{...packProps(receipt),from:'last_pack'});go('results');}
  else if(b.hasAttribute('data-equip'))equip(b.dataset.equip,b.dataset.shiny==='true');
  else if(b.hasAttribute('data-reload'))load();
 });
 window.addEventListener('popstate',()=>{if(stopClock)endSpot('back');if(!busy&&view!=='opening'){view=location.hash==='#collection'?'collection':'shop';message='';render();}});
 matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>{if(e.matches)reveal();});
 window.addEventListener('online',()=>{if(state&&owner===social.user?.id)markVisit(owner);});
 social.subscribe(()=>{if(social.user?.id!==owner){market.reset();checkout=null;stopClock?.();stopClock=null;spotId=null;game=null;gameReceipt=null;batch=null;batches=null;sequence++;clearTimeout(timer);state=null;quote=null;receipt=null;busy=false;host.setAttribute('aria-busy','true');host.innerHTML='<p role="status">Loading your store…</p>';load();}});
 load();
})();
