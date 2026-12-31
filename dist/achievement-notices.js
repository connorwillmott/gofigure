/* Own-account celebrations only. Nothing is added to scores or public shares. */
(()=>{
 const social=window.GoFigureSocial,awards=window.GoFigureAchievements;if(!social?.enabled||!awards||window.GoFigureUrlContext?.reviewMode)return;
 let inFlight=null,queued=[],podium=[],prize=null,dialog=null,timer=0,lastCheck=0,owner=null,recheck=false;
 // Reuse this account's full history, including badges whose celebration was dismissed.
 let discovered=new Set();
 window.GoFigureAchievementNotices={
  hasDiscovered(id){return !!owner&&owner===social.user?.id&&discovered.has(id);},
  get busy(){return !!inFlight||queued.length>0||!!prize||podium.length>0||!!dialog;}};
 const known=ids=>awards.notices(ids);
 const track=(event,extra={})=>window.GoFigureAnalytics?.track(event,extra);
 function clear(){discovered.clear();clearTimeout(timer);queued=[];podium=[];prize=null;dialog?.remove();dialog=null;owner=null;}
 function eligible(){
  if(document.hidden||document.querySelector('.leaderboard-expanded,.leaderboard-score-toggle[aria-expanded=true]')||document.querySelector('dialog[open]')||[...document.querySelectorAll('.leaderboard-component')].some(el=>el.shadowRoot?.querySelector('dialog[open]')))return false;
  let focused=document.activeElement;while(focused?.shadowRoot?.activeElement)focused=focused.shadowRoot.activeElement;if(focused?.matches('input,textarea,select,[contenteditable]:not([contenteditable=false])'))return false;
  const store=document.querySelector('.avatar-store');if(store&&(!store.querySelector('.store-result,#store-spot .receipt')||store.querySelector('.store-revealing')||store.querySelector('[aria-busy=true]')))return false;
  const game=document.querySelector('#game');return !game||!!game.querySelector('.welcome,.results');
 }
 const ranks=['','1st','2nd','3rd'],validPrize={1:500,2:300,3:150};
 const rewards=items=>(Array.isArray(items)?items:[]).slice(0,20).filter(item=>item&&Number.isInteger(item.rank)&&item.rank>=1&&item.rank<=3&&item.xp===validPrize[item.rank]&&/^\d{4}-\d{2}-\d{2}$/.test(item.day)&&Number.isFinite(Date.parse(item.day+'T12:00:00Z')));
 const formattedDate=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
 function showPodium(){
  const batch=podium;podium=[];
  const current=document.createElement('dialog'),previous=document.activeElement;
  current.className='achievement-notice';current.setAttribute('aria-labelledby','new-achievement-title');
  current.setAttribute('aria-describedby','new-achievement-description');
  current.innerHTML='<button type="button" class="achievement-notice-close" aria-label="Close podium notice">×</button><p class="achievement-notice-eyebrow">Global leaderboard</p><h2 id="new-achievement-title"></h2><p id="new-achievement-description">Added to your lifetime and available XP.</p><div class="achievement-notice-list"></div><p class="achievement-notice-status" role="status"></p><div class="achievement-notice-actions"><button type="button" class="achievement-notice-done">Nice!</button></div>';
  current.querySelector('h2').textContent='+'+batch.reduce((xp,item)=>xp+item.xp,0).toLocaleString('en-US')+' XP';
  const list=current.querySelector('.achievement-notice-list');
  for(const item of batch.slice(0,3)){const line=document.createElement('p');line.textContent=ranks[item.rank]+' place · '+formattedDate.format(new Date(item.day+'T12:00:00Z'));list.append(line);}
  if(batch.length>3){const line=document.createElement('p');line.textContent='And '+(batch.length-3)+' more podium finishes';list.append(line);}
  dialog=current;document.body.append(current);
  const done=current.querySelector('.achievement-notice-done');let saving=false;
  const restore=()=>{current.close();current.remove();if(dialog===current)dialog=null;previous?.isConnected&&previous.focus({preventScroll:true});show();};
  async function acknowledge({close=false}={}){
   if(social.user?.id!==owner||dialog!==current)return;
   if(saving){if(close)restore();return;}
   saving=true;done.disabled=true;
   if(close)restore();
   try{await social.api('achievement-notices',{method:'PATCH',data:{ids:[],podiumDays:batch.map(item=>item.day)}});
    if(social.user?.id===owner&&dialog===current)restore();
   }catch{if(dialog===current){current.querySelector('.achievement-notice-status').textContent='Couldn’t dismiss this yet. Try again.';done.disabled=false;saving=false;}}
  }
  done.onclick=()=>acknowledge();current.querySelector('.achievement-notice-close').onclick=()=>acknowledge({close:true});
  current.addEventListener('cancel',event=>{event.preventDefault();acknowledge({close:true});});
  current.showModal();done.focus({preventScroll:true});track('podium_xp_notice_shown',{award_count:batch.length});
 }
 function showPrize(){
  const award=prize,account=owner,previous=document.activeElement;
  const current=document.createElement('dialog');
  dialog=current;
  current.className='achievement-notice private-award';
  current.setAttribute('aria-labelledby','private-heading');
  current.setAttribute('aria-describedby','private-name');
  current.innerHTML='<p class="achievement-notice-eyebrow">Exclusive · 1 of 1</p><h2 id="private-heading"></h2><img alt=""><p id="private-name"></p><div class="achievement-notice-status" role="status"></div><div class="achievement-notice-actions"><button type="button" class="achievement-notice-done">Equip</button><button type="button" class="achievement-notice-view">Not now</button></div>';
  current.querySelector('h2').textContent=award.heading;
  current.querySelector('#private-name').textContent=award.name;
  current.querySelector('img').src=award.picture;
  const [equip,dismiss]=current.querySelectorAll('button');
  const active=()=>dialog===current&&social.user?.id===account;
  let saving=false;
  if(award.using){equip.hidden=true;dismiss.textContent='Done';}
  async function finish(use){
   if(saving||!active())return;
   saving=true;equip.disabled=dismiss.disabled=true;
   try{
    if(use&&!award.using){
     const updated=await social.api('avatar-store-equip',{method:'POST',data:{id:award.id,shiny:false,version:award.version}});
     if(!active())return;
     award.using=true;equip.hidden=true;dismiss.textContent='Done';
     window.dispatchEvent(new CustomEvent('gf-avatar-changed',{detail:updated}));
     if(!active())return;
    }
    await social.api('acknowledge-prize',{method:'POST',data:{}});
    if(!active())return;
    prize=null;current.close();current.remove();dialog=null;
    if(previous?.isConnected)previous.focus({preventScroll:true});
    show();
   }catch(error){
    if(!active())return;
    saving=false;equip.disabled=dismiss.disabled=false;
    current.querySelector('[role=status]').textContent=award.using?'Equipped. Try dismissing again.':error.message||'Try again.';
    if(!use){
     // Offline dismissal must never trap someone in a modal. Retry on a later visit.
     prize=null;current.close();current.remove();dialog=null;show();
    }
   }
  }
  equip.onclick=()=>finish(true);dismiss.onclick=()=>finish(false);
  current.oncancel=e=>{e.preventDefault();finish(false);};
  document.body.append(current);current.showModal();(award.using?dismiss:equip).focus({preventScroll:true});
 }
 function show(){
  clearTimeout(timer);if((!prize&&!queued.length&&!podium.length)||dialog)return;if(social.user?.id!==owner){clear();return;}
  if(!eligible()){timer=setTimeout(show,700);return;}
  if(prize){showPrize();return;}
  if(podium.length){showPodium();return;}
  const batch=queued;queued=[];const single=batch.length===1,exclusive=batch.find(a=>a.exclusive),globalOnly=batch.every(a=>a.group==='global'),previous=document.activeElement;
  dialog=document.createElement('dialog');dialog.className='achievement-notice';dialog.setAttribute('aria-labelledby','new-achievement-title');dialog.setAttribute('aria-describedby','new-achievement-description');
  dialog.innerHTML='<button type="button" class="achievement-notice-close" aria-label="Close achievement notice">×</button><div class="achievement-notice-art" aria-hidden="true">'+awards.badge(single?batch[0]:exclusive||null,true)+'<span class="achievement-spark s1"></span><span class="achievement-spark s2"></span><span class="achievement-spark s3"></span><span class="achievement-spark s4"></span></div><p class="achievement-notice-eyebrow">'+(exclusive?(exclusive.noticeLabel||'First ever 60/60'):single?(awards.isHidden(batch[0].id)?'Hidden achievement unlocked':batch[0].tier?'Achievement leveled up':'Achievement unlocked'):batch.length+' achievement updates')+'</p><h2 id="new-achievement-title"></h2><p id="new-achievement-description"></p><div class="achievement-notice-list"></div><p class="achievement-notice-status" role="status"></p><div class="achievement-notice-actions"><button type="button" class="achievement-notice-done">Nice!</button><button type="button" class="achievement-notice-view">View achievements</button></div>';
  dialog.querySelector('h2').textContent=exclusive?exclusive.name:single?batch[0].name:globalOnly?'Leaderboard awards':'New achievements';dialog.querySelector('#new-achievement-description').textContent=exclusive?exclusive.description:single?batch[0].description:'Added to your achievements.';
  const list=dialog.querySelector('.achievement-notice-list');if(single||exclusive){const lead=exclusive||batch[0];dialog.querySelector('h2').insertAdjacentHTML('afterend',awards.rarityLabel(lead.id,lead.rarity,{earned:true}));if(!awards.isHidden(lead.id)){const p=document.createElement('p');p.textContent=lead.unlock;list.append(p);}if(exclusive&&batch.length>1){const rest=batch.filter(a=>a!==lead),p=document.createElement('p');p.className='achievement-notice-more';p.textContent='Also earned: '+rest.slice(0,2).map(a=>a.name).join(', ')+(rest.length>2?' and '+(rest.length-2)+' more':'');list.append(p);}}else{for(const a of batch.slice(0,3)){const row=document.createElement('p'),name=document.createElement('strong'),note=document.createElement('span');name.textContent=a.name;note.textContent=a.unlock;row.append(name);row.insertAdjacentHTML('beforeend',awards.rarityLabel(a.id,a.rarity,{earned:true}));if(!awards.isHidden(a.id))row.append(note);list.append(row);}if(batch.length>3){const more=document.createElement('p');more.className='achievement-notice-more';more.textContent='And '+(batch.length-3)+' more';list.append(more);}}
  document.body.append(dialog);const current=dialog;let saving=false,dismissed=false;
  async function acknowledge(view=false){
   if(saving||social.user?.id!==owner)return;saving=true;current.querySelectorAll('.achievement-notice-actions button').forEach(b=>b.disabled=true);
   try{await social.api('achievement-notices',{method:'PATCH',data:{ids:batch.flatMap(a=>a.ackIds||[a.id])}});if(social.user?.id!==owner){clear();return;}track('achievement_notice_acknowledged',{count:batch.length});current.close();current.remove();if(dialog===current)dialog=null;previous?.isConnected&&previous.focus({preventScroll:true});if(view&&!dismissed)location.assign('/profile/');else show();}
   catch{if(current.isConnected){current.querySelector('.achievement-notice-status').textContent='Couldn’t save that. Try again.';current.querySelectorAll('.achievement-notice-actions button').forEach(b=>b.disabled=false);}saving=false;}
  }
  current.querySelector('.achievement-notice-close').onclick=()=>{dismissed=true;current.close();current.remove();if(dialog===current)dialog=null;previous?.isConnected&&previous.focus({preventScroll:true});if(!saving)social.api('achievement-notices',{method:'PATCH',data:{ids:batch.flatMap(a=>a.ackIds||[a.id])}}).catch(()=>{});};
  current.querySelector('.achievement-notice-done').onclick=()=>acknowledge();current.querySelector('.achievement-notice-view').onclick=()=>acknowledge(true);current.addEventListener('cancel',event=>{event.preventDefault();acknowledge();});
  current.showModal();current.querySelector('.achievement-notice-done').focus({preventScroll:true});track('achievement_notice_shown',{count:batch.length,source:batch.every(a=>a.group==='avatars')?'avatar_collection':globalOnly?'final_standings':batch.every(a=>a.group==='friends')?'referrals':batch.every(a=>a.group==='extras')?'private_activity':'verified_scores'});
 }
 async function check({delay=400,force=false}={}){
  await social.ready;if(!social.user){clear();return;}if(inFlight){if(force)recheck=true;return;}if(dialog)return;if(!force&&Date.now()-lastCheck<60000)return;lastCheck=Date.now();const user=social.user.id;if(owner!==user)discovered.clear();owner=user;
  inFlight=(async()=>{try{const result=await social.api('achievements');if(social.user?.id!==user)return;
   discovered=new Set(awards.unlockIds(result).filter(awards.isHidden));
   window.dispatchEvent(new Event('gf-discoveries-ready'));
   prize=result.privatePrize?.picture?.startsWith('data:image/png;base64,')?result.privatePrize:null;podium=rewards(result.podiumRewards);queued=known(result.unseen).map(a=>({...a,rarity:result.rarity}));if(queued.length)window.dispatchEvent(new CustomEvent('gf-achievements-earned',{detail:queued}));if(prize||queued.length||podium.length){clearTimeout(timer);timer=setTimeout(show,delay);}}catch{/* Offline/service failures retry on the next visit or focus. */}finally{inFlight=null;if(recheck){recheck=false;check({delay:1400,force:true});}}})();return inFlight;
 }
 social.subscribe(event=>{if(event?.type==='result_saved'&&event.status==='accepted'||event?.type==='achievement_activity')check({delay:1400,force:true});else if(!event){clear();lastCheck=0;check({force:true});}else if(owner&&social.user?.id!==owner)clear();});
 window.addEventListener('gf-store-reward',()=>check({delay:650,force:true}));
 window.addEventListener('gf-avatar-pack-revealed',()=>check({delay:650,force:true}));
 window.addEventListener('focus',()=>check());window.addEventListener('online',()=>check({force:true}));window.addEventListener('pageshow',()=>check());
 check();
})();
