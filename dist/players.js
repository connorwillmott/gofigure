/* Player discovery, earned-only profiles and an explicit friend-request inbox. */
(()=>{
 const social=window.GoFigureSocial,awards=window.GoFigureAchievements;if(!social?.enabled||!awards||window.GoFigureUrlContext?.reviewMode)return;
 const valid=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let dialog=null,inbox=null,inboxError=false,lastRefresh=0,owner=null,refreshing=null,intentHandled=false;
 let ownXp=null,pendingXp=null,xpSequence=0;
 const tools=new Set(),bell='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 17h14l-2-3V9a5 5 0 0 0-10 0v5Zm5 3h4"/></svg>';
 const notify=()=>window.dispatchEvent(new Event('gf-friend-requests-updated'));
 function equipped(host,value){
  if(!host)return;
  const label=window.GoFigureAvatars?.caption?.(value);
  let line=host.querySelector('.avatar-equipped');
  if(!label){line?.remove();return;}
  if(!line){line=document.createElement('div');line.className='avatar-equipped';host.append(line);}
  if(!host.classList.contains('avatar-stack')){line.textContent='Avatar · '+label;return;}
  const av=window.GoFigureAvatars,preset=av.lookup(value);
  line.innerHTML='<span>'+esc(preset.name)+'</span>'+av.rarityBadge(preset)+
   (av.packPresets.includes(preset)&&value.shiny===true?'<small>✦ Shiny</small>':'');
 }
 function modal(title){
  dialog?.close();dialog?.remove();const previous=document.activeElement,d=document.createElement('dialog');dialog=d;d.className='player-network-dialog';d.setAttribute('aria-labelledby','player-dialog-title');
  d.innerHTML='<header class="player-dialog-heading"><h2 id="player-dialog-title">'+esc(title)+'</h2><button type="button" class="player-close" aria-label="Close player dialog">×</button></header><div class="player-dialog-body"><p role="status">Loading…</p></div>';
  const close=()=>{d.close();d.remove();if(dialog===d)dialog=null;previous?.isConnected&&previous.focus({preventScroll:true});};
  d.querySelector('.player-close').onclick=close;d.addEventListener('cancel',e=>{e.preventDefault();close();});d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
  document.body.append(d);d.showModal();d.querySelector('.player-close').focus({preventScroll:true});return {d,body:d.querySelector('.player-dialog-body'),close};
 }
 function signIn(body,intent){
  if(intent)try{sessionStorage.setItem('gf-player-intent',intent);}catch{}
  body.innerHTML='<p>Sign in to find players, add friends and view their achievements.</p><a class="player-action" href="/friends/">Sign in</a>';
 }
 function error(body,retry){body.innerHTML='<p role="status">Couldn’t load that. Try again.</p><button type="button">Try again</button>';body.querySelector('button').onclick=retry;}
 function updateCounts(){for(const root of tools){if(!root.isConnected){tools.delete(root);continue;}const n=inbox?.incoming?.length||0;const badge=root.querySelector('.player-request-count');badge.hidden=!n;badge.textContent=n>9?'9+':n;root.querySelector('[data-player-requests]').setAttribute('aria-label','Friend requests'+(n?', '+n+' pending':''));}window.GoFigureHomeHeader?.setRequests(inbox?.incoming?.length||0,social.user?.id);}
 async function refresh({force=false}={}){
  await social.ready;if(!social.user){inbox=null;owner=null;for(const root of tools)root.hidden=true;return;}
  if(refreshing){await refreshing;if(force||owner!==social.user?.id)return refresh({force:true});return;}if(!force&&Date.now()-lastRefresh<30000&&owner===social.user.id)return;lastRefresh=Date.now();const user=social.user.id;if(owner!==user)inbox=null;owner=user;
  refreshing=(async()=>{try{const data=await social.api('friend-inbox');if(social.user?.id!==user)return;inbox=data;inboxError=false;for(const root of tools)root.hidden=false;updateCounts();}catch{inboxError=true;/* Keep existing counts, but an opened inbox offers retry. */}finally{refreshing=null;}})();return refreshing;
 }
 function mountTools(host){if(!host||host.querySelector(':scope > .player-tools'))return;const nav=document.createElement('nav');nav.className='player-tools';nav.setAttribute('aria-label','Players and friend requests');nav.innerHTML='<button type="button" data-player-search>Find players</button><button type="button" data-player-requests>'+bell+'Requests <span class="player-request-count" hidden></span></button>';nav.hidden=!social.user;host.prepend(nav);tools.add(nav);nav.querySelector('[data-player-search]').onclick=openSearch;nav.querySelector('[data-player-requests]').onclick=openInbox;
  const surface=host.getRootNode(),account=surface.querySelector('#account-button'),heading=surface.querySelector('.friends-heading');
  if(account&&surface.querySelector('.friends-embedded')){const proxy=document.createElement('button');proxy.type='button';proxy.dataset.playerAccount='';proxy.textContent='Account';proxy.onclick=()=>account.click();nav.append(proxy);nav.classList.add('has-account');heading?.classList.add('account-in-tools');}
  updateCounts();}
 async function respond(id,decision){await social.api('friend-respond',{method:'POST',data:{id,decision}});await refresh({force:true});notify();}
 async function request(id){const result=await social.api('friend-request',{method:'POST',data:{id}});await refresh({force:true});notify();return result;}
 function profileStats(stats){
  if(!stats)return '';
  const names=Object.fromEntries((window.GoFigureGames?.definitions||[]).map(g=>[g.id,g.name])),number=v=>Number.isSafeInteger(v)&&v>=0?v:0;
  const favorite=(Array.isArray(stats.mostPlayed)?stats.mostPlayed:[]).filter(id=>names[id]).map(id=>names[id]).join(', ')||'—',best=Number.isInteger(stats.bestDayScore)&&stats.bestDayScore>=0&&stats.bestDayScore<=60?stats.bestDayScore+'/60':'—',streak=number(stats.longestStreak);
  const global=Number.isSafeInteger(stats.bestGlobalRank)&&stats.bestGlobalRank>0?'#'+stats.bestGlobalRank.toLocaleString():'—';
  const rows=[['Most played',favorite],['Best Global finish',global],['Best day',best],['Longest streak',streak.toLocaleString()+' '+(streak===1?'day':'days')],['Games played',number(stats.gamesPlayed).toLocaleString()],['Perfect scores',number(stats.perfectGames).toLocaleString()]];
  return '<section class="player-summary" aria-label="Player stats"><dl>'+rows.map(([label,value],i)=>'<div'+(!i?' class="player-summary-favorite"':'')+'><dt'+(label==='Best day'?' title="Best score after finishing all four scored games"':label==='Best Global finish'?' title="Best final daily rank across all games"':'')+'>'+label+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl></section>';
 }
 // A profile can open before the signed-in player's badge history arrives.
 function revealDiscovered(){
  if(!dialog?.isConnected)return;
  for(const line of dialog.querySelectorAll('.player-earned [data-hidden-unlock]')){
   const id=line.dataset.hiddenUnlock;
   if(window.GoFigureAchievementNotices?.hasDiscovered?.(id)){
    line.textContent=awards.lookup(id).unlock;
    delete line.dataset.hiddenUnlock;
   }
  }
 }
 window.addEventListener('gf-discoveries-ready',revealDiscovered);
 function publicBadge(a,profile){
  const hidden=awards.isHidden(a.id);
  const rule=hidden&&profile.relationship!=='self'
   ?'<small data-hidden-unlock="'+esc(a.id)+'"><em>Hidden achievement · Find it to unlock it</em></small>'
   :'<small>'+esc(a.unlock)+'</small>';
  return '<article'+(hidden?' class="is-hidden-achievement"':'')+'>'+awards.badge(a,true)+'<div><h4>'+esc(a.name)+'</h4>'+
   awards.rarityLabel(a.id,profile.achievementRarity,{earned:true})+'<p>'+esc(a.description)+'</p>'+rule+'</div></article>';
 }
 async function openPlayer(id){
  if(!valid(id))return;const {d,body}=modal('Player profile');await social.ready;if(!d.isConnected)return;if(!social.user){signIn(body,'player:'+id);return;}const user=social.user.id;
  try{const p=await social.api('player-profile',{query:{id}});if(!d.isConnected||social.user?.id!==user)return;
   const title=d.querySelector('h2');title.textContent=p.name;
   {const identity=document.createElement('div');identity.className='avatar-public-heading';identity.innerHTML='<figure class="avatar-stack">'+(window.GoFigureAvatars?.render(p.avatar,p.name,'avatar-profile')||'')+'</figure><div></div>';title.before(identity);identity.lastElementChild.append(title);const xp=document.createElement('p');xp.className='player-experience';xp.textContent='Level '+p.experience.level+' · '+p.experience.xp.toLocaleString()+' XP';identity.lastElementChild.append(xp);equipped(identity.firstElementChild,p.avatar);window.GoFigureAvatars?.bind(identity);}
   body.innerHTML='<div class="player-profile-actions"></div><p class="player-status" role="status"></p>'+profileStats(p.profileStats)+'<section class="player-earned"><h3>Achievements</h3></section>';
   window.GoFigureAvatars?.bind(body);const actions=body.querySelector('.player-profile-actions'),note=body.querySelector('.player-status');
   const button=(label,fn,quiet=false)=>{const b=document.createElement('button');b.type='button';b.textContent=label;if(quiet)b.className='player-quiet';b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){note.textContent=e.message;b.disabled=false;}};actions.append(b);};
   if(p.relationship==='self'){const a=document.createElement('a');a.href='/profile/';a.textContent='Your profile';actions.append(a);}
   else if(p.relationship==='friends')actions.textContent='Friends';
   else if(p.relationship==='incoming'){button('Accept request',async()=>{await respond(p.requestId,'accept');openPlayer(id);});button('Decline',async()=>{await respond(p.requestId,'decline');openPlayer(id);},true);}
   else if(p.relationship==='outgoing'){const status=document.createElement('span');status.className='player-relationship';status.textContent='Request sent';actions.append(status);button('Cancel request',async()=>{await respond(p.requestId,'cancel');openPlayer(id);},true);actions.lastElementChild.classList.add('player-text-action');}
   else button('Add friend',async()=>{await request(id);openPlayer(id);});
   const earned=body.querySelector('.player-earned');
   if(!p.sharing){earned.insertAdjacentHTML('beforeend','<p>Achievements are private.</p>');}
   else {
    const items=awards.sortByRarity((p.achievements||[]).map(id=>awards.lookup(id)).filter(Boolean),p.achievementRarity);
    earned.insertAdjacentHTML('beforeend',items.length?items.map(a=>publicBadge(a,p)).join(''):'<p>No achievements yet.</p>');
    revealDiscovered();
   }
  }catch{if(d.isConnected)error(body,()=>openPlayer(id));}
 }
 function openSearch(){const {d,body}=modal('Find players');if(!social.user){signIn(body,'search');return;}
  body.innerHTML='<form class="player-search-form"><input type="search" aria-label="Player name" placeholder="Search by name" maxlength="30" autocomplete="off"><button type="submit">Search</button></form><p class="player-status" role="status">Type at least 2 characters.</p><ul class="player-list"></ul>';
  const input=body.querySelector('input'),list=body.querySelector('ul'),note=body.querySelector('[role=status]');let timer,sequence=0;const user=social.user.id;
  async function search(){clearTimeout(timer);const current=++sequence,q=input.value.trim();list.replaceChildren();if(q.length<2){note.textContent='Type at least 2 characters.';return;}note.textContent='Searching…';try{const people=await social.api('player-search',{query:{q}});if(!d.isConnected||sequence!==current||social.user?.id!==user)return;note.textContent=people.length?'':'No players found.';
   for(const p of people){const li=document.createElement('li'),name=document.createElement('button'),add=document.createElement('button');name.className='player-link player-name';name.textContent=p.name;name.onclick=()=>openPlayer(p.playerId);add.textContent=p.relationship==='none'?'Add friend':p.relationship==='friends'?'Friends':p.relationship==='outgoing'?'Request sent':'View request';add.className='player-quiet';add.disabled=['friends','outgoing'].includes(p.relationship);add.onclick=async()=>{if(p.relationship==='incoming'){openPlayer(p.playerId);return;}add.disabled=true;try{await request(p.playerId);add.textContent='Request sent';}catch(e){note.textContent=e.message;add.disabled=false;}};li.append(name,add);list.append(li);}
  }catch{if(sequence===current)note.textContent='Couldn’t search. Try again.';}}
  input.oninput=()=>{sequence++;list.replaceChildren();clearTimeout(timer);timer=setTimeout(search,250);};body.querySelector('form').onsubmit=e=>{e.preventDefault();search();};input.focus();d.addEventListener('close',()=>{clearTimeout(timer);sequence++;});
 }
 async function openInbox(){const {d,body}=modal('Friend requests');await social.ready;if(!d.isConnected)return;if(!social.user){signIn(body,'requests');return;}const user=social.user.id;
  try{await refresh({force:true});if(!d.isConnected||social.user?.id!==user)return;if(!inbox||inboxError)throw Error();body.innerHTML='<div><button type="button" class="player-quiet" data-find>Find players</button></div><p role="status"></p><ul class="player-list incoming"></ul><details><summary>Sent requests</summary><ul class="player-list outgoing"></ul></details>';
   body.querySelector('[data-find]').onclick=openSearch;const note=body.querySelector('[role=status]');
   for(const [kind,items] of [['incoming',inbox.incoming],['outgoing',inbox.outgoing]]){const list=body.querySelector('.'+kind);if(!items?.length){const li=document.createElement('li');li.textContent=kind==='incoming'?'No new requests.':'No pending requests.';list.append(li);continue;}
    for(const r of items){const li=document.createElement('li'),name=document.createElement('button'),actions=document.createElement('span');name.className='player-link player-name';name.textContent=r.name;name.onclick=()=>openPlayer(r.playerId);actions.className='player-row-actions';for(const decision of kind==='incoming'?['accept','decline']:['cancel']){const b=document.createElement('button');b.textContent=decision[0].toUpperCase()+decision.slice(1);if(decision!=='accept')b.className='player-quiet';b.onclick=async()=>{for(const child of actions.children)child.disabled=true;try{await respond(r.id,decision);li.remove();note.textContent=decision==='accept'?'Friend added.':decision==='decline'?'Request declined.':'Request cancelled.';if(!list.children.length){const empty=document.createElement('li');empty.textContent=kind==='incoming'?'No new requests.':'No pending requests.';list.append(empty);}}catch(e){note.textContent=e.message;for(const child of actions.children)child.disabled=false;}};actions.append(b);}li.append(name,actions);list.append(li);}
   }
  }catch{if(d.isConnected)error(body,openInbox);}
 }
 async function mountOwn(host){
  if(!social.user||!host?.isConnected)return;const user=social.user.id;try{const settings=await social.api('player-settings');const p=await social.api('player-profile',{query:{id:settings.playerId}});if(!host.isConnected||social.user?.id!==user)return;
   const surface=host.getRootNode();const identity=surface.querySelector('.profile-identity>div');
   if(identity&&window.GoFigureAvatars){const wrapper=identity.parentElement;wrapper.classList.add('has-avatar');let button=wrapper.querySelector('.avatar-edit-button');if(!button){button=document.createElement('button');button.type='button';button.className='avatar-edit-button';button.setAttribute('aria-label','Change your picture');const stack=document.createElement('figure');stack.className='avatar-stack';stack.append(button);wrapper.prepend(stack);button.onclick=()=>window.GoFigureAvatarEditor?.open();}button.innerHTML=window.GoFigureAvatars.render(p.avatar,p.name,'avatar-profile');window.GoFigureAvatars.bind(wrapper);}
   if(identity&&!identity.querySelector('.player-experience')){const line=document.createElement('p');line.className='player-experience';line.textContent='Level '+p.experience.level+' · '+p.experience.xp.toLocaleString()+' XP';identity.append(line);}
   if(identity)equipped(identity.parentElement.querySelector('.avatar-stack'),p.avatar);
   if(identity&&window.GoFigureSocialConfig?.avatarStoreEnabled&&!surface.querySelector('.avatar-store-entry')){
    const link=document.createElement('a');link.className='avatar-store-entry';link.href='/profile/store/';link.innerHTML='<strong>Avatar store</strong><span>Open packs with XP <span aria-hidden="true">→</span></span>';identity.parentElement.after(link);
   }
   const privacy=()=>{const note=surface.querySelector('#achievement-content .achievement-private-note');if(note)note.textContent=settings.sharing?'Your earned badges are shared on your player profile. Progress stays private.':'Your badges are private. Share earned badges in Account settings.';};privacy();
   const account=surface.querySelector('#account-dialog');if(!account||account.querySelector('.player-settings'))return;const section=document.createElement('section');section.className='player-settings';section.innerHTML='<h3>Player profile</h3><div class="player-preference"><label><input type="checkbox" data-share><span>Show my earned badges</span></label><details class="player-preference-info"><summary aria-label="About sharing earned badges"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="7.5" stroke="currentColor" stroke-width="1.4"/><path d="M10 9v5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><circle cx="10" cy="6" r=".9" fill="currentColor"/></svg></summary><p>Includes hidden achievements. Progress stays private.</p></details></div><label><input type="checkbox" data-email><span>Email me about friend requests</span></label><p class="player-status" role="status"></p>';
   const form=account.querySelector('#profile-form');form.after(section);if(window.GoFigureAvatars){const control=document.createElement('div');control.className='avatar-account-control';control.innerHTML=window.GoFigureAvatars.render(p.avatar,p.name)+'<button type="button">Change picture</button>';control.querySelector('button').onclick=()=>window.GoFigureAvatarEditor?.open();equipped(control,p.avatar);form.prepend(control);window.GoFigureAvatars.bind(control);}const info=section.querySelector('.player-preference-info');
   account.addEventListener('close',()=>{info.open=false;});account.addEventListener('click',e=>{if(!info.contains(e.target))info.open=false;});
   section.addEventListener('keydown',e=>{if(e.key==='Escape'&&info.open){e.preventDefault();e.stopPropagation();info.open=false;info.querySelector('summary').focus();}});for(const [key,selector]of [['sharing','[data-share]'],['email','[data-email]']]){const input=section.querySelector(selector);input.checked=settings[key];input.onchange=async()=>{input.disabled=true;try{await social.api('player-settings',{method:'PATCH',data:{[key]:input.checked}});settings[key]=input.checked;privacy();section.querySelector('[role=status]').textContent='Saved.';}catch(e){input.checked=settings[key];section.querySelector('[role=status]').textContent=e.message;}finally{input.disabled=false;}};}
  }catch{/* Optional profile enrichment has its own retry on the next visit. */}
 }
 async function loadXp(celebrate=false){
  const user=social.user?.id;if(!user)return;const seq=++xpSequence;
  try{const settings=await social.api('player-settings'),p=await social.api('player-profile',{query:{id:settings.playerId}});if(seq!==xpSequence||social.user?.id!==user)return;
   if(celebrate&&ownXp!==null&&p.experience.xp>ownXp){pendingXp={from:ownXp,to:p.experience.xp,level:p.experience.level,levelUp:p.experience.level>1+Math.floor(ownXp/100)};}
   ownXp=p.experience.xp;showXp();
  }catch{/* A reward never blocks the score or next game. */}
 }
 function showXp(){
  const results=document.querySelector('#game .results');if(!pendingXp||!results||results.querySelector('.player-xp-gain'))return;
  const gain=pendingXp;pendingXp=null;const row=document.createElement('div');row.className='player-xp-gain';row.setAttribute('role','status');row.setAttribute('aria-label','You earned '+(gain.to-gain.from)+' XP. '+(gain.levelUp?'Level '+gain.level+'. ':'' )+gain.to+' XP total.');
  row.innerHTML='<strong aria-hidden="true">+'+(gain.to-gain.from)+' XP</strong><span aria-hidden="true">'+(gain.levelUp?'Level up! ':'')+'Level '+gain.level+' · <span data-xp-count>'+gain.from+'</span> XP</span>';
  const top=results.querySelector('.scorecard-top')||results.querySelector('h2');top?top.after(row):results.prepend(row);
  const number=row.querySelector('[data-xp-count]'),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,start=performance.now();
  function step(now){if(!number.isConnected)return;const t=reduce?1:Math.min(1,(now-start)/700);number.textContent=Math.round(gain.from+(gain.to-gain.from)*(1-Math.pow(1-t,3))).toLocaleString();if(t<1)requestAnimationFrame(step);}requestAnimationFrame(step);
 }
 async function openRequest(id){await refresh({force:true});const found=inbox?.incoming?.find(r=>r.id===id);if(found)return openPlayer(found.playerId);return openInbox();}
 window.GoFigurePlayers={openPlayer,openInbox,openSearch,mountTools,mountOwn,refresh};
 document.addEventListener('click',e=>{const button=e.composedPath().find(n=>n?.matches?.('[data-player-id]'));if(button){e.preventDefault();openPlayer(button.dataset.playerId);}});
 social.subscribe(event=>{
  if(window.GoFigureGames?.isPastPrivateResult?.(event,social))return;
  if(!event){ownXp=null;pendingXp=null;xpSequence++;inbox=null;owner=null;lastRefresh=0;for(const root of tools)root.hidden=true;dialog?.close();dialog?.remove();dialog=null;}
  if(!event||event.type==='result_saved')refresh({force:true}).then(resumeIntent);
  if(!event)loadXp();
  else if(event.type==='result_saved'&&event.status==='accepted'&&(!event.owner||event.owner===social.user?.id))loadXp(true);
 });
 function resumeIntent(){if(intentHandled||!social.user)return;let intent;try{intent=new URLSearchParams(location.search).get('requests')==='1'?'requests':sessionStorage.getItem('gf-player-intent');}catch{}if(!intent)return;intentHandled=true;try{sessionStorage.removeItem('gf-player-intent');}catch{}if(intent==='requests')openInbox();else if(intent.startsWith('request:')&&valid(intent.slice(8)))openRequest(intent.slice(8));else if(intent.startsWith('player:'))openPlayer(intent.slice(7));else if(intent==='search')openSearch();}
 window.addEventListener('gf-avatar-changed',e=>{const p=e.detail;for(const surface of [document,...[...document.querySelectorAll('.leaderboard-component')].map(n=>n.shadowRoot).filter(Boolean)]){const own=surface.querySelector('.profile-identity .avatar-edit-button');if(own)own.innerHTML=window.GoFigureAvatars.render(p.avatar,p.name,'avatar-profile');const control=surface.querySelector('.avatar-account-control .gf-avatar');if(control)control.outerHTML=window.GoFigureAvatars.render(p.avatar,p.name);if(own)equipped(own.parentElement,p.avatar);if(control)equipped(surface.querySelector('.avatar-account-control'),p.avatar);window.GoFigureAvatars.bind(surface);}});
 window.addEventListener('focus',()=>refresh());document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
 setInterval(()=>{if(!document.hidden&&social.user)refresh({force:true});},60000);
 const ownObserver=new MutationObserver(()=>{showXp();const host=document.querySelector('#achievement-content');if(host?.querySelector('.achievement-profile')&&!host.dataset.playerMounted){host.dataset.playerMounted='1';mountOwn(host);}});ownObserver.observe(document.body,{childList:true,subtree:true});
 social.ready.then(async()=>{
  const homeTools=document.querySelector('[data-home-account-tools]');
  if(homeTools)mountTools(homeTools);
  else if(document.querySelector('.hub-mast')&&(!document.querySelector('#friends-content')||document.querySelector('.profile-shell'))){const host=document.querySelector('.home-player-tools-placeholder')||document.createElement('div');host.replaceChildren();host.className='hub-shell';if(!host.isConnected)document.querySelector('.hub-mast').after(host);mountTools(host);}
  await Promise.all([refresh({force:true}),loadXp()]);
  resumeIntent();
 });
})();
