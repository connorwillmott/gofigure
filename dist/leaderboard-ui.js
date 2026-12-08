/* Shared home/scorecard preview and accessible full-board overlay. */
(()=>{
 const social=window.GoFigureSocial;if(!social?.enabled)return;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const mounts=new Map();let dialog,frame,opener,openerHost,scope='friends',dialogUser;
 function open({selected='friends',game='all',from='header'}={}){
  scope=selected;opener=document.activeElement;openerHost=opener?.closest?.('.leaderboard-preview');dialogUser=social.user?.id||null;
  if(!dialog){dialog=document.createElement('dialog');dialog.className='leaderboard-dialog';dialog.setAttribute('aria-labelledby','leaderboard-dialog-title');dialog.innerHTML='<header><h2 id="leaderboard-dialog-title" tabindex="-1">Leaderboard</h2><button type="button" aria-label="Close leaderboard">×</button></header><iframe title="Leaderboard and sign in"></iframe>';document.body.append(dialog);frame=dialog.querySelector('iframe');dialog.querySelector('button').onclick=()=>dialog.close();let outside=false;dialog.addEventListener('pointerdown',e=>{outside=e.target===dialog;});dialog.addEventListener('click',e=>{if(outside&&e.target===dialog)dialog.close();outside=false;});dialog.addEventListener('close',()=>{document.body.classList.remove('leaderboard-is-open');frame.src='about:blank';if(dialogUser!==(social.user?.id||null)||dialog.dataset.accountChanged==='true'){location.reload();return;}const returnHost=openerHost;if(returnHost&&mounts.has(returnHost))mounts.get(returnHost).restoreFocus=true;else opener?.focus?.({preventScroll:true});for(const host of mounts.keys())refresh(host);});}
  const url=new URL('/friends/',location.origin);url.search=new URLSearchParams({embedded:'1',scope:selected,game});frame.src=url.pathname+url.search;dialog.dataset.accountChanged='false';dialog.showModal();dialog.querySelector('h2').focus({preventScroll:true});document.body.classList.add('leaderboard-is-open');window.GoFigureAnalytics?.track('leaderboard_opened',{from,scope:selected,game});
 }
 async function refresh(host){
  const config=mounts.get(host);if(!config||!host.isConnected){mounts.delete(host);return;}
  const request=++config.request,selected=config.scope;
  host.setAttribute('aria-busy','true');
  const body=host.querySelector('[data-board-preview]');body.innerHTML='<p class="leaderboard-note" role="status">Loading scores…</p>';
  try{
   await social.ready;if(config.request!==request)return;
   if(selected==='friends'&&!social.user){body.innerHTML='<p class="leaderboard-note">See how you stack up with friends.</p><button type="button" data-open-board>Compare with friends</button>';return;}
   const data=selected==='world'?await social.worldLeaderboard('all'):await social.api('leaderboard');
   if(!host.isConnected||config.request!==request)return;
   let rows=data.rows||[];const mine=rows.find(r=>r.isYou||(!!data.viewer&&r.id===data.viewer));let shown=rows.slice(0,3);if(mine&&!shown.includes(mine)){shown=rows.slice(0,2);shown.push(mine);}
   body.innerHTML=shown.length?'<table aria-label="Today’s '+(selected==='world'?'Global':'Friends')+' scores"><thead><tr><th>Rank</th><th>Player</th><th>Score</th></tr></thead><tbody>'+shown.map(r=>'<tr class="'+((r.isYou||(!!data.viewer&&r.id===data.viewer))?'is-you':'')+'"><td>'+esc(r.rank??'—')+'</td><td>'+esc(r.name)+((r.isYou||(!!data.viewer&&r.id===data.viewer))?' <small>(you)</small>':'')+'</td><td><strong>'+esc(r.played?r.points+'/'+data.possible:'—')+'</strong><small>'+esc(r.played)+'/'+esc(data.available)+' played</small></td></tr>').join('')+'</tbody></table>':'<p class="leaderboard-note">'+(selected==='world'?'No Global scores yet today.':'Invite friends to compare today’s scores.')+'</p>';
   body.insertAdjacentHTML('beforeend','<button type="button" class="leaderboard-view" data-open-board>'+ (selected==='friends'&&rows.length<=1?'Invite friends':'View leaderboard')+' <span aria-hidden="true">→</span></button>');
  }catch{if(config.request===request)body.innerHTML='<p class="leaderboard-note" role="status">Couldn’t load scores.</p><button type="button" data-retry-board>Try again</button>';}
  finally{if(config.request===request){host.removeAttribute('aria-busy');if(config.restoreFocus){config.restoreFocus=false;host.querySelector('[data-open-board],[data-retry-board]')?.focus({preventScroll:true});}}}
 }
 function mount(host,{from='home',game='all'}={}){
  if(!host)return;mounts.set(host,{scope:'friends',request:0,from,game});host.classList.add('leaderboard-preview');host.innerHTML='<div class="leaderboard-preview-heading"><h2>Today’s leaderboard</h2><div class="leaderboard-scope" role="group" aria-label="Leaderboard"><button type="button" data-scope="friends" aria-pressed="true">Friends</button><button type="button" data-scope="world" aria-pressed="false">Global</button></div></div><p class="leaderboard-context">All games</p><div data-board-preview></div>';
  host.onclick=e=>{const selected=e.target.closest('[data-scope]');if(selected){const config=mounts.get(host);config.scope=selected.dataset.scope;for(const button of host.querySelectorAll('[data-scope]'))button.setAttribute('aria-pressed',String(button===selected));refresh(host);}else if(e.target.closest('[data-open-board]'))open({selected:mounts.get(host).scope,game:'all',from});else if(e.target.closest('[data-retry-board]'))refresh(host);};refresh(host);
 }
 document.addEventListener('click',e=>{const a=e.target.closest('a[data-friends-link]');if(a&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();open();}});
 window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==frame?.contentWindow)return;if(e.data?.type==='gf-leaderboard-close')dialog.close();if(e.data?.type==='gf-leaderboard-account')dialog.dataset.accountChanged='true';});
 social.subscribe(detail=>{if(detail?.type==='result_saved')for(const host of mounts.keys())refresh(host);});
 window.addEventListener('pageshow',()=>{for(const host of mounts.keys())refresh(host);});
 let day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'}).format(new Date());
 window.addEventListener('focus',()=>{if(dialog?.open)return;for(const host of mounts.keys())refresh(host);});
 setInterval(()=>{const next=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'}).format(new Date());if(next!==day&&!document.hidden){day=next;for(const host of mounts.keys())refresh(host);}},60000);
 window.GoFigureLeaderboardUI={mount,open};
 const home=document.querySelector('#home-leaderboard');if(home)mount(home);
})();
