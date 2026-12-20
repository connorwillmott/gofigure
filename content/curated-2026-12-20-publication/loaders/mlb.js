// MLB has an independent Pacific calendar; public query overrides stay disabled.
window.GoFigureCatalog=(async()=>{
 const read=async file=>{const response=await fetch('/mlb/'+file,{cache:'no-cache'});if(!response.ok)throw Error(`Could not load ${file} (${response.status})`);return response.json();};
 const schedule=await read('schedule.json');
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:schedule.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const q=new URLSearchParams(location.search),review=window.GoFigureUrlContext?.reviewMode;
 const day=review&&/^\d+$/.test(q.get('day')||'')?Number(q.get('day')):null;
 const release=day?schedule.releases.find(r=>r.day===day):schedule.releases.find(r=>r.date===today);
 const manifest={releaseSchedule:schedule.releases.map(({id,date})=>({edition:id,date})),timeZone:schedule.timeZone};
 if(!release){document.querySelector('#game').innerHTML='<section class="welcome"><h2>Today’s Baseball game is not scheduled yet</h2><p>Check back soon for the next daily puzzle.</p></section>';return {manifest,sport:'baseball',edition:null,gameDate:today,payload:null};}
 const payload=await read(release.file);if(payload.id!==release.id)throw Error('Scheduled MLB edition does not match its data.');
 if(!Array.isArray(payload.guessNames)||!payload.guessNames.length)payload.guessNames=await read(payload.playerCatalog||'players.json');
 return {manifest,sport:'baseball',edition:payload.id,gameDate:release.date,themeLabel:release.themeLabel,payload,shareReferral:!!window.GoFigureUrlContext?.shareReferral};
})().catch(error=>{
  if (!window.GoFigureUrlContext?.reviewMode) window.GoFigureAnalytics?.track("game_load_failed", {game_id: "mlb", stage: "catalog", reason: error?.name === "TypeError" ? "network" : "service", will_retry: false});console.error('Go Figure Baseball could not load:',error);document.querySelector('#game').innerHTML='<p role="alert">The Baseball puzzle couldn’t load. Check your connection and reload.</p>';return {payload:null};});
