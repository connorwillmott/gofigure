/* Remember layout only. Scores and completion still come from normal account sync. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;if(root?.document){root.GoFigureHomeLoading=api;api.show();}})(typeof window==='undefined'?null:window,function(root){
 const KEY='gofigure-home-layout-v1',LAUNCH='2026-12-14';
 let initial=root?.document?[...root.document.querySelectorAll('#daily-games>article')].map(n=>({id:n.dataset.game,name:n.querySelector('h2').textContent,icon:n.querySelector('img').getAttribute('src'),launchDate:n.dataset.launchDate})):[];
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let pending=false;
 function date(){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
 function owner(){if(root.GoFigureSocial)return root.GoFigureSocial.user?.id||'guest';try{const s=JSON.parse(root.localStorage.getItem('gf-auth-session-v1'));if(s?.expires_at*1000>Date.now()&&typeof s.user?.id==='string')return s.user.id;}catch{}return 'guest';}
 function clean(value,day,identity,ids){
  if(!value||value.version!==1||value.date!==day||value.owner!==identity||!['complete','games','picker'].includes(value.mode))return null;
  if(!Array.isArray(value.selected)||!Array.isArray(value.extras))return null;
  const all=[...value.selected,...value.extras];if(!all.length||all.length>ids.length||new Set(all).size!==all.length||!all.every(id=>ids.includes(id)))return null;
  if(value.mode!=='picker'&&(value.selected.length<1||value.selected.length>4))return null;
  return {mode:value.mode,selected:value.selected,extras:value.extras,...value.streak===true&&{streak:true},...value.editions&&typeof value.editions==='object'&&{editions:Object.fromEntries(all.filter(id=>typeof value.editions[id]==='string'&&value.editions[id].length<=120).map(id=>[id,value.editions[id]]))}};
 }
 function read(day,identity,ids){
  try{
   const previous=clean(JSON.parse(root.localStorage.getItem(KEY)),day,identity,ids);if(previous)return previous;
   const prefix=identity==='guest'?'':'gf-account:'+identity+':',choice=JSON.parse(root.localStorage.getItem(prefix+'gofigure-daily-four-v1:'+day));
   const selected=choice?.date===day&&choice.locked?choice.games:day<LAUNCH?['country','pop','nfl','mlb']:null;
   if(!Array.isArray(selected)||!selected.length||selected.length>4||new Set(selected).size!==selected.length||!selected.every(id=>ids.includes(id)))return null;
   const history=JSON.parse(root.localStorage.getItem(prefix+'go-figure-history-v1')),records=Object.values(history?.version===1&&history.records||{});
   const complete=selected.every(id=>records.some(r=>r.game===id&&r.date===day&&r.release===id+':'+day&&Number.isInteger(r.score)&&r.score>=0&&r.score<=15));
   return {mode:complete?'complete':'games',selected,extras:ids.filter(id=>!selected.includes(id)),streak:records.some(r=>r.date&&r.date<=day&&Number.isInteger(r.score)),editions:Object.fromEntries(selected.map(id=>[id,records.find(r=>r.game===id&&r.date===day&&r.release===id+':'+day)?.edition]))};
  }catch{return null;}
 }
 const line=kind=>'<span class="skeleton-line '+kind+'" aria-hidden="true"></span>';
 function card(g){if(g.status==='available'&&root.GoFigureGames)return root.GoFigureGames.cards([g],{checkingProgress:true});return '<article class="game-tile is-loading" data-game="'+esc(g.id)+'" data-progress-state="loading" aria-busy="true"><img class="game-icon" src="'+esc(g.icon)+'" alt=""><div class="game-identity"><h2>'+esc(g.name)+'</h2><p>'+line('skeleton-theme')+'</p></div><div class="game-status"><strong class="game-score">'+line('skeleton-score')+'</strong></div><div class="game-action skeleton-action" aria-hidden="true">'+line('')+'</div></article>';}
 function show(options={}){
  if(!root?.document)return;const container=root.document.querySelector('#daily-games');if(!container)return;if(pending)finish();
  if(!initial.length)initial=[...container.querySelectorAll(':scope>article')].map(n=>({id:n.dataset.game,name:n.querySelector('h2').textContent,icon:n.querySelector('img').getAttribute('src'),launchDate:n.dataset.launchDate}));
  const day=options.date||date(),games=(options.games||initial).filter(g=>!g.launchDate||g.launchDate<=day),ids=games.map(g=>g.id);let saved=read(day,owner(),ids);
  if(saved?.mode==='complete'&&options.games?.some(g=>g.edition)&&saved.selected.some(id=>saved.editions?.[id]!==games.find(g=>g.id===id)?.edition))saved=null;
  const mode=options.choice?.locked===false?'picker':saved?.mode==='complete'?'complete':options.choice?.locked?'games':saved?.mode|| (day>=LAUNCH&&owner()==='guest'?'picker':'games');
  const choice=options.choice?.locked?options.choice.games:null,implicit=!!options.choice?.implicit||!!saved&&saved.mode!=='picker'&&saved.selected.length<4;
  const selected=choice||saved?.selected||ids,extras=choice?ids.filter(id=>!choice.includes(id)):saved?.extras||[];
  const cards=group=>group.map(id=>games.find(g=>g.id===id)).filter(Boolean).map(card).join('');
  if(owner()==='guest')root.document.querySelector('.home-player-tools-placeholder')?.remove();
  else if(!root.document.querySelector('.player-tools')){const tools=root.document.createElement('div');tools.className='hub-shell home-player-tools-placeholder';tools.innerHTML='<nav class="player-tools" aria-hidden="true"><span class="home-tool-slot">'+line('')+'</span><span class="home-tool-slot">'+line('')+'</span></nav>';root.document.querySelector('.hub-mast').after(tools);}
  pending=true;root.document.body.classList.add('home-layout-pending');root.document.body.classList.toggle('day-complete',mode==='complete');root.document.body.classList.toggle('is-choosing-four',mode==='picker');
  const intro=root.document.querySelector('.hub-intro'),total=root.document.querySelector('#daily-total'),share=root.document.querySelector('#share-day');
  intro.querySelector('h1').textContent=mode==='complete'?(day>=LAUNCH&&!implicit?'Your four, finished':'Done for today'):mode==='picker'?'Pick your four':'Today’s games';
  intro.querySelector(':scope > p').hidden=mode==='complete';
  if(owner()==='guest'&&mode==='picker'&&!intro.querySelector('.guest-play-note'))intro.querySelector('.home-intro-title').insertAdjacentHTML('beforeend','<p class="guest-play-note">No account needed</p>');
  if(mode==='games')intro.querySelector(':scope > p').textContent=day>=LAUNCH?(implicit?'All available games count today.':'Your four count toward today’s score. Extras are for fun.'):'Pick a game. Five rounds each.';
  if(mode==='picker'){
   intro.querySelector(':scope > p').textContent='Four games count toward your score. Play the others for fun.';
   container.innerHTML='<div class="four-picker">'+games.map(g=>'<div class="four-choice four-choice-loading"><img src="'+esc(g.icon)+'" alt=""><span><strong>'+esc(g.name)+'</strong><span>'+line('skeleton-theme')+'</span></span><span class="four-check" aria-hidden="true"></span></div>').join('')+'</div><section class="four-lock" aria-hidden="true"><div>'+line('skeleton-picker-count')+'</div><div class="four-lock-button skeleton-action">'+line('')+'</div><p>Your choices are fixed for today.</p></section>';
  }else container.innerHTML=day>=LAUNCH&&(saved||choice)?'<section class="scored-games"><h2 class="game-group-heading">'+(implicit?'Your games':'Your four')+'</h2><div class="game-menu">'+cards(selected)+'</div></section>'+(extras.length?'<section class="for-fun-games"><h2 class="game-group-heading">Play for fun</h2><div class="game-menu">'+cards(extras)+'</div></section>':''):cards(ids);
  if(mode==='complete'||mode==='games'&&day>=LAUNCH&&(saved||choice)){
   total.hidden=false;total.classList.toggle('home-day-finish',mode==='complete');total.querySelector('.daily-total-label').hidden=mode==='complete';
   root.document.querySelector('#daily-points').innerHTML=line('skeleton-total');share.textContent='Share all scores';share.disabled=true;
   if(mode==='complete'&&owner()!=='guest'&&!total.querySelector('.home-standing-placeholder'))share.insertAdjacentHTML('beforebegin','<div class="daily-standing daily-standing-home home-standing-placeholder" aria-hidden="true"><p class="standing-pending"></p><span class="standing-control-placeholder">'+line('')+'</span></div>');
   if(mode==='complete'&&!total.querySelector('.home-skeleton-streak'))total.insertAdjacentHTML('beforeend','<div class="home-skeleton-streak" aria-hidden="true">'+line('')+'</div>');
   if(mode==='complete')root.document.querySelector('#daily-streak').hidden=true;
  }
  if(mode==='games'&&saved?.streak){const host=root.document.querySelector('#daily-streak');host.hidden=false;host.classList.add('history-streak');host.classList.remove('history-streak--compact');host.dataset.layoutPlaceholder='1';host.setAttribute('aria-busy','true');host.innerHTML='<div class="history-streak-summary">'+line('skeleton-streak-count')+'</div><ol class="history-week" aria-hidden="true">'+Array.from({length:7},()=>'<li><span class="history-week-label">'+line('')+'</span><span class="history-week-mark"></span></li>').join('')+'</ol>';}
  container.insertAdjacentHTML('afterbegin','<span class="skeleton-sr" role="status">Loading today’s games. Checking scores…</span>');container.setAttribute('aria-busy','true');container.style.setProperty('--game-count',ids.length);
 }
 function finish(){
  if(!pending)return;pending=false;root.document.querySelector('.home-standing-placeholder')?.remove();root.document.querySelector('.home-skeleton-streak')?.remove();const streak=root.document.querySelector('#daily-streak');if(streak.dataset.layoutPlaceholder){streak.replaceChildren();streak.hidden=true;delete streak.dataset.layoutPlaceholder;streak.removeAttribute('aria-busy');}root.document.body.classList.remove('home-layout-pending','day-complete','is-choosing-four');
  const total=root.document.querySelector('#daily-total');total.hidden=true;total.classList.remove('home-day-finish');total.querySelector('.daily-total-label').hidden=false;root.document.querySelector('#share-day').textContent='Share all scores';
 }
 function remember({date:day,games,selected=[],extras=[],complete=false,picker=false}){
  const data={version:1,date:day,owner:owner(),mode:picker?'picker':complete?'complete':'games',streak:!root.document.querySelector('#daily-streak').hidden,editions:Object.fromEntries(games.filter(g=>g.edition).map(g=>[g.id,g.edition])),selected:picker?games.map(g=>g.id):selected.map(g=>g.id),extras:picker?[]:extras.map(g=>g.id)};
  if(!clean(data,day,data.owner,games.map(g=>g.id)))return;try{root.localStorage.setItem(KEY,JSON.stringify(data));}catch{}
 }
 return {KEY,clean,show,finish,remember,get pending(){return pending;}};
});
