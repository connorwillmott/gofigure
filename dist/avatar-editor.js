/* Shared, optional picture editor. Drafts stay local until Save picture. */
(()=>{
 const avatars=window.GoFigureAvatars,social=window.GoFigureSocial;if(!avatars||!social?.enabled)return;
 let active=null;
 async function decode(file){
  if(typeof createImageBitmap==='function')try{return await createImageBitmap(file,{imageOrientation:'from-image'});}catch{}
  return new Promise((resolve,reject)=>{const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{URL.revokeObjectURL(url);resolve(img);};img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('image_decode'));};img.src=url;});
 }

 async function open(){
  if(active){active.focus();return;}await social.ready;if(!social.user)return;
  const owner=social.user.id,previous=document.activeElement,d=document.createElement('dialog');active=d;d.className='avatar-editor';d.setAttribute('aria-labelledby','avatar-title');
  d.innerHTML='<header><h2 id="avatar-title">Your picture</h2><button type="button" class="avatar-close" aria-label="Close picture editor">×</button></header><div class="avatar-editor-body"><div class="avatar-current"><div data-current></div><div><button type="button" class="avatar-upload">Upload photo</button><p class="avatar-subtext" aria-live="polite">Shown with your name</p></div></div><input type="file" accept="image/jpeg,image/png,image/webp" hidden><div class="avatar-crop" hidden><canvas width="256" height="256" tabindex="0" aria-label="Photo crop. Drag or use arrow keys to position"></canvas><label>Zoom<input type="range" aria-label="Photo zoom" min="1" max="3" step="0.01" value="1"></label></div><p class="avatar-grid-title">Or pick one</p><div class="avatar-grid"></div><p class="avatar-status" role="status" aria-live="polite">Loading your picture…</p></div><footer><button type="button" class="avatar-cancel">Cancel</button><button type="button" class="avatar-save" disabled>Save picture</button></footer>';
  let settings=null,choice=null,image=null,zoom=1,x=0,y=0,saving=false,fileSequence=0,drag=null;
  const note=d.querySelector('[role=status]'),save=d.querySelector('.avatar-save'),crop=d.querySelector('.avatar-crop'),canvas=d.querySelector('canvas'),ctx=canvas.getContext('2d'),slider=d.querySelector('[type=range]'),current=d.querySelector('[data-current]'),grid=d.querySelector('.avatar-grid');
  const close=()=>{if(saving)return;fileSequence++;d.close();d.remove();active=null;image?.close?.();if(previous?.isConnected)previous.focus({preventScroll:true});};
  d.querySelector('.avatar-close').onclick=d.querySelector('.avatar-cancel').onclick=close;
  d.addEventListener('cancel',e=>{e.preventDefault();close();});let outside=false;
  const isOutside=e=>{const r=d.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
  d.addEventListener('pointerdown',e=>outside=e.target===d&&isOutside(e));d.addEventListener('click',e=>{if(outside&&e.target===d&&isOutside(e))close();outside=false;});
  const mark=()=>{grid.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(choice?.kind===b.dataset.kind&&(choice.kind==='initials'||choice.id===b.dataset.id&&!!choice.shiny===(b.dataset.shiny==='true')))));};
  function preview(){if(choice.kind==='photo'&&image)return;d.querySelector('.avatar-subtext').textContent=avatars.caption(choice)||'Shown with your name';current.innerHTML=avatars.render(choice,settings.name);avatars.bind(current);mark();}
  function draw(){
   if(!image)return;const scale=Math.max(256/image.width,256/image.height)*zoom,w=image.width*scale,h=image.height*scale;
   x=Math.max(-(w-256)/2,Math.min((w-256)/2,x));y=Math.max(-(h-256)/2,Math.min((h-256)/2,y));
   ctx.fillStyle='#fff8e7';ctx.fillRect(0,0,256,256);ctx.drawImage(image,(256-w)/2+x,(256-h)/2+y,w,h);
   d.querySelector('.avatar-subtext').textContent='Photo';current.innerHTML='<span class="gf-avatar"><img alt="" src="'+canvas.toDataURL('image/jpeg',.85)+'"></span>';mark();
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:x,startY:y};};
  canvas.onpointermove=e=>{if(!drag||e.pointerId!==drag.id)return;const scale=256/canvas.getBoundingClientRect().width;x=drag.startX+(e.clientX-drag.x)*scale;y=drag.startY+(e.clientY-drag.y)*scale;draw();};
  canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
  canvas.onkeydown=e=>{const move={ArrowLeft:[-4,0],ArrowRight:[4,0],ArrowUp:[0,-4],ArrowDown:[0,4]}[e.key];if(move){e.preventDefault();x+=move[0];y+=move[1];draw();}};
  slider.oninput=()=>{zoom=Number(slider.value);draw();};
  d.querySelector('.avatar-upload').onclick=()=>{if(settings&&!saving)d.querySelector('[type=file]').click();};
  d.querySelector('[type=file]').onchange=async e=>{
   const file=e.target.files?.[0],seq=++fileSequence;e.target.value='';if(!file)return;
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024){note.textContent='Choose a JPEG, PNG or WebP under 8 MB.';return;}
   note.textContent='Opening photo…';save.disabled=true;
   try{const img=await decode(file);
    if(seq!==fileSequence||!d.isConnected){img.close();return;}if(!img.width||!img.height)throw Error();image?.close?.();image=img;zoom=1;x=y=0;slider.value='1';choice={kind:'photo'};crop.hidden=false;draw();save.disabled=false;note.textContent='Drag to position. Use zoom to crop.';
   }catch{if(seq===fileSequence&&d.isConnected){note.textContent='Couldn’t open that photo. Try another.';save.disabled=!settings;}}
  };
  // Decode honors orientation. Canvas exports pixels without source metadata.
  document.body.append(d);d.showModal();
  try{settings=await social.api('avatar');if(!d.isConnected||social.user?.id!==owner){close();return;}choice=settings.avatar;preview();
   const options=[{id:'',name:'Initials',kind:'initials'},...avatars.presets.map(p=>({...p,kind:'preset'}))];
   function add(item){const b=document.createElement('button');b.type='button';b.dataset.kind=item.kind;b.dataset.id=item.id;b.dataset.shiny=String(!!item.shiny);b.setAttribute('aria-label',item.name+(item.shiny?' · Shiny':''));b.innerHTML=avatars.render(item,settings.name);
    const label=document.createElement('span');label.textContent=item.name;b.append(label);
    if(item.kind==='preset'){
     const tier=document.createElement('small');tier.textContent=(item.tier||'Free')+(item.shiny?' · Shiny':'');
     b.setAttribute('aria-description',item.tier||'Free');b.append(tier);
    }
    b.onclick=()=>{fileSequence++;choice={kind:item.kind,...item.kind==='preset'&&{id:item.id,...(item.prize?{prize:item.prize}:{}),...(item.shiny?{shiny:true}:{})}};crop.hidden=true;preview();note.textContent='';save.disabled=false;};grid.append(b);}
   for(const item of options)add(item);mark();save.disabled=false;note.textContent='';
   if(window.GoFigureSocialConfig?.avatarStoreEnabled){
    const link=document.createElement('a');link.href='/profile/store/#collection';link.className='avatar-store-collection-link';link.textContent='Your collection →';grid.before(link);
    social.api('avatar-store').then(store=>{if(!d.isConnected||social.user?.id!==owner)return;
     const special=avatars.gift(store.privateGift);
     if(special&&store.gifts?.includes(special.id))add({...special,prize:special,kind:'preset'});
     for(const item of avatars.gifts)if(store.gifts?.includes(item.id))add({...item,kind:'preset'});
     for(const owned of store.owned){const item=avatars.packPresets.find(p=>p.id===owned.id);if(!item)continue;add({...item,kind:'preset'});if(owned.shiny)add({...item,kind:'preset',shiny:true});}mark();
    }).catch(()=>{/* Free pictures and uploads stay usable if the store is unavailable. */});
   }
  }catch{if(d.isConnected)note.textContent='Couldn’t load your picture. Close this and try again.';}
  save.onclick=async()=>{
   if(!settings||!choice||saving)return;if(social.user?.id!==owner){note.textContent='Your account changed. Close this and try again.';return;}
   const payload={kind:choice.kind,version:settings.version,...choice.kind==='preset'&&{id:choice.id}};
   if(choice.kind==='photo'){if(!image){close();return;}payload.jpeg=canvas.toDataURL('image/jpeg',.85).split(',')[1];}
   saving=true;d.querySelectorAll('button,input').forEach(b=>b.disabled=true);note.textContent='Saving…';
   try{const packed=choice.kind==='preset'&&avatars.lookup(choice)?.tier&&window.GoFigureSocialConfig?.avatarStoreEnabled;
    const result=await social.api(packed?'avatar-store-equip':'avatar',{method:'POST',data:packed?{id:choice.id,shiny:!!choice.shiny,version:settings.version}:payload});saving=false;close();if(social.user?.id===owner)window.dispatchEvent(new CustomEvent('gf-avatar-changed',{detail:result}));}
   catch(e){saving=false;d.querySelectorAll('button,input').forEach(b=>b.disabled=false);note.textContent=e.message||'Couldn’t save. Try again.';}
  };
 }
 window.GoFigureAvatarEditor={open};
})();

/* A quiet, once-per-account introduction after the daily scored set. */
(()=>{
 const social=window.GoFigureSocial;if(!social?.enabled||!window.GoFigureAvatars||!window.GoFigureAvatarEditor)return;
 const LAUNCH='2026-12-15',checked=new Set();let context=null,timer=0,inFlight=false,dialog=null,claimedFor=null;
 const marker=id=>'gf-picture-notice-v1:'+id;
 const read=id=>{try{return localStorage.getItem(marker(id))==='shown';}catch{return false;}};
 const remember=id=>{try{localStorage.setItem(marker(id),'shown');}catch{}};
 const track=(event,extra={})=>window.GoFigureAnalytics?.track(event,extra);
 function blocked(){
  if(document.hidden||document.querySelector('dialog[open],.leaderboard-expanded,.leaderboard-score-toggle[aria-expanded=true]')||window.GoFigureAchievementNotices?.busy)return true;
  for(const host of document.querySelectorAll('.leaderboard-component'))if(host.shadowRoot?.querySelector('dialog[open]'))return true;
  let focused=document.activeElement;while(focused?.shadowRoot?.activeElement)focused=focused.shadowRoot.activeElement;
  return !!focused?.matches('input,textarea,select,[contenteditable]:not([contenteditable=false])');
 }
 function current(){
  const date=window.GoFigureGames?.pacificDate();return !window.GoFigureSocialConfig?.avatarStoreEnabled&&context?.complete&&!context.checking&&context.date===date&&date>=LAUNCH&&social.user?.id&&!window.GoFigureUrlContext?.reviewMode&&
   (document.body.classList.contains('day-complete')||!!document.querySelector('#game .results'));
 }
 function schedule(delay=1800){clearTimeout(timer);if(current()&&!dialog)timer=setTimeout(show,delay);}
 function dismiss(action='later',restore=true){
  const d=dialog;if(!d)return;dialog=null;d.close();d.remove();track('profile_picture_notice_action',{action});
  if(restore&&d.previousFocus?.isConnected)d.previousFocus.focus({preventScroll:true});
 }
 async function show(){
  clearTimeout(timer);if(!current()||dialog)return;const owner=social.user.id;
  if(read(owner))return;
  if(blocked()){schedule(700);return;}
  if(inFlight)return;const key=owner+':'+context.date;
  inFlight=true;
  try{
   if(claimedFor!==owner){
    if(checked.has(key))return;
    const state=await social.api('avatar-notice');if(social.user?.id!==owner||!current()||read(owner))return;
    if(!state.eligible){checked.add(key);return;}
    if(blocked()){schedule(700);return;}
    const claim=await social.api('avatar-notice',{method:'POST',data:{}});
    if(!claim.claimed){checked.add(key);return;}claimedFor=owner;
   }
   if(social.user?.id!==owner||!current()||read(owner))return;
   if(blocked()){schedule(700);return;}
   const previous=document.activeElement,d=document.createElement('dialog');dialog=d;d.previousFocus=previous;d.noticeOwner=owner;d.className='picture-announcement';d.setAttribute('aria-labelledby','picture-notice-title');d.setAttribute('aria-describedby','picture-notice-copy');
   d.innerHTML='<div class="notice-top"><span class="new-label">New!</span><button type="button" class="notice-close" aria-label="Close picture announcement">×</button></div><h2 id="picture-notice-title" tabindex="-1">Add your picture</h2><p id="picture-notice-copy">Upload a photo or pick an avatar for the leaderboard.</p><div class="notice-avatars" aria-hidden="true">'+['good-egg','top-banana','coffee-break'].map(id=>window.GoFigureAvatars.render({kind:'preset',id},'')).join('')+'</div><p class="notice-path">Find it any time under <strong>Achievements → your picture</strong>.</p><div class="notice-actions"><button type="button" class="notice-primary">Choose picture</button><button type="button" class="notice-later">Not now</button></div>';
   d.querySelector('.notice-close').onclick=()=>dismiss('close');d.querySelector('.notice-later').onclick=()=>dismiss('later');
   d.querySelector('.notice-primary').onclick=()=>{dismiss('choose');window.GoFigureAvatarEditor?.open();};
   d.addEventListener('cancel',e=>{e.preventDefault();dismiss('close');});let outside=false;
   const isOutside=e=>{const r=d.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
   d.addEventListener('pointerdown',e=>outside=e.target===d&&isOutside(e));d.addEventListener('click',e=>{if(outside&&e.target===d&&isOutside(e))dismiss('close');outside=false;});
   document.body.append(d);d.showModal();remember(owner);checked.add(key);d.querySelector('h2').focus({preventScroll:true});track('profile_picture_notice_shown',{from:document.querySelector('#game .results')?'scorecard':'home'});
  }catch{/* Optional announcement never interrupts a game when offline. */}
  finally{inFlight=false;}
 }
 function consider(value){window.GoFigureAvatarStoreNotice?.consider(value);context=value;clearTimeout(timer);if(!current()){if(dialog)dismiss('context_changed',false);return;}schedule();}
 window.GoFigureAvatarNotice={consider};
 social.subscribe?.(event=>{if(dialog&&social.user?.id!==dialog.noticeOwner)dismiss('account_changed',false);if(!event){checked.clear();if(claimedFor!==social.user?.id)claimedFor=null;}if(context)schedule();});
 window.addEventListener('gf-avatar-changed',()=>{if(social.user)remember(social.user.id);claimedFor=null;if(dialog)dismiss('picture_changed',false);});
 window.addEventListener('online',()=>{checked.clear();if(context)schedule();});window.addEventListener('pageshow',()=>{if(context)schedule();});window.addEventListener('focus',()=>{if(context)schedule();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&context)schedule();});
})();

/* Store introduction: once per account, after the home/scorecard has settled. */
(()=>{
 const social=window.GoFigureSocial,av=window.GoFigureAvatars;if(!social?.enabled||!av)return;
 const key=id=>'gf-avatar-store-notice-v1:'+id,checked=new Set();let context=null,dialog=null,timer=0,inFlight=false,claimedFor=null;
 const seen=id=>{try{return ['shown','visited'].includes(localStorage.getItem(key(id)));}catch{return false;}};
 const remember=(id,value='shown')=>{try{localStorage.setItem(key(id),value);}catch{}};
 const track=(name,props={})=>window.GoFigureAnalytics?.track(name,props);
 function current(){return window.GoFigureSocialConfig?.avatarStoreEnabled&&social.user?.id&&!social.identityUncertain&&!window.GoFigureUrlContext?.reviewMode&&context&&!context.checking&&context.date===window.GoFigureGames?.pacificDate()&&
  (!!document.querySelector('#daily-games[aria-busy="false"]')||!!document.querySelector('#game .results'));}
 function blocked(){
  if(document.hidden||document.querySelector('dialog[open],.leaderboard-expanded,.leaderboard-score-toggle[aria-expanded=true]')||window.GoFigureAchievementNotices?.busy)return true;
  for(const host of document.querySelectorAll('.leaderboard-component'))if(host.shadowRoot?.querySelector('dialog[open]'))return true;
  let active=document.activeElement;while(active?.shadowRoot?.activeElement)active=active.shadowRoot.activeElement;
  return !!active?.matches('input,textarea,select,[contenteditable]:not([contenteditable=false])');
 }
 function dismiss(action='later',restore=true){const d=dialog;if(!d)return;dialog=null;d.close();d.remove();if(restore&&d.previousFocus?.isConnected)d.previousFocus.focus({preventScroll:true});track('avatar_store_notice_action',{action});}
 function schedule(delay=1800){clearTimeout(timer);if(current()&&!dialog&&!seen(social.user.id))timer=setTimeout(show,delay);}
 async function show(){
  clearTimeout(timer);if(!current()||dialog||inFlight)return;const owner=social.user.id;if(seen(owner))return;
  if(blocked()){schedule(700);return;}inFlight=true;
  try{
   if(claimedFor!==owner){
    if(checked.has(owner))return;
    const state=await social.api('avatar-store-notice');if(social.user?.id!==owner||!current()||seen(owner))return;
    if(!state.eligible){checked.add(owner);if(state.visited||state.shown)remember(owner,state.visited?'visited':'shown');return;}
    if(blocked()){schedule(700);return;}
    const claim=await social.api('avatar-store-notice',{method:'POST',data:{}});
    if(social.user?.id!==owner)return;
    if(!claim.claimed){checked.add(owner);if(claim.visited||claim.shown)remember(owner,claim.visited?'visited':'shown');return;}claimedFor=owner;
   }
   if(social.user?.id!==owner||!current()||seen(owner))return;
   if(blocked()){schedule(700);return;}
   const d=document.createElement('dialog');dialog=d;d.noticeOwner=owner;d.previousFocus=document.activeElement;d.className='picture-announcement store-announcement';d.setAttribute('aria-labelledby','store-notice-title');d.setAttribute('aria-describedby','store-notice-copy');
   d.innerHTML='<div class="notice-top"><span class="new-label">New!</span><button type="button" class="notice-close" aria-label="Close store announcement">×</button></div><h2 id="store-notice-title" tabindex="-1">Meet the avatar store</h2><div id="store-notice-copy"><p>Over 40 new avatars, plus a chance of a shiny!</p><p>Spend XP earned by playing to open packs.</p></div><div class="notice-avatars" aria-hidden="true">'+[{id:'leap-year'},{id:'snappy'},{id:'disco-otter',shiny:true}].map(item=>'<span>'+av.render({kind:'preset',...item},'')+(item.shiny?'<small>✦ Shiny</small>':'')+'</span>').join('')+'</div><div class="notice-actions"><a class="notice-primary" href="/profile/store/">Visit store</a><button type="button" class="notice-later">Not now</button></div>';
   d.querySelector('.notice-close').onclick=()=>dismiss('close');d.querySelector('.notice-later').onclick=()=>dismiss('later');d.querySelector('.notice-primary').onclick=()=>dismiss('visit',false);
   d.addEventListener('cancel',e=>{e.preventDefault();dismiss('close');});let outside=false;
   const isOutside=e=>{const r=d.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
   d.addEventListener('pointerdown',e=>outside=e.target===d&&isOutside(e));d.addEventListener('click',e=>{if(outside&&e.target===d&&isOutside(e))dismiss('close');outside=false;});
   document.body.append(d);d.showModal();remember(owner);checked.add(owner);d.querySelector('h2').focus({preventScroll:true});track('avatar_store_notice_shown',{from:document.querySelector('#game .results')?'scorecard':'home'});
  }catch{/* Optional announcement never blocks scores, navigation or play. */}
  finally{inFlight=false;}
 }
 window.GoFigureAvatarStoreNotice={consider(value){context=value;if(!current()){clearTimeout(timer);if(dialog)dismiss('context_changed',false);return;}schedule();}};
 social.subscribe?.(event=>{if(dialog&&social.user?.id!==dialog.noticeOwner)dismiss('account_changed',false);if(!event){checked.clear();if(claimedFor!==social.user?.id)claimedFor=null;}schedule();});
 window.addEventListener('storage',e=>{if(e.key===key(social.user?.id)&&['visited','shown'].includes(e.newValue)){clearTimeout(timer);dismiss('seen_in_another_tab',false);}});
 window.addEventListener('online',()=>{checked.clear();schedule();});window.addEventListener('pageshow',()=>schedule());window.addEventListener('focus',()=>schedule());document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule();});
})();
