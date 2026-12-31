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
 // Reuse the formatter, but read a fresh date when a fallback or medal needs it.
 let pacificFormatter;
 function pacificToday(){
  pacificFormatter ||= new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'});
  return pacificFormatter.format(new Date());
 }
 function rank(row,{scope='friends',day='today',data={},today}={}){
  const value=esc(row.rank??'—'),place=row.rank;
  if(!Number.isInteger(place)||place<1||place>3||!(row.played>0))return value;
  // The displayed Global day can differ from the device's calendar date.
  if(scope==='world'&&data.start==='2026-12-25'&&data.end===data.start){
   const [icon,name]=[['🎅','Santa'],['🧝','Elf'],['🛷','Sleigh']][place-1];
   return '<span class="leaderboard-podium-rank" role="img" aria-label="Rank '+value+', '+name+'"><span class="leaderboard-podium-number">'+value+'</span><span aria-hidden="true">'+icon+'</span></span>';
  }
  const final=scope==='world'&&['yesterday','2','3','4','5','6','7'].includes(day)&&data.start===data.end&&/^\d{4}-\d{2}-\d{2}$/.test(data.end||'')&&data.end<(today===undefined?pacificToday():today);
  if(!final)return value;
  const label=['','Gold','Silver','Bronze'][place],fill=['','#ffd34b','#c6ccd7','#d7a16c'][place];
  return '<span class="leaderboard-podium-rank"><span class="leaderboard-podium-number">'+value+'</span><svg class="leaderboard-podium-medal" viewBox="0 0 20 24" role="img" aria-label="'+label+' medal"><path d="M4 1h5l4 9-5 2zM11 1h5l-4 11-5-2z" fill="var(--paper)" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/><circle cx="10" cy="15" r="7" fill="'+fill+'" stroke="currentColor" stroke-width="1.1"/><path d="m10 11 1.05 2.2 2.45.35-1.75 1.7.4 2.4L10 16.5l-2.15 1.15.4-2.4-1.75-1.7 2.45-.35Z" fill="currentColor"/></svg></span>';
 }
 function viewKey(scope,game,period,data={}){
  const today=data.start&&data.end?undefined:pacificToday();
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
 return {games,viewKey,rank,score,bind};
});
