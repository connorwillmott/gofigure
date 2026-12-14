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
   const requestKey=date+':'+game,previous=cache.get(requestKey);let job;
   if(previous&&Date.now()-previous.at<30000)job=previous.promise;else{job=root.GoFigureSocial.worldLeaderboard(game);cache.set(requestKey,{at:Date.now(),promise:job});job.catch(()=>cache.delete(requestKey));}
   const data=await job;
   if(!node.isConnected||node.dataset.rankKey!==key||!eligible()||!unlinked()||root.GoFigureGames.pacificDate()!==date)return;
   const result=prospectiveRank(data,points,{date,possible,game});
   line.textContent=result?`${game==='all'?'Global today':name+' · Global'}: you’d ${result.tied?'tie for':'be'} #${result.rank}`:'Sign in to see how you compare on Global';line.hidden=false;
  }catch{/* Saving remains available when the optional public comparison cannot load. */}
 }
 function mountResult(results,{game,date,score,games,summary}={}){
  if(!results)return;date=results.dataset.gameDate||date;if(date!==root.GoFigureGames?.pacificDate()){const old=results.querySelector('.guest-score-save');if(old){old.querySelector('[data-guest-rank]').hidden=true;old.dataset.rankKey='expired';}return;}
  if(!unlinkedGuestScore(root.localStorage,game,date)){results.querySelector(':scope > .guest-score-save')?.remove();return;}
  const selected=root.GoFigureDailySelection?.isScored(game,date),dayComplete=!!summary?.allComplete,complete=dayComplete&&summary.games.every(g=>unlinkedGuestScore(root.localStorage,g.id,date));
  const node=row(results,{allComplete:complete,context:{game,date,forFun:!selected}});if(!node)return;
  const recommendation=results.querySelector('#other-games'),dailyShare=results.querySelector('.day-finish-share');
  if(!dayComplete&&recommendation)recommendation.after(node);else if(dayComplete&&dailyShare)dailyShare.after(node);else results.querySelector('.scorecard-top')?.after(node);
  if(!selected){node.querySelector('[data-guest-rank]').hidden=true;node.dataset.rankKey='for-fun';}
  else if(complete)rankLine(node,{game:'all',date,points:summary.points,possible:summary.possible});
  else rankLine(node,{game,date,points:score,possible:15});
 }
 function mountHome({games,date,summary}={}){
  const intro=root.document.querySelector('.hub-intro');if(guest()){welcome(intro?.querySelector('.home-intro-title')||intro,{signIn:false});const cue=intro?.querySelector('.guest-play-note');if(cue)cue.hidden=!!summary?.hasActivity;}else intro?.querySelector('.guest-play-note')?.remove();
  const header=root.document.querySelector('.hub-actions');let signIn=header?.querySelector('[data-guest-sign-in]');
  if(eligible()&&!signIn){signIn=root.document.createElement('button');signIn.type='button';signIn.className='guest-sign-in';signIn.dataset.guestSignIn='';signIn.textContent='Sign in';signIn.onclick=()=>open({from:'home_header',context:{intent:'signin',date}});header.querySelector('#today')?.before(signIn);header.classList.add('has-guest-sign-in');}
  if(!eligible()){signIn?.remove();header?.classList.remove('has-guest-sign-in');}
  let host=root.document.querySelector('#guest-home-save');
  const finished=(games||[]).filter(g=>{if(g.status!=='available')return false;try{return root.GoFigureGames.progress(root.localStorage.getItem(g.storageKey)).status==='played'&&JSON.parse(root.localStorage.getItem(g.storageKey)).historyEligible!==false;}catch{return false;}});
  const unclaimed=finished.filter(g=>unlinkedGuestScore(root.localStorage,g.id,date));if(!eligible()||!unclaimed.length){host?.remove();return;}
  if(!host){host=root.document.createElement('div');host.id='guest-home-save';const list=root.document.querySelector('#daily-games'),selected=list.querySelector('.scored-games');if(selected)selected.after(host);else list.append(host);}
  const complete=!!summary?.allComplete&&summary.games.every(g=>unlinkedGuestScore(root.localStorage,g.id,date));const node=row(host,{kind:'home',allComplete:complete,context:{date}});if(node&&unclaimed.length<finished.length)node.querySelector('button').textContent='Save new scores';
  if(node&&complete)rankLine(node,{game:'all',date,points:summary.points,possible:summary.possible});else if(node){node.querySelector('[data-guest-rank]').hidden=true;node.dataset.rankKey='no-daily-rank';}
 }
 function clearExpiredRanks(){
  const today=root.GoFigureGames?.pacificDate();if(!today)return;
  for(const node of root.document.querySelectorAll('.guest-score-save')){const preview=node.dataset.previewGame,unlinked=preview==='all'?root.GoFigureDailySelection?.read(today)?.games?.every(id=>unlinkedGuestScore(root.localStorage,id,today)):unlinkedGuestScore(root.localStorage,preview,today);if(node.dataset.date!==today||!eligible()||!unlinked){node.querySelector('[data-guest-rank]').hidden=true;node.dataset.rankKey='expired';}}
 }
 if(root.document){
  const start=()=>{root.addEventListener('focus',clearExpiredRanks);root.addEventListener('storage',clearExpiredRanks);root.document.addEventListener('visibilitychange',()=>{if(!root.document.hidden)clearExpiredRanks();});
   const midnight=()=>{const now=Date.now(),today=root.GoFigureGames?.pacificDate();if(!today)return;let lo=now,hi=now+27*3600000;while(hi-lo>1000){const mid=Math.floor((hi+lo)/2);if(root.GoFigureGames.pacificDate(new Date(mid))===today)lo=mid;else hi=mid;}root.setTimeout(()=>{cache.clear();clearExpiredRanks();midnight();},Math.max(1000,hi-now+30));};midnight();};
  if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',start,{once:true});else start();
 }
 return {prospectiveRank,unlinkedGuestScore,claimNotice,safeReturnTo,clearExpiredRanks,welcome,mountResult,mountHome,open};
});
