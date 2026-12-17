/* Optional account saving after play. Public rank previews never submit a score. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.GoFigureGuestScores=api;})(typeof globalThis==='undefined'?this:globalThis,function(root){
 const ids=['all','country','pop','history','nature','nfl','mlb'],cache=new Map();
 function validDay(date){try{return /^\d{4}-\d{2}-\d{2}$/.test(date||'')&&new Date(date+'T00:00:00Z').toISOString().slice(0,10)===date;}catch{return false;}}
 function unlinkedGuestScore(storage,game,date){if(game==='all'||!ids.includes(game)||!validDay(date))return false;try{return !storage.getItem('gf-guest-claim:'+game+':'+date);}catch{return false;}}
 function prospectiveRank(data,points,{date,possible,game='all'}={}){
  if(!ids.includes(game)||!validDay(date)||data?.scope!=='world'||data.start!==date||data.end!==date||!Number.isInteger(possible)||possible<15||possible>60||possible%15||game!=='all'&&possible!==15||data.possible!==possible||data.available!==possible/15||!Number.isInteger(points)||points<0||points>possible||!Number.isInteger(data.totalPlayers)||data.totalPlayers<0||!Array.isArray(data.rows)||data.rows.length!==Math.min(20,data.totalPlayers))return null;
  const rows=data.rows;
  for(let i=0;i<rows.length;i++){
   const row=rows[i];if(!Number.isInteger(row.points)||row.points<0||row.points>possible||!Number.isInteger(row.played)||row.played<1||row.played>data.available||row.points>row.played*15||!Number.isInteger(row.rank)||row.rank!==1+rows.slice(0,i).filter(r=>r.points>row.points).length||i&&rows[i-1].points<row.points)return null;
  }
  if(!rows.length||data.totalPlayers>rows.length&&points<rows.at(-1).points)return null;
  return {rank:1+rows.filter(r=>r.points>points).length,tied:rows.some(r=>r.points===points)};
 }
 function claimNotice(result={}, {saveIntent=false}={}){
  if(result.status==='day_changed')return {title:'A new day has started',copy:'This score stays on this device. Today’s games are ready.',canRetry:false};
  const issues=(result.pending||0)+(result.conflicts||0)+(result.unsupported||0)+(result.unavailable||0)+(result.syncPending?1:0);
  if(issues)return {title:result.saved?'Some scores still need syncing':'Your score is still on this device',copy:result.syncPending?'You’re signed in. We couldn’t refresh your saved scores yet.':result.pending?'You’re signed in. Reconnect and try saving again.':'This score couldn’t be added. Your saved scores are unchanged.',canRetry:true};
  if(result.skipped&&!result.saved&&!result.kept)return {title:'You’re signed in',copy:'No score was added. Previously linked scores stay with their account.',canRetry:false};
  if(result.kept&&!result.saved)return {title:'Your earlier score is kept',copy:'You’re signed in. Today’s first saved score stays in place.',canRetry:false};
  if(result.saved){const savedRows=result.results?.filter(r=>['accepted','existing','private'].includes(r.status))||[],privateOnly=savedRows.length>0&&savedRows.every(r=>r.forFun||r.competitive===false);return {title:privateOnly?'Saved to your history':result.saved===1?'Score saved':'Scores saved',copy:result.skipped?'Your new scores are saved. Previously linked scores stay with their account.':result.selectionChanged?'Your account’s four are kept. Other games are saved for fun.':result.kept?'Your earlier saved scores stay in place.':privateOnly?'For-fun games stay out of leaderboard totals.':'You can pick up on another device.',canRetry:false};}
  return {title:'You’re signed in',copy:saveIntent?'No score was added here. If you played in another browser, sign in there to save it.':'Finished games will save to your account.',canRetry:false};
 }
 function safeReturnTo(value){return ['/','/world/','/pop/','/history/','/nature/','/nfl/','/mlb/'].includes(value)?value:'/';}
 function guest(){const s=root.GoFigureSocial;return !s?.user&&!s?.identityUncertain;}
 function eligible(){return guest()&&root.GoFigureSocial?.enabled&&!root.GoFigureUrlContext?.reviewMode;}
 function open({from='guest_score',returnTo=safeReturnTo(root.location?.pathname),context={}}={}){return root.GoFigureLeaderboardUI?.openSignIn?.({from,returnTo,context});}
 function welcome(host,{signIn=true}={}){
  if(!host||!guest()||root.GoFigureUrlContext?.reviewMode)return;
  let note=host.querySelector('.guest-play-note');if(!note){note=root.document.createElement('p');note.className='guest-play-note';note.append(root.document.createTextNode('No account needed'));host.append(note);}
  if(signIn&&root.GoFigureSocial?.enabled&&!note.querySelector('button')){const button=root.document.createElement('button');button.type='button';button.textContent='Sign in';button.onclick=()=>open({from:'game_intro',context:{intent:'signin',date:root.GoFigureGames?.pacificDate()}});note.append(button);}
 }
 function row(host,{kind='game',context={},allComplete=false}={}){
  if(!host)return null;let node=host.querySelector(':scope > .guest-score-save');
  if(!eligible()){node?.remove();return null;}
  if(!node){node=root.document.createElement('section');node.className='guest-score-save';node.setAttribute('aria-label','Save your scores');node.innerHTML='<div><p data-device-note>Saved on this device</p><button type="button" class="guest-save-button">Save your score</button></div><p class="guest-rank" data-guest-rank hidden></p>';host.append(node);}
  node.dataset.kind=kind;node.dataset.date=context.date||'';node.querySelector('button').textContent=context.forFun?'Save to your history':allComplete?'Save today’s scores':kind==='home'?'Save your scores':'Save your score';
  node.querySelector('button').onclick=()=>open({from:kind==='home'?'home_scores':'scorecard',context:{intent:'save',...context}});
  return node;
 }
 async function rankLine(node,{game,date,points,possible}){
  node.dataset.previewGame=game;const key=[game,date,points,possible].join(':');if(node.dataset.rankKey===key)return;node.dataset.rankKey=key;
  const line=node.querySelector('[data-guest-rank]');line.hidden=true;line.textContent='';if(!points)return;
  try{
   const name=root.GoFigureGames.definitions.find(d=>d.id===game)?.name;
   const today=root.GoFigureGames.pacificDate(),unlinked=()=>game==='all'?root.GoFigureDailySelection?.read(date)?.games?.every(id=>unlinkedGuestScore(root.localStorage,id,date)):unlinkedGuestScore(root.localStorage,game,date);if(date!==today||!unlinked())return;
   const result=await rankPreview(game,date,points,possible);
   if(!node.isConnected||node.dataset.rankKey!==key||!eligible()||!unlinked()||root.GoFigureGames.pacificDate()!==date)return;
   line.textContent=result?`${game==='all'?'Global today':name+' · Global'}: you’d ${result.tied?'tie for':'be'} #${result.rank}`:'Sign in to see how you compare on Global';line.hidden=false;
  }catch{/* Saving remains available when the optional public comparison cannot load. */}
 }
 // Share the existing read-only lookup; never upload a score to preview a rank.
 async function rankPreview(game,date,points,possible){
  const key=date+':'+game,previous=cache.get(key);let job;
  if(previous&&Date.now()-previous.at<30000)job=previous.promise;
  else{job=root.GoFigureSocial.worldLeaderboard(game);cache.set(key,{at:Date.now(),promise:job});job.catch(()=>cache.delete(key));}
  return prospectiveRank(await job,points,{date,possible,game});
 }
 function completedGuestDay({date,today,summary,selection,storage}={}){
  if(!validDay(date)||date!==today||!summary?.allComplete||summary.incomplete||summary.possible!==60||!Number.isInteger(summary.points)||summary.points<0||summary.points>60||!selection?.locked||selection.date!==date||!Array.isArray(selection.games)||selection.games.length!==4||new Set(selection.games).size!==4||!selection.games.every(g=>ids.includes(g)&&g!=='all')||!Array.isArray(summary.games)||summary.games.length!==4)return false;
  const rows=summary.games;
  return rows.every(g=>g&&typeof g==='object')&&new Set(rows.map(g=>g.id)).size===4&&rows.every(g=>selection.games.includes(g.id)&&g.status==='played'&&Number.isInteger(g.score)&&g.score>=0&&g.score<=15&&unlinkedGuestScore(storage,g.id,date))&&rows.reduce((n,g)=>n+g.score,0)===summary.points;
 }
 const OFFER_KEY='gofigure-guest-signup-note-v1';let offerContext=null,offerTimer=0,offerDialog=null,offerSeen=false,offerPaused=false,offerChecking=false;
 function offerRemembered(){try{return offerSeen||root.localStorage.getItem(OFFER_KEY)==='shown';}catch{return offerSeen;}}
 function offerAllowed(ignoreSeen=false){
  if(!eligible()||!offerContext||!ignoreSeen&&offerRemembered())return false;
  try{const {date,summary}=offerContext;
   if(!completedGuestDay({date,today:root.GoFigureGames?.pacificDate(),summary,selection:root.GoFigureDailySelection?.read(date),storage:root.localStorage}))return false;
   return !!(root.document?.body.classList.contains('day-complete')||root.document?.querySelector('#game .results'));
  }catch{return false;}
 }
 function offerBlocked(){
  const doc=root.document;if(doc.hidden||doc.querySelector('dialog[open],.leaderboard-expanded,.leaderboard-score-toggle[aria-expanded=true]')||root.GoFigureAchievementNotices?.busy)return true;
  for(const el of doc.querySelectorAll('.leaderboard-component'))if(el.shadowRoot?.querySelector('dialog[open]'))return true;
  let active=doc.activeElement;while(active?.shadowRoot?.activeElement)active=active.shadowRoot.activeElement;
  return !!active?.matches('input,textarea,select,[contenteditable]:not([contenteditable=false])');
 }
 function closeOffer(action='close',restore=true){
  const d=offerDialog;if(!d)return;offerDialog=null;d.close();d.remove();root.document.body.classList.remove('guest-join-open');
  root.GoFigureAnalytics?.track('guest_signup_prompt_action',{action,from:d.offerFrom});
  const previous=d.previousFocus?.isConnected&&d.previousFocus!==root.document.body?d.previousFocus:root.document.querySelector('#share-all-scores,#share-day');
  if(restore)previous?.focus({preventScroll:true});
 }
 function scheduleOffer(delay=2300){clearTimeout(offerTimer);if(!offerPaused&&!offerDialog&&offerAllowed())offerTimer=root.setTimeout(showOffer,delay);}
 function considerOffer(context){offerContext=context;clearTimeout(offerTimer);if(offerDialog){if(!offerAllowed(true))closeOffer('context_changed',false);return;}scheduleOffer();}
 async function showOffer(){
  clearTimeout(offerTimer);if(offerChecking||offerDialog||offerPaused||root.document.hidden||!offerAllowed())return;
  if(offerBlocked()){scheduleOffer(700);return;}
  offerChecking=true;
  try{
   await root.GoFigureSocial.ready;
   if(offerPaused||!offerAllowed())return;if(offerBlocked()){scheduleOffer(700);return;}
   const {date,summary,from}=offerContext;let rank=null,rankTimer;
   if(summary.points>0){rank=await Promise.race([rankPreview('all',date,summary.points,60).catch(()=>null),new Promise(resolve=>{rankTimer=root.setTimeout(()=>resolve(null),350);})]);clearTimeout(rankTimer);}
   if(offerPaused||!offerAllowed())return;if(offerBlocked()){scheduleOffer(700);return;}
   const doc=root.document,d=doc.createElement('dialog');if(typeof d.showModal!=='function')return;
   d.className='guest-join-dialog';d.setAttribute('aria-labelledby','guest-join-title');d.setAttribute('aria-describedby','guest-join-copy');d.previousFocus=doc.activeElement;d.offerFrom=from;
   d.innerHTML='<button type="button" class="guest-join-close" aria-label="Close account invitation">×</button><h2 id="guest-join-title" tabindex="-1">Join today’s leaderboard</h2><p class="guest-join-total" aria-label="'+summary.points+' out of 60 points"><strong>'+summary.points+'</strong><span>/ 60</span></p><p class="guest-join-rank" hidden></p><p id="guest-join-copy">Save your scores with a free account.</p><div class="guest-join-actions"><button type="button" class="guest-join-create">Create account</button><button type="button" class="guest-join-later">Not now</button></div>';
   d.querySelector('.guest-join-close').onclick=()=>closeOffer();d.querySelector('.guest-join-later').onclick=()=>closeOffer('later');
   d.querySelector('.guest-join-create').onclick=()=>{closeOffer('create_account');open({from:'daily_completion',context:{intent:'save',date}});};
   d.addEventListener('cancel',e=>{e.preventDefault();closeOffer();});let outside=false;
   const isOutside=e=>{const r=d.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
   d.addEventListener('pointerdown',e=>outside=e.target===d&&isOutside(e));d.addEventListener('click',e=>{if(outside&&e.target===d&&isOutside(e))closeOffer();outside=false;});
   if(rank){const line=d.querySelector('.guest-join-rank');line.textContent='You’d '+(rank.tied?'tie for':'be')+' #'+rank.rank+' today.';line.hidden=false;}
   doc.body.append(d);d.showModal();offerDialog=d;offerSeen=true;try{root.localStorage.setItem(OFFER_KEY,'shown');}catch{}doc.body.classList.add('guest-join-open');d.querySelector('h2').focus({preventScroll:true});
   root.GoFigureAnalytics?.track('guest_signup_prompt_shown',{from,points:summary.points,possible:60});
  }catch{/* The inline save action remains available if this optional prompt fails. */}
  finally{offerChecking=false;}
 }
 function mountResult(results,{game,date,score,games,summary}={}){
  if(!results)return;date=results.dataset.gameDate||date;if(date!==root.GoFigureGames?.pacificDate()){const old=results.querySelector('.guest-score-save');if(old){old.querySelector('[data-guest-rank]').hidden=true;old.dataset.rankKey='expired';}return;}
  if(!unlinkedGuestScore(root.localStorage,game,date)){results.querySelector(':scope > .guest-score-save')?.remove();return;}
  const selected=root.GoFigureDailySelection?.isScored(game,date),dayComplete=!!summary?.allComplete,complete=dayComplete&&summary.games.every(g=>unlinkedGuestScore(root.localStorage,g.id,date));
  const node=row(results,{allComplete:complete,context:{game,date,forFun:!selected}});if(!node)return;
  const recommendation=results.querySelector('#other-games'),dailyShare=results.querySelector('.day-finish-share');
  if(!dayComplete&&recommendation)recommendation.after(node);else if(dayComplete&&dailyShare)dailyShare.after(node);else results.querySelector('.scorecard-top')?.after(node);
  if(selected&&complete)considerOffer({date,summary,from:'scorecard'});
  if(!selected){node.querySelector('[data-guest-rank]').hidden=true;node.dataset.rankKey='for-fun';}
  else if(complete)rankLine(node,{game:'all',date,points:summary.points,possible:summary.possible});
  else rankLine(node,{game,date,points:score,possible:15});
 }
 function mountHome({games,date,summary}={}){
  const intro=root.document.querySelector('.hub-intro');if(guest()){welcome(intro?.querySelector('.home-intro-title')||intro,{signIn:false});const cue=intro?.querySelector('.guest-play-note');if(cue)cue.hidden=!!summary?.hasActivity;}else intro?.querySelector('.guest-play-note')?.remove();
  const header=root.document.querySelector('.hub-actions');let signIn=header?.querySelector('[data-guest-sign-in]');
  if(header&&eligible()&&!signIn){signIn=root.document.createElement('button');signIn.type='button';signIn.className='guest-sign-in';signIn.dataset.guestSignIn='';signIn.textContent='Sign in';signIn.onclick=()=>open({from:'home_header',context:{intent:'signin',date}});header.querySelector('#today')?.before(signIn);header.classList.add('has-guest-sign-in');}
  if(!eligible()){signIn?.remove();header?.classList.remove('has-guest-sign-in');if(offerDialog)closeOffer('signed_in',false);}
  let host=root.document.querySelector('#guest-home-save');
  const finished=(games||[]).filter(g=>{if(g.status!=='available')return false;try{return root.GoFigureGames.progress(root.localStorage.getItem(g.storageKey)).status==='played'&&JSON.parse(root.localStorage.getItem(g.storageKey)).historyEligible!==false;}catch{return false;}});
  const unclaimed=finished.filter(g=>unlinkedGuestScore(root.localStorage,g.id,date));if(!eligible()||!unclaimed.length){host?.remove();return;}
  if(!host){host=root.document.createElement('div');host.id='guest-home-save';const list=root.document.querySelector('#daily-games'),selected=list.querySelector('.scored-games');if(selected)selected.after(host);else list.append(host);}
  const complete=!!summary?.allComplete&&summary.games.every(g=>unlinkedGuestScore(root.localStorage,g.id,date));const node=row(host,{kind:'home',allComplete:complete,context:{date}});if(node&&unclaimed.length<finished.length)node.querySelector('button').textContent='Save new scores';
  considerOffer({date,summary,from:'home'});
  if(node&&complete)rankLine(node,{game:'all',date,points:summary.points,possible:summary.possible});else if(node){node.querySelector('[data-guest-rank]').hidden=true;node.dataset.rankKey='no-daily-rank';}
 }
 function clearExpiredRanks(){
  const today=root.GoFigureGames?.pacificDate();if(!today)return;
  if(offerDialog&&!offerAllowed(true))closeOffer('context_changed',false);
  for(const node of root.document.querySelectorAll('.guest-score-save')){const preview=node.dataset.previewGame,unlinked=preview==='all'?root.GoFigureDailySelection?.read(today)?.games?.every(id=>unlinkedGuestScore(root.localStorage,id,today)):unlinkedGuestScore(root.localStorage,preview,today);if(node.dataset.date!==today||!eligible()||!unlinked){node.querySelector('[data-guest-rank]').hidden=true;node.dataset.rankKey='expired';}}
 }
 if(root.document){
  const start=()=>{
   root.GoFigureSocial?.subscribe?.(()=>{if(!eligible()&&offerDialog)closeOffer('signed_in',false);else if(!offerDialog)scheduleOffer();});
   root.document.addEventListener('click',e=>{if(e.target.closest?.('#share-day,#share-all-scores,#copy,[data-guest-sign-in],.guest-save-button,.guest-play-note button')){offerPaused=true;clearTimeout(offerTimer);}},true);
   root.document.addEventListener('pointerdown',()=>{if(!offerDialog)scheduleOffer();},true);
   root.addEventListener('storage',e=>{if(e.key===OFFER_KEY&&e.newValue==='shown'){clearTimeout(offerTimer);if(offerDialog)closeOffer('other_tab',false);}});
   root.addEventListener('pageshow',()=>{offerPaused=false;scheduleOffer();});
   root.addEventListener('focus',()=>{clearExpiredRanks();scheduleOffer();});
   root.document.addEventListener('visibilitychange',()=>{if(!root.document.hidden){clearExpiredRanks();scheduleOffer();}});
   root.addEventListener('storage',clearExpiredRanks);
   const midnight=()=>{const now=Date.now(),today=root.GoFigureGames?.pacificDate();if(!today)return;let lo=now,hi=now+27*3600000;while(hi-lo>1000){const mid=Math.floor((hi+lo)/2);if(root.GoFigureGames.pacificDate(new Date(mid))===today)lo=mid;else hi=mid;}root.setTimeout(()=>{cache.clear();clearExpiredRanks();midnight();},Math.max(1000,hi-now+30));};midnight();};
  if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',start,{once:true});else start();
 }
 return {completedGuestDay,prospectiveRank,unlinkedGuestScore,claimNotice,safeReturnTo,clearExpiredRanks,welcome,mountResult,mountHome,open};
});
