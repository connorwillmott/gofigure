/* A saved daily total and its exact public placement. Never estimates a rank. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;if(root?.document)root.GoFigureDailyStanding=api;})(typeof window==='undefined'?null:window,function(root){
 const contexts=new Map();
 function standing(board,{date,points,possible}){
  if(board?.scope!=='world'||board.start!==date||board.end!==date||board.joined!==true||!Number.isInteger(possible)||possible<15||possible>60||possible%15||board.possible!==possible||board.available!==possible/15||!Number.isInteger(points)||points<0||points>possible||!Array.isArray(board.rows))return null;
  const mine=board.rows.filter(r=>r?.isYou===true);
  if(mine.length!==1)return null;
  const row=mine[0];
  if(row.points!==points||row.played!==possible/15||!Number.isSafeInteger(row.rank)||row.rank<1||!Number.isSafeInteger(board.totalPlayers)||row.rank>board.totalPlayers)return null;
  return {rank:row.rank,text:'#'+row.rank+' on Global today'};
 }
 function eligible(c){return root?.GoFigureSocial?.enabled&&root.GoFigureSocial.user&&!root.GoFigureSocial.identityUncertain&&!root.GoFigureUrlContext?.reviewMode&&c.date===root.GoFigureGames.pacificDate()&&root.GoFigureGames.dailySummary(c.games).allComplete;}
 function remove(host){const c=contexts.get(host);if(c)c.request++;contexts.delete(host);host.querySelector('.daily-standing')?.remove();host.classList.remove('has-daily-standing');const share=host.querySelector('#share-all-scores');if(share)share.className='primary';}
 async function update(host){
  const c=contexts.get(host);if(!c)return;if(!host.isConnected){remove(host);return;}if(!eligible(c)){remove(host);return;}
  // Mounts and social events can also arrive in hidden tabs. Visibility restores the rank.
  if(root.document.hidden)return;
  const social=root.GoFigureSocial,owner=social.user.id,request=++c.request,node=host.querySelector('.daily-standing'),line=node.querySelector('[data-standing-rank]');
  const summary=root.GoFigureGames.dailySummary(c.games),key=[owner,c.date,summary.points,summary.possible].join(':');
  if(c.key!==key){line.textContent='';line.classList.add('standing-pending');c.key=key;}
  try{
   const board=await root.GoFigureLeaderboardUI.globalScores('all');
   if(contexts.get(host)!==c||request!==c.request||social.user?.id!==owner||!eligible(c))return;
   const current=root.GoFigureGames.dailySummary(c.games),result=standing(board,{date:c.date,points:current.points,possible:current.possible});
   line.textContent=result?.text||'See today’s scores';
  }catch{if(contexts.get(host)===c&&request===c.request&&social.user?.id===owner&&eligible(c))line.textContent='See today’s scores';}
  finally{if(contexts.get(host)===c&&request===c.request)line.classList.remove('standing-pending');}
 }
 function mount(host,{games,date,from='home'}={}){
  if(!host)return;const c={games,date,from,request:0},old=contexts.get(host);
  if(!eligible(c)||!root.GoFigureLeaderboardUI?.globalScores){remove(host);return;}
  if(old&&old.date===date&&old.owner===root.GoFigureSocial.user.id){old.games=games;update(host);return;}
  remove(host);c.owner=root.GoFigureSocial.user.id;contexts.set(host,c);
  const node=root.document.createElement('div');node.className='daily-standing daily-standing-'+from;
  node.innerHTML='<p data-standing-rank aria-live="polite"></p><button type="button" data-standing-open>View leaderboard <span aria-hidden="true">↓</span></button>';
  const share=host.querySelector(from==='home'?'#share-day':'#share-all-scores');share.before(node);host.classList.add('has-daily-standing');
  if(from!=='home')share.className='text-button';
  node.querySelector('button').onclick=()=>{if(!eligible(c)){remove(host);root.dispatchEvent(new Event('focus'));return;}root.GoFigureLeaderboardUI.open({selected:'world',game:'all',globalDay:'today',from:'daily-'+from,focusViewer:true,scrollBehavior:from==='home'?'smooth':'instant'});};
  update(host);
 }
 function refresh(){for(const [host,c]of [...contexts]){if(!eligible(c))remove(host);else update(host);}}
 root?.GoFigureSocial?.subscribe(event=>{
  for(const [host,c]of contexts)if(c.owner!==root.GoFigureSocial.user?.id||root.GoFigureSocial.identityUncertain)remove(host);
  if(!root.GoFigureGames?.isPastPrivateResult?.(event,root.GoFigureSocial))refresh();
 });
 root?.addEventListener('focus',refresh);root?.addEventListener('pageshow',refresh);root?.addEventListener('gf-leaderboard-closed',refresh);root?.document?.addEventListener('visibilitychange',()=>{if(!root.document.hidden)refresh();});
 if(root?.document)root.setInterval(()=>{if(!root.document.hidden)refresh();},60000);
 return {standing,mount};
});
