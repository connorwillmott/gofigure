/* Shared compact preview and in-page expanded leaderboard. */
(()=>{
 const social=window.GoFigureSocial;if(!social?.enabled)return;
 const state=window.GoFigureLeaderboardState, mounts=new Map();let active=null,moduleReady;
 const names={all:'All games',country:'World',pop:'Pop Culture',history:'World History',nature:'Nature & Science',nfl:'NFL',mlb:'MLB'};
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 async function loadModule(){
  if(!moduleReady)moduleReady=Promise.all([fetch('/friends/').then(r=>{if(!r.ok)throw Error('Could not load leaderboard.');return r.text();}),new Promise((resolve,reject)=>{if(window.GoFigureFriends)return resolve();const script=document.createElement('script');script.src='/friends/friends.js?v=four-launch-1';script.onload=resolve;script.onerror=()=>reject(Error('Could not load leaderboard.'));document.head.append(script);})]).catch(error=>{moduleReady=null;throw error;});
  return moduleReady;
 }
 function close(){
  if(!active)return;const previous=active;previous.stopWatching?.();active=null;previous.host.classList.remove('is-expanded');previous.panel.remove();
  if(previous.user!==(social.user?.id||null)||previous.accountChanged){location.reload();return;}
  if(!previous.opener?.isConnected||previous.host.contains(previous.opener))mounts.get(previous.host).restoreFocus=true;
  render(previous.host);
  const focus=previous.opener?.isConnected?previous.opener:previous.host.querySelector('[data-open-board]');focus?.focus({preventScroll:true});
  window.scrollTo({top:previous.scrollY,behavior:'instant'});
 }
 async function open({selected,game,from='header',host}={}){
  if(active){if(!selected&&!game&&(active.host===host||!host)){active.panel.scrollIntoView({block:'start',behavior:'instant'});active.panel.querySelector('h2').focus({preventScroll:true});return;}close();}
  if(selected||game)state.save({...selected&&{scope:selected},...game&&{game}});
  host=host||document.querySelector('#home-leaderboard');
  if(!host){host=document.querySelector('#inline-leaderboard');if(!host){host=document.createElement('section');host.id='inline-leaderboard';host.className='shell leaderboard-inline-host';(document.querySelector('.game-layout')||document.querySelector('main')).after(host);}if(!mounts.has(host))mount(host,{from});}
  const selection=state.read(),opener=document.activeElement,scrollY=window.scrollY;
  const config=mounts.get(host);config.request++;config.restoreFocus=false;host.removeAttribute('aria-busy');
  const panel=document.createElement('section');panel.className='leaderboard-expanded';panel.setAttribute('aria-label','Expanded leaderboard');panel.innerHTML='<header><h2 tabindex="-1">Leaderboard</h2><button type="button" aria-label="Collapse leaderboard">Collapse ↑</button></header><div class="leaderboard-component"><p role="status">Loading leaderboard…</p></div>';
  host.classList.add('is-expanded');host.append(panel);active={host,panel,opener,scrollY,user:social.user?.id||null,accountChanged:false};const current=active;
  // Loading starts shorter than the finished board. Align once it has its real
  // height, unless the user has already begun interacting or scrolling.
  const loadingIntent=new AbortController();current.stopWatching=()=>loadingIntent.abort();
  for(const type of ['pointerdown','keydown','wheel','touchmove'])window.addEventListener(type,()=>{current.interacted=true;},{capture:true,passive:true,signal:loadingIntent.signal});
  panel.querySelector('button').onclick=close;panel.addEventListener('keydown',event=>{if(event.key==='Escape'&&!panel.querySelector('.leaderboard-component')?.shadowRoot?.querySelector('dialog[open]'))close();});
  panel.scrollIntoView({block:'start',behavior:'instant'});panel.querySelector('h2').focus({preventScroll:true});
  window.GoFigureAnalytics?.track('leaderboard_opened',{from,scope:selection.scope,game:selection.game,presentation:'inline'});
  try{
   const [html]=await loadModule();if(active!==current)return;
   const parsed=new DOMParser().parseFromString(html,'text/html');parsed.querySelectorAll('script').forEach(node=>node.remove());
   const root=panel.querySelector('.leaderboard-component').attachShadow({mode:'open'});
   root.innerHTML='<link rel="stylesheet" href="/game-menu.css"><link rel="stylesheet" href="/friends/friends.css"><link rel="stylesheet" href="/achievements.css"><link rel="stylesheet" href="/players.css?v=hidden-profiles-1"><style>:host{display:block} .friends-inline-body{background:var(--paper);color:var(--ink);font:500 16px/1.4 "Avenir Next","Helvetica Neue",Arial,sans-serif}.friends-inline-body .friends-shell{padding-bottom:0}.friends-inline-body .friends-panel{padding:6px 0 12px}.friends-inline-body .friends-heading{right:0;top:5px}.friends-inline-body .friends-note{margin-inline:0}.friends-inline-body .hub-mast{display:none}</style><div class="friends-inline-body game-hub friends-embedded">'+parsed.body.innerHTML+'</div>';
   await Promise.all([...root.querySelectorAll('link[rel=stylesheet]')].map(link=>new Promise(resolve=>{if(link.sheet)return resolve();link.addEventListener('load',resolve,{once:true});link.addEventListener('error',resolve,{once:true});})));if(active!==current)return;
   await window.GoFigureFriends.mount({root,query:new URLSearchParams({embedded:'1',scope:selection.scope,game:selection.game,period:selection.period}).toString(),inline:true,onClose:close,onAccountChange:()=>{if(active===current)current.accountChanged=true;}});
   if(active===current&&!current.interacted){panel.scrollIntoView({block:'start',behavior:'instant'});panel.querySelector('h2').focus({preventScroll:true});}
  }catch{if(active!==current)return;panel.querySelector('.leaderboard-component').innerHTML='<p role="status">Couldn’t load the leaderboard.</p><button type="button">Try again</button>';panel.querySelector('.leaderboard-component button').onclick=()=>{close();open({host,from});};}finally{current.stopWatching();}
 }
 async function refresh(host){
  const config=mounts.get(host);if(!config||!host.isConnected){mounts.delete(host);return;}if(active?.host===host)return;
  const selection=state.read(),request=++config.request,{scope,game}=selection,period=scope==='world'?'today':selection.period;
  host.setAttribute('aria-busy','true');const body=host.querySelector('[data-board-preview]');if(!body.querySelector('table'))body.innerHTML='<div class="leaderboard-skeleton" role="status" aria-label="Loading scores">'+Array.from({length:3},()=>'<div class="leaderboard-skeleton-row" aria-hidden="true"><span class="skeleton-line skeleton-rank"></span><span class="skeleton-line skeleton-name"></span><span class="skeleton-line skeleton-score"></span></div>').join('')+'</div>';
  try{
   await social.ready;if(config.request!==request)return;
   if(scope==='friends'&&!social.user){body.innerHTML='<p class="leaderboard-note">See how you stack up with friends.</p><button type="button" data-open-board>Compare with friends</button>';return;}
   const data=scope==='world'?await social.worldLeaderboard(game):await social.api('leaderboard',{query:{game,period}});if(!host.isConnected||config.request!==request)return;
   const rows=data.rows||[],mine=rows.find(r=>r.isYou||(!!data.viewer&&r.id===data.viewer));let shown=rows.slice(0,3);if(mine&&!shown.includes(mine))shown=[...rows.slice(0,2),mine];
   body.innerHTML=shown.length?'<table aria-label="'+(scope==='world'?'Global':'Friends')+' scores"><thead><tr><th>Rank</th><th>Player</th><th>Score</th></tr></thead><tbody>'+shown.map(r=>'<tr class="'+((r.isYou||(!!data.viewer&&r.id===data.viewer))?'is-you':'')+'"><td>'+esc(r.rank??'—')+'</td><td>'+(r.playerId?'<button type="button" class="player-link" data-player-id="'+esc(r.playerId)+'">'+esc(r.name)+'</button>':esc(r.name))+((r.isYou||(!!data.viewer&&r.id===data.viewer))?' <span>(you)</span>':'')+(r.experience?'<small class="player-level">'+esc(r.experience.xp.toLocaleString())+' XP</small>':'')+'</td><td><strong>'+esc(r.played?r.points+'/'+data.possible:'—')+'</strong><small>'+esc(r.played)+'/'+esc(data.available)+' played</small></td></tr>').join('')+'</tbody></table>':'<p class="leaderboard-note">'+(scope==='world'?'No Global scores yet today.':'Invite friends to compare scores.')+'</p>';
   body.insertAdjacentHTML('beforeend','<button type="button" class="leaderboard-view" data-open-board>'+ (scope==='friends'&&rows.length<=1?'Invite friends':'View leaderboard')+' <span aria-hidden="true">↓</span></button>');
  }catch{if(config.request===request)body.innerHTML='<p class="leaderboard-note" role="status">Couldn’t load scores.</p><button type="button" data-retry-board>Try again</button>';}
  finally{if(config.request===request){host.removeAttribute('aria-busy');if(config.restoreFocus){config.restoreFocus=false;host.querySelector('[data-open-board],[data-retry-board]')?.focus({preventScroll:true});}}}
 }
 function render(host){
  const selection=state.read();host.innerHTML='<div class="leaderboard-preview-heading"><h2>Leaderboard</h2><div class="leaderboard-scope" role="group" aria-label="Leaderboard"><button type="button" data-scope="friends" aria-pressed="'+(selection.scope==='friends')+'">Friends</button><button type="button" data-scope="world" aria-pressed="'+(selection.scope==='world')+'">Global</button></div></div><p class="leaderboard-context">'+names[selection.game]+' · '+(selection.scope==='world'||selection.period==='today'?'Today':'Last 7 days')+'</p><div data-board-preview></div>';refresh(host);
 }
 function mount(host,{from='home',game='all'}={}){
  if(!host)return;mounts.set(host,{request:0,from,game});host.classList.add('leaderboard-preview');
  host.onclick=event=>{if(event.target.closest('.leaderboard-expanded'))return;const selected=event.target.closest('[data-scope]');if(selected)state.save({scope:selected.dataset.scope});else if(event.target.closest('[data-open-board]'))open({host,from});else if(event.target.closest('[data-retry-board]'))refresh(host);};render(host);
 }
 document.addEventListener('click',event=>{const a=event.target.closest('a[data-friends-link]');if(a&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey){event.preventDefault();open();}});
 window.addEventListener('gf-leaderboard-selection',()=>{for(const host of mounts.keys())if(active?.host!==host)render(host);});
 social.subscribe(detail=>{if(detail?.type==='result_saved')for(const host of mounts.keys())refresh(host);});
 window.addEventListener('gf-friend-requests-updated',()=>{for(const host of mounts.keys())refresh(host);});
 window.addEventListener('pageshow',()=>{for(const host of mounts.keys())refresh(host);});window.addEventListener('focus',()=>{if(!active)for(const host of mounts.keys())refresh(host);});
 let day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'}).format(new Date());setInterval(()=>{const next=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'}).format(new Date());if(next!==day&&!document.hidden){day=next;for(const host of mounts.keys())refresh(host);}},60000);
 window.GoFigureLeaderboardUI={mount,open,close};const home=document.querySelector('#home-leaderboard');if(home)mount(home);
})();
