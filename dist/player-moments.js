/* Small personal acknowledgments, separate from the achievement collection. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.GoFigurePlayerMoments=api;})(typeof window==='undefined'?null:window,function(root){
 const names={country:'World',pop:'Pop Culture',history:'History',nature:'Nature & Science',nfl:'NFL',mlb:'MLB'};let tomorrowCache,latestAwards=[],resultContext;
 function personalBest(records,game,score,date,edition){
  if(!names[game]||!Number.isInteger(score)||score<0||score>15)return null;
  const previous=Object.values(records||{}).filter(r=>r&&r.game===game&&Number.isInteger(r.score)&&r.score>=0&&r.score<=15&&(r.date?r.date<date:r.edition!==edition));
  return previous.length&&score>Math.max(...previous.map(r=>r.score))?`Your best ${names[game]} score yet`:null;
 }
 function nod({records,game,score,date,edition,rounds=[]}){
  return personalBest(records,game,score,date,edition)||(rounds[3]?.score===4?'Perfect order. Every pair right.':rounds[4]?.score===5?'Five guesses. Five finds.':rounds.slice(0,2).length===2&&rounds.slice(0,2).every(r=>r.score===2&&r.choiceAttempts?.length===1)?'Both opening rounds on the first try.':null);
 }
 function friendNod(board){
  const mine=board?.rows?.find(r=>r.id===board.viewer);if(!mine||!board.available||mine.played!==board.available)return null;
  const ties=board.rows.filter(r=>r.id!==board.viewer&&r.played===board.available&&r.points===mine.points);
  if(!ties.length)return null;
  return ties.length===1?`You and ${ties[0].name} tied at ${mine.points}/${board.possible}`:`You and ${ties.length} friends tied at ${mine.points}/${board.possible}`;
 }
 async function tomorrowThemes(date){
  if(tomorrowCache?.date===date)return tomorrowCache.promise;
  const next=new Date(Date.parse(date+'T12:00:00Z')+86400000).toISOString().slice(0,10),games=root.GoFigureGames;
  const read=async url=>{const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw Error('unavailable');return r.json();};
  const promise=Promise.all(games.definitions.map(async game=>{try{const calendar=await read(game.calendar),release=games.releaseFor(game.id,calendar,next);if(!release)return null;const payload=await read(release.file),theme=games.themeName(game.id,release.themeLabel||payload.theme||'').trim();return theme?{name:game.name,theme}:null;}catch{return null;}}));
  tomorrowCache={date,promise};return promise;
 }
 async function mountTomorrow(host,date){
  if(!host)return;host.hidden=true;const rows=await tomorrowThemes(date);if(!host.isConnected||date!==root.GoFigureGames.pacificDate())return;
  const available=rows.filter(Boolean);if(!available.length)return;host.replaceChildren();const h=document.createElement('h3');h.textContent='Tomorrow’s games';host.append(h);
  const list=document.createElement('dl');for(const row of available){const wrap=document.createElement('div'),name=document.createElement('dt'),theme=document.createElement('dd');name.textContent=row.name;theme.textContent=row.theme;wrap.append(name,theme);list.append(wrap);}host.append(list);host.hidden=false;
 }
 async function mountResult(results,game,date,edition){
  if(!results||!root||root.GoFigureUrlContext?.reviewMode)return;
  resultContext={results,game,date,edition};
  const initialOwner=root.GoFigureSocial?.user?.id||null;
  let storage;try{storage=root.GoFigureStorage||root.localStorage;}catch{}
  const definition=root.GoFigureGames.definitions.find(g=>g.id===game);if(!definition)return;
  const games=await root.GoFigureGames.loadDailyGames(),current=games.find(g=>g.id===game);let saved;try{saved=JSON.parse(storage?.getItem(current?.storageKey));}catch{}
  const score=root.GoFigureSocial?.results?.[game+':'+date]?.score??(saved?.rounds?.every(r=>Number.isInteger(r.score))?saved.rounds.reduce((sum,r)=>sum+r.score,0):null);
  const text=nod({records:root.GoFigureHistory?.read(storage).records,game,score,date,edition,rounds:saved?.rounds});
  if((root.GoFigureSocial?.user?.id||null)!==initialOwner||!results.isConnected||date!==root.GoFigureGames.pacificDate())return;
  let node=results.querySelector('.personal-score-nod');if(text&&!node){node=document.createElement('p');node.className='personal-score-nod';results.querySelector('.scorecard-top').append(node);}if(node)node.textContent=text||'';
  const social=root.GoFigureSocial;if(!social?.user)return;const owner=social.user.id;
  try{const complete=!!results.querySelector('.day-finish-share:not([hidden])');const board=await social.api('leaderboard',{query:{game:complete?'all':game,period:'today'}});if(social.user?.id!==owner||!results.isConnected)return;const message=friendNod(board);let line=results.querySelector('.friend-score-nod');if(message&&!line){line=document.createElement('p');line.className='friend-score-nod';const parent=complete?results.querySelector('.day-finish-share'):results.querySelector('.scorecard-top');const preview=parent.querySelector('.finish-tomorrow,.tomorrow-preview');if(preview)preview.before(line);else parent.append(line);}if(line)line.textContent=message||'';}catch{/* Optional comparison never blocks play or sharing. */}
 }
 function decorateFinish(host,date){
  if(!host)return;let details=host.querySelector('.finish-tomorrow');if(!details){details=document.createElement('details');details.className='finish-tomorrow';details.hidden=true;details.innerHTML='<summary>Tomorrow’s games</summary><section class="tomorrow-preview" hidden></section>';host.append(details);}const preview=details.querySelector('.tomorrow-preview');mountTomorrow(preview,date).then(()=>{if(details.isConnected)details.hidden=preview.hidden;});
  let earned=host.querySelector('.finish-new-awards');if(!earned){earned=document.createElement('p');earned.className='finish-new-awards';details.before(earned);}earned.hidden=!latestAwards.length;earned.textContent=latestAwards.length?'New achievements: '+latestAwards.slice(0,3).map(a=>a.name).join(' · ')+(latestAwards.length>3?' +'+(latestAwards.length-3)+' more':''):'';
 }
 let account=root?.GoFigureSocial?.user?.id||null;root?.GoFigureSocial?.subscribe(event=>{const next=root.GoFigureSocial.user?.id||null;if(next!==account){account=next;latestAwards=[];document.querySelectorAll('.finish-new-awards,.friend-score-nod,.personal-score-nod').forEach(el=>el.remove());}else if(event?.type==='result_saved'&&event.status==='accepted'&&resultContext?.results.isConnected){const c=resultContext;mountResult(c.results,c.game,c.date,c.edition);}});
 root?.addEventListener('gf-achievements-earned',event=>{latestAwards=event.detail||[];document.querySelectorAll('.day-finish-share:not([hidden])').forEach(host=>decorateFinish(host,root.GoFigureGames.pacificDate()));});
 return {personalBest,nod,friendNod,tomorrowThemes,mountTomorrow,mountResult,decorateFinish};
});
