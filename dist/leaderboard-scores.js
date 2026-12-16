/* One inline score disclosure shared by compact and expanded leaderboards. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.GoFigureLeaderboardScores=api;})(typeof window==='undefined'?null:window,function(root){
 const names={country:'World',pop:'Pop Culture',history:'History',nature:'Nature & Science',nfl:'NFL',mlb:'MLB'},ids=Object.keys(names);
 const icons={country:'🌍',pop:'🎬',history:'🏛️',nature:'🌿',nfl:'🏈',mlb:'⚾'};
 const icon=id=>root?.GoFigureGames?.definitions?.find(g=>g.id===id)?.shareIcon||icons[id];
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function games(row){
  if(!Array.isArray(row.games)||!row.games.length||row.games.length>ids.length)return [];
  const seen=new Set();for(const g of row.games){if(!ids.includes(g.game)||seen.has(g.game)||!Number.isInteger(g.points)||!Number.isInteger(g.played)||g.played<1||!Number.isInteger(g.possible)||g.possible!==15*g.played||g.points<0||g.points>g.possible)return [];seen.add(g.game);}
  if(row.games.reduce((n,g)=>n+g.points,0)!==row.points||row.games.reduce((n,g)=>n+g.played,0)!==row.played)return [];
  return [...row.games].sort((a,b)=>ids.indexOf(a.game)-ids.indexOf(b.game));
 }
 function viewKey(scope,game,period,data={}){
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  return JSON.stringify([scope,game,scope==='world'?(['yesterday','2','3','4','5','6','7'].includes(period)?period:'today'):period,data.start||today,data.end||today]);
 }
 function score(row,{possible,prefix,index,view='',expanded=new Set(),enabled=true}={}){
  const value=row.played?row.points+'/'+possible:'—',list=enabled?games(row):[];
  if(!list.length)return {value:'<strong>'+esc(value)+'</strong>',details:''};
  const id=prefix+'-scores-'+index,key=JSON.stringify([view,row.playerId||row.id||row.name]),open=expanded.has(key);
  return {value:'<button type="button" class="leaderboard-score-toggle" id="'+id+'-toggle" aria-label="Game scores for '+esc(row.name)+': '+esc(row.points)+' out of '+esc(possible)+' points" aria-expanded="'+open+'" aria-controls="'+id+'" data-score-key="'+esc(key)+'"><strong>'+esc(value)+'</strong><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>',details:'<tr id="'+id+'" class="leaderboard-game-details"'+(open?'':' hidden')+'><td aria-hidden="true"></td><td colspan="2"><div class="leaderboard-game-list"><p>Scored games</p><ul aria-label="Games counted for '+esc(row.name)+'">'+list.map(g=>'<li><span><span class="leaderboard-game-icon" aria-hidden="true">'+esc(icon(g.game))+'</span>'+names[g.game]+'</span><strong>'+g.points+'/'+g.possible+'</strong></li>').join('')+'</ul></div></td></tr>'};
 }
 function bind(host,expanded=new Set()){
  host.querySelectorAll('[data-score-key]').forEach(button=>{const panel=host.querySelector('#'+button.getAttribute('aria-controls'));if(!panel)return;button.onclick=()=>{const open=button.getAttribute('aria-expanded')!=='true';button.setAttribute('aria-expanded',String(open));panel.hidden=!open;if(open){expanded.add(button.dataset.scoreKey);const list=panel.querySelector('.leaderboard-game-list');if(!root?.matchMedia?.('(prefers-reduced-motion: reduce)').matches)list?.animate?.([{opacity:0,transform:'translateY(-3px)'},{opacity:1,transform:'none'}],{duration:140,easing:'ease-out'});}else expanded.delete(button.dataset.scoreKey);};});
 }
 return {games,viewKey,score,bind};
});
