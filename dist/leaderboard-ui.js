/* Shared compact preview and in-page expanded leaderboard. */
(()=>{
 const social=window.GoFigureSocial;if(!social?.enabled)return;
 const state=window.GoFigureLeaderboardState, mounts=new Map(),globalCache=new Map(),seenPreviews=new Set();let active=null,moduleReady,authDialog;
 const names={all:'All games',country:'World',pop:'Pop Culture',history:'History',nature:'Nature & Science',nfl:'NFL',mlb:'MLB'};
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function globalScores(game='all',day='today'){
  const key=[social.user?.id||'guest',window.GoFigureGames?.pacificDate()||new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),game,day].join(':'),saved=globalCache.get(key);
  if(saved&&Date.now()-saved.at<10000)return saved.promise;
  const promise=social.worldLeaderboard(game,day);globalCache.set(key,{at:Date.now(),promise});promise.catch(()=>{if(globalCache.get(key)?.promise===promise)globalCache.delete(key);});return promise;
 }
 const pastPrivate=detail=>window.GoFigureGames?.isPastPrivateResult?.(detail,social);
 social.subscribe(detail=>{if(!pastPrivate(detail))globalCache.clear();});
 // A loaded preview is not an impression until its first row is actually seen.
 // Deduplicate each view context for this page, including in-place refreshes.
 function watchPreview(host,body,selection,{content='scores',rows=0}={}){
  const config=mounts.get(host);config.stopExposure?.();
  if(!window.IntersectionObserver)return;
  const target=body.querySelector('tbody>tr')||body.querySelector('.leaderboard-note');if(!target)return;
  const date=state.date(),owner=social.user?.id||null,request=config.request;
  const properties={from:config.from,scope:selection.scope,game:selection.game,period:selection.scope==='world'?'day':selection.period,date,leaderboard_date:selection.scope==='world'?state.date(selection.globalDay):date,auth_state:social.identityUncertain?'uncertain':owner?'signed_in':'signed_out',content,rows_shown:rows,visible_ms:1000};
  const {rows_shown,visible_ms,...context}=properties,key=JSON.stringify([owner,context]);if(seenPreviews.has(key))return;
  let timer,visibleSince=null,intersecting=false,stopped=false;
  const stop=()=>{stopped=true;clearInterval(timer);observer.disconnect();document.removeEventListener('visibilitychange',observeVisibility);};
  const check=()=>{
   const rect=target.getBoundingClientRect(),viewport=window.visualViewport;
   const top=viewport?.offsetTop||0,left=viewport?.offsetLeft||0;
   const height=Math.min(rect.bottom,top+(viewport?.height||innerHeight))-Math.max(rect.top,top);
   const width=Math.min(rect.right,left+(viewport?.width||innerWidth))-Math.max(rect.left,left);
   const visible=!document.hidden&&intersecting&&host.isConnected&&target.isConnected&&rect.width>0&&rect.height>0&&width*height>=rect.width*rect.height*.5&&width>0&&height>0&&!body.inert&&!host.hasAttribute('aria-busy')&&active?.host!==host&&!document.querySelector('dialog[open]');
   if(!visible){visibleSince=null;return;}
   const now=performance.now();if(visibleSince===null)visibleSince=now;
   if(now-visibleSince<1000)return;
   if(config.request!==request||owner!==(social.user?.id||null)||state.date()!==date){stop();return;}
   seenPreviews.add(key);stop();window.GoFigureAnalytics?.track('leaderboard_preview_viewed',properties);
  };
  const observeVisibility=()=>{clearInterval(timer);visibleSince=null;if(!stopped&&intersecting&&!document.hidden){check();if(!stopped)timer=setInterval(check,100);}};
  const observer=new IntersectionObserver(entries=>{intersecting=entries.some(entry=>entry.target===target&&entry.isIntersecting&&entry.intersectionRatio>=.5);observeVisibility();},{threshold:[0,.5]});
  config.stopExposure=stop;document.addEventListener('visibilitychange',observeVisibility);observer.observe(target);
 }
 async function loadModule(){
  if(!moduleReady)moduleReady=Promise.all([fetch('/friends/').then(r=>{if(!r.ok)throw Error('Could not load leaderboard.');return r.text();}),new Promise((resolve,reject)=>{if(window.GoFigureFriends)return resolve();const script=document.createElement('script');script.src='/friends/friends.js?v=home-header-1';script.onload=resolve;script.onerror=()=>reject(Error('Could not load leaderboard.'));document.head.append(script);})]).catch(error=>{moduleReady=null;throw error;});
  return moduleReady;
 }
 function close(){
  if(!active)return;const previous=active;previous.stopWatching?.();active=null;previous.host.classList.remove('is-expanded');previous.panel.remove();
  if(previous.user!==(social.user?.id||null)||previous.accountChanged){location.reload();return;}
  if(!previous.opener?.isConnected||previous.host.contains(previous.opener))mounts.get(previous.host).restoreFocus=true;
  globalCache.clear();render(previous.host);
  window.dispatchEvent(new Event('gf-leaderboard-closed'));
  const focus=previous.opener?.isConnected?previous.opener:previous.host.querySelector('[data-open-board]');focus?.focus({preventScroll:true});
  window.scrollTo({top:previous.scrollY,behavior:'instant'});
 }
 // Start signed-in reads while the expanded panel assets load. The panel
 // still checks the profile before showing rows. Never race a score claim.
 function startPanelReads(selection,owner){
  if(!owner||social.identityUncertain||location.hash.includes('invite='))return;
  try{if(sessionStorage.getItem('gf-invite')||sessionStorage.getItem('gf-claim-finished')==='1')return;}catch{return;}
  const {scope,game,period,globalDay}=selection;
  // Both requests may finish before the panel mounts or after it closes.
  const load=async read=>{try{return {value:await read()};}catch(error){return {error};}};
  return {owner,date:window.GoFigureGames?.pacificDate(),
   profile:load(()=>social.api('profile')),
   scores:load(()=>scope==='world'?social.worldLeaderboard(game,globalDay):social.api('leaderboard',{query:{game,period}}))};
 }
 async function open({selected,game,globalDay,from='header',host,focusViewer=false,scrollBehavior='instant'}={}){
  const behavior=scrollBehavior==='smooth'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant';
  if(active){if(!selected&&!game&&!globalDay&&(active.host===host||!host)){active.panel.scrollIntoView({block:'start',behavior});active.panel.querySelector('h2').focus({preventScroll:true});return;}close();}
  if(selected||game||globalDay)state.save({...selected&&{scope:selected},...game&&{game},...globalDay&&{globalDay}});
  host=host||document.querySelector('#home-leaderboard');
  if(!host){host=document.querySelector('#inline-leaderboard');if(!host){host=document.createElement('section');host.id='inline-leaderboard';host.className='shell leaderboard-inline-host';(document.querySelector('.game-layout')||document.querySelector('main')).after(host);}if(!mounts.has(host))mount(host,{from});}
  const selection=state.read(),opener=document.activeElement,scrollY=window.scrollY;
  const config=mounts.get(host);config.stopExposure?.();config.request++;config.restoreFocus=false;host.removeAttribute('aria-busy');
  const panel=document.createElement('section');panel.className='leaderboard-expanded';panel.setAttribute('aria-label','Expanded leaderboard');panel.innerHTML='<header><h2 tabindex="-1">Leaderboard</h2><button type="button" aria-label="Collapse leaderboard">Collapse ↑</button></header><div class="leaderboard-component"><p role="status">Loading leaderboard…</p></div>';
  host.classList.add('is-expanded');host.append(panel);active={host,panel,opener,scrollY,user:social.user?.id||null,accountChanged:false};const current=active;
  // Loading starts shorter than the finished board. Align once it has its real
  // height, unless the user has already begun interacting or scrolling.
  const loadingIntent=new AbortController();current.stopWatching=()=>loadingIntent.abort();
  for(const type of ['pointerdown','keydown','wheel','touchmove'])window.addEventListener(type,()=>{current.interacted=true;},{capture:true,passive:true,signal:loadingIntent.signal});
  panel.querySelector('button').onclick=close;panel.addEventListener('keydown',event=>{if(event.key==='Escape'&&!panel.querySelector('.leaderboard-component')?.shadowRoot?.querySelector('dialog[open]'))close();});
  if(behavior==='instant')panel.scrollIntoView({block:'start',behavior});panel.querySelector('h2').focus({preventScroll:true});
  window.GoFigureAnalytics?.track('leaderboard_opened',{from,scope:selection.scope,game:selection.game,presentation:'inline'});
  try{
   const initialLoad=startPanelReads(selection,current.user);
   const [html]=await loadModule();if(active!==current)return;
   const parsed=new DOMParser().parseFromString(html,'text/html');parsed.querySelectorAll('script').forEach(node=>node.remove());
   const root=panel.querySelector('.leaderboard-component').attachShadow({mode:'open'});
   root.innerHTML='<link rel="stylesheet" href="/game-menu.css?v=home-header-1"><link rel="stylesheet" href="/friends/friends.css?v=google-sign-in-1"><link rel="stylesheet" href="/achievements.css?v=achievement-rarity-2"><link rel="stylesheet" href="/players.css?v=achievement-rarity-2"><link rel="stylesheet" href="/avatars.css?v=store-2"><style>:host{display:block} .friends-inline-body{background:var(--paper);color:var(--ink);font:500 16px/1.4 "Avenir Next","Helvetica Neue",Arial,sans-serif}.friends-inline-body .friends-shell{padding-bottom:0}.friends-inline-body .friends-panel{padding:6px 0 12px}.friends-inline-body .friends-heading{right:0;top:5px}.friends-inline-body .friends-note{margin-inline:0}.friends-inline-body .hub-mast{display:none}</style><div class="friends-inline-body game-hub friends-embedded">'+parsed.body.innerHTML+'</div>';
   await Promise.all([...root.querySelectorAll('link[rel=stylesheet]')].map(link=>new Promise(resolve=>{if(link.sheet)return resolve();link.addEventListener('load',resolve,{once:true});link.addEventListener('error',resolve,{once:true});})));if(active!==current)return;
   await window.GoFigureFriends.mount({root,query:new URLSearchParams({embedded:'1',scope:selection.scope,game:selection.game,period:selection.period,globalDay:selection.globalDay}).toString(),inline:true,initialLoad,scoreExpanded:config.scores,onClose:close,onAccountChange:()=>{if(active===current)current.accountChanged=true;}});
   if(active===current&&!current.interacted){
    const mine=focusViewer&&root.querySelector('tr.mine'),heading=panel.querySelector('h2');
    if(behavior==='smooth'){
     // Wait for the real board height, then make one continuous scroll. Loading
     // and focus must not jump ahead of it or override a user's own scrolling.
     const top=window.scrollY+panel.getBoundingClientRect().top,height=window.visualViewport?.height||innerHeight,bounds=mine?.getBoundingClientRect();
     const target=bounds&&window.scrollY+bounds.bottom-top>height-24?window.scrollY+bounds.top-(height-bounds.height)/2:top;
     window.scrollTo({top:Math.max(0,target),behavior});
     if(mine)mine.tabIndex=-1;(mine||heading).focus({preventScroll:true});
    }else if(mine){panel.scrollIntoView({block:'start',behavior});mine.tabIndex=-1;const bounds=mine.getBoundingClientRect(),height=window.visualViewport?.height||innerHeight;if(bounds.bottom>height-24||bounds.top<0)mine.scrollIntoView({block:'center',behavior});mine.focus({preventScroll:true});}else{panel.scrollIntoView({block:'start',behavior});heading.focus({preventScroll:true});}
   }
  }catch{if(active!==current)return;panel.querySelector('.leaderboard-component').innerHTML='<p role="status">Couldn’t load the leaderboard.</p><button type="button">Try again</button>';panel.querySelector('.leaderboard-component button').onclick=()=>{close();open({host,from,focusViewer,scrollBehavior});};if(behavior==='smooth'&&!current.interacted){panel.scrollIntoView({block:'start',behavior});panel.querySelector('h2').focus({preventScroll:true});}}finally{current.stopWatching();}
 }
 async function openSignIn({from='header',returnTo=location.pathname,context={}}={}){
  await social.ready;if(!social.enabled||social.identityUncertain)return;
  if(authDialog?.isConnected){authDialog.focus();return;}
  const opener=document.activeElement,initialUser=social.user?.id||null,dialog=document.createElement('dialog');authDialog=dialog;
  dialog.className='guest-auth-dialog';dialog.setAttribute('aria-label','Sign in or create an account');
  dialog.innerHTML='<header class="guest-auth-header"><span>Go Figure</span><button type="button" class="guest-auth-close" aria-label="Close sign-in">×</button></header><div class="guest-auth-component"><p class="guest-auth-loading" role="status">Loading sign-in…</p></div>';
  const viewport=window.visualViewport,fit=()=>{const height=viewport?.height||window.innerHeight;dialog.style.maxHeight=Math.max(160,height-24)+'px';dialog.style.top=((viewport?.offsetTop||0)+height/2)+'px';};
  const done=()=>{if(authDialog!==dialog)return;authDialog=null;viewport?.removeEventListener('resize',fit);viewport?.removeEventListener('scroll',fit);window.removeEventListener('resize',fit);document.body.classList.remove('guest-auth-open');dialog.remove();if(initialUser!==(social.user?.id||null)){location.reload();return;}if(opener?.isConnected)opener.focus({preventScroll:true});};
  const dismiss=()=>{if(dialog.open)dialog.close();};dialog.addEventListener('close',done,{once:true});dialog.querySelector('button').onclick=dismiss;
  let outside=false;const isOutside=e=>{const r=dialog.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};dialog.addEventListener('pointerdown',e=>{outside=e.target===dialog&&isOutside(e);});dialog.addEventListener('click',e=>{if(outside&&e.target===dialog&&isOutside(e))dismiss();outside=false;});
  document.body.append(dialog);document.body.classList.add('guest-auth-open');viewport?.addEventListener('resize',fit);viewport?.addEventListener('scroll',fit);window.addEventListener('resize',fit);fit();dialog.showModal();window.GoFigureAnalytics?.track('guest_sign_in_opened',{from,intent:context.intent||'signin'});
  try{
   const [html]=await loadModule();if(authDialog!==dialog)return;
   const parsed=new DOMParser().parseFromString(html,'text/html');parsed.querySelectorAll('script').forEach(n=>n.remove());
   const component=dialog.querySelector('.guest-auth-component'),root=component.attachShadow({mode:'open'});component.replaceChildren();
   root.innerHTML='<link rel="stylesheet" href="/friends/friends.css?v=google-sign-in-1"><style>:host{display:block;--ink:#2339bd;--paper:#fff8e7;--accent:#ffd34b}.friends-inline-body{background:var(--paper);color:var(--ink);font:500 16px/1.4 "Avenir Next","Helvetica Neue",Arial,sans-serif}.hub-mast,.friends-heading{display:none!important}.friends-inline-body .friends-shell{padding:20px 22px 14px;width:auto;max-width:none}.friends-panel{padding:0!important}.friends-shell h2{font-size:25px;margin:0 0 10px}.friends-shell p{font-size:15px}.friends-shell #friends-status:empty{display:none}.friends-panel form{max-width:none}.friends-panel button{border-radius:0}.auth-guest-exit{margin-top:14px}.auth-outcome-actions{display:flex;gap:16px;align-items:center;flex-wrap:wrap}.friends-shell .auth-status-copy{font-size:14px}.friends-inline-body [hidden]{display:none!important}a{color:inherit}@media(max-width:500px){.friends-inline-body .friends-shell{padding:18px}.friends-panel input{font-size:18px}.friends-shell h2{font-size:24px}}</style><div class="friends-inline-body friends-embedded">'+parsed.body.innerHTML+'</div>';
   await Promise.all([...root.querySelectorAll('link')].map(link=>new Promise(resolve=>{if(link.sheet)return resolve();link.onload=link.onerror=resolve;})));if(authDialog!==dialog)return;
   await window.GoFigureFriends.mount({root,inline:true,authOnly:true,authContext:context,returnTo,onClose:dismiss,onAuthenticated:()=>{}});
   if(authDialog===dialog)root.querySelector('#email')?.focus({preventScroll:true});
  }catch{if(authDialog!==dialog)return;const host=dialog.querySelector('.guest-auth-component');host.replaceChildren();const note=document.createElement('p'),retry=document.createElement('button'),exit=document.createElement('button');note.textContent='Couldn’t load sign-in. Your scores are still on this device.';note.className='guest-auth-loading';retry.type=exit.type='button';retry.textContent='Try again';exit.textContent='Play without an account';retry.onclick=()=>{dismiss();openSignIn({from,returnTo,context});};exit.onclick=dismiss;host.append(note,retry,exit);}
 }
 async function refresh(host,{cachedData}={}){
  const config=mounts.get(host);config?.stopExposure?.();if(!config||!host.isConnected){mounts.delete(host);return;}if(active?.host===host)return;
  const selection=state.read(),request=++config.request,{scope,game}=selection,period=scope==='world'?selection.globalDay:selection.period;
  host.setAttribute('aria-busy','true');const body=host.querySelector('[data-board-preview]'),oldHeight=body.getBoundingClientRect().height,moreFocused=!!document.activeElement?.matches('[data-more-board]');body.inert=true;body.setAttribute('aria-busy','true');if(!body.querySelector('table'))body.innerHTML=state.skeleton(5);
  try{
   await social.ready;if(config.request!==request)return;
   if(scope==='friends'&&!social.user){body.innerHTML='<p class="leaderboard-note">See how you stack up with friends.</p><button type="button" data-open-board>Compare with friends</button>';watchPreview(host,body,selection,{content:'sign_in'});return;}
   const data=cachedData||(scope==='world'?await globalScores(game,selection.globalDay):await social.api('leaderboard',{query:{game,period}}));if(!host.isConnected||config.request!==request)return;
   const focusedKey=body.contains(document.activeElement)?document.activeElement.dataset.scoreKey:null;
   const rows=data.rows||[],mine=rows.find(r=>r.isYou||(!!data.viewer&&r.id===data.viewer));let shown=config.showAll?[...rows]:rows.slice(0,5);if(mine&&!shown.includes(mine))shown.push(mine);config.lastData={data,owner:social.user?.id||null,selection:JSON.stringify(selection)};
   body.innerHTML=shown.length?'<table aria-label="'+(scope==='world'?'Global':'Friends')+' scores"><thead><tr><th>Rank</th><th>Player</th><th>Score</th></tr></thead><tbody id="'+esc((host.id||'preview')+'-rows')+'">'+shown.map((r,i)=>{const part=window.GoFigureLeaderboardScores.score(r,{possible:data.possible,prefix:host.id||'preview',index:i,enabled:game==='all',expanded:config.scores,view:window.GoFigureLeaderboardScores.viewKey(scope,game,period,data)});return '<tr class="'+((r.isYou||(!!data.viewer&&r.id===data.viewer))?'is-you':'')+'"><td>'+window.GoFigureLeaderboardScores.rank(r,{scope,day:selection.globalDay,data})+'</td><td><div class="leaderboard-player">'+(window.GoFigureAvatars?.render(r.avatar,r.name)||'')+'<div>'+(r.playerId?'<button type="button" class="player-link" data-player-id="'+esc(r.playerId)+'">'+esc(r.name)+'</button>':esc(r.name))+((r.isYou||(!!data.viewer&&r.id===data.viewer))?' <span>(you)</span>':'')+(r.experience?'<small class="player-level">'+esc(r.experience.xp.toLocaleString())+' XP</small>':'')+'</div></div></td><td>'+part.value+'<small>'+esc(r.played)+'/'+esc(data.available)+' played</small></td></tr>'+part.details;}).join('')+'</tbody></table>':'<p class="leaderboard-note">'+(scope==='world'?(selection.globalDay!=='today'?'No Global scores for this day.':'No Global scores yet today.'):'Invite friends to compare scores.')+'</p>';
   body.inert=false;if(config.dayChanging&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)body.animate?.([{opacity:.4},{opacity:1}],{duration:140,easing:'ease-out'});window.GoFigureAvatars?.bind(body);window.GoFigureLeaderboardScores.bind(body,config.scores);if(focusedKey)[...body.querySelectorAll('[data-score-key]')].find(b=>b.dataset.scoreKey===focusedKey)?.focus({preventScroll:true});
   const more=rows.length>shown.length||config.showAll&&rows.length>5;
   body.insertAdjacentHTML('beforeend','<div class="leaderboard-preview-actions">'+(more?'<button type="button" class="leaderboard-more" data-more-board aria-expanded="'+!!config.showAll+'" aria-controls="'+esc((host.id||'preview')+'-rows')+'">'+(config.showAll?'Show less':'Show more')+' <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>':scope==='friends'&&rows.length<=1?'<button type="button" class="leaderboard-more" data-open-board>Invite friends</button>':'<span></span>')+'<button type="button" class="leaderboard-options" data-open-board>Filters</button></div>'+(config.showAll&&scope==='world'&&data.totalPlayers>20?'<p class="leaderboard-limit">Top 20 · '+esc(data.totalPlayers)+' players</p>':''));
   if(moreFocused)body.querySelector('[data-more-board]')?.focus({preventScroll:true});
   if(config.moreChanging&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){config.moreMotion?.cancel();const height=body.getBoundingClientRect().height;body.style.overflow='hidden';const motion=body.animate?.([{height:oldHeight+'px'},{height:height+'px'}],{duration:180,easing:'cubic-bezier(.2,.7,.3,1)'});config.moreMotion=motion;motion?.finished.then(()=>{if(config.moreMotion===motion)body.style.overflow='';},()=>{if(config.moreMotion===motion)body.style.overflow='';});}
   config.moreChanging=false;
   watchPreview(host,body,selection,{content:shown.length?'scores':'empty',rows:shown.length});
  }catch{if(config.request===request)body.innerHTML='<p class="leaderboard-note" role="status">Couldn’t load scores.</p><button type="button" data-retry-board>Try again</button>';}
  finally{if(config.request===request){host.removeAttribute('aria-busy');body.inert=false;body.removeAttribute('aria-busy');body.classList.remove('is-changing-day');config.dayChanging=false;if(config.restoreFocus){config.restoreFocus=false;host.querySelector('[data-open-board],[data-retry-board]')?.focus({preventScroll:true});}}}
 }
 function render(host){
  const selection=state.read(),config=mounts.get(host);if(config?.selection&&['scope','game','period'].every(key=>config.selection[key]===selection[key])&&config.selection.globalDay!==selection.globalDay&&host.querySelector('[data-board-preview]')){config.dayChanging=true;config.selection=selection;host.querySelector('.leaderboard-day')?.replaceWith(new DOMParser().parseFromString(state.controls(selection.globalDay),'text/html').body.firstElementChild);host.querySelector('[data-board-preview]').classList.add('is-changing-day');state.showSkeleton(host.querySelector('[data-board-preview]'));refresh(host);return;}if(config)config.selection=selection;host.innerHTML='<div class="leaderboard-preview-heading"><h2>Leaderboard</h2><div class="leaderboard-scope" role="group" aria-label="Leaderboard"><button type="button" data-scope="friends" aria-pressed="'+(selection.scope==='friends')+'">Friends</button><button type="button" data-scope="world" aria-pressed="'+(selection.scope==='world')+'">Global</button></div></div><p class="leaderboard-context">'+names[selection.game]+' · '+(selection.scope==='world'?'Global':selection.period==='today'?'Today':'Last 7 days')+'</p>'+(selection.scope==='world'?state.controls(selection.globalDay):'')+'<div data-board-preview></div>';refresh(host);
 }
 function mount(host,{from='home',game='all'}={}){
  if(!host)return;mounts.set(host,{request:0,from,game,scores:new Set()});host.classList.add('leaderboard-preview');
  host.onclick=event=>{if(event.target.closest('.leaderboard-expanded'))return;const selected=event.target.closest('[data-scope]');if(selected)state.save({scope:selected.dataset.scope});else if(event.target.closest('[data-global-day]')){const control=event.target.closest('[data-global-day]'),day=control.dataset.globalDay,direction=control.dataset.dayDirection;state.save({globalDay:day});(host.querySelector('[data-day-direction="'+direction+'"]:not(:disabled)')||host.querySelector('.leaderboard-day-heading'))?.focus({preventScroll:true});window.GoFigureAnalytics?.track('leaderboard_day_selected',{day,presentation:'preview'});}else if(event.target.closest('[data-more-board]')){const config=mounts.get(host),cached=config.lastData;if(!cached||cached.owner!==(social.user?.id||null)||cached.selection!==JSON.stringify(state.read()))return;config.showAll=!config.showAll;config.moreChanging=true;refresh(host,{cachedData:cached.data});window.GoFigureAnalytics?.track('leaderboard_rows_toggled',{scope:state.read().scope,expanded:config.showAll,rows:cached.data.rows?.length||0});if(config.showAll)social.recordActivity?.('leaderboard-check');}else if(event.target.closest('[data-open-board]'))open({host,from});else if(event.target.closest('[data-retry-board]'))refresh(host);};render(host);
 }
 document.addEventListener('click',event=>{const a=event.target.closest('a[data-friends-link]');if(a&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey){event.preventDefault();open();}});
 window.addEventListener('gf-leaderboard-selection',()=>{for(const host of mounts.keys())if(active?.host!==host)render(host);});
 social.subscribe(detail=>{if(detail?.type==='result_saved'&&!pastPrivate(detail))for(const host of mounts.keys())refresh(host);});
 window.addEventListener('gf-avatar-changed',()=>{for(const host of mounts.keys())refresh(host);});
 window.addEventListener('gf-friend-requests-updated',()=>{for(const host of mounts.keys())refresh(host);});
 // Mount already starts the first request. Only a restored page skips mount.
 window.addEventListener('pageshow',event=>{
  if(event.persisted)for(const host of mounts.keys())refresh(host);
 });
 window.addEventListener('focus',()=>{if(!active)for(const host of mounts.keys())refresh(host);});
 let day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'}).format(new Date());setInterval(()=>{const next=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'}).format(new Date());if(next!==day&&!document.hidden){day=next;for(const host of mounts.keys())refresh(host);}},60000);
 window.GoFigureLeaderboardUI={mount,open,close,openSignIn,globalScores};const home=document.querySelector('#home-leaderboard');if(home)mount(home);
})();
