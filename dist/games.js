(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.GoFigureGames=api;})(typeof globalThis==='undefined'?this:globalThis,function(){
  const definitions=[
    {id:'country',name:'World',shareIcon:'🌍',href:'/world/',icon:'/game-icons/country.svg',calendar:'/content/manifest.json'},
    {id:'pop',name:'Pop Culture',shareIcon:'🎬',href:'/pop/',icon:'/game-icons/pop.svg',calendar:'/pop/schedule.json'},
    {id:'history',name:'History',shareIcon:'🏛️',href:'/history/',icon:'/game-icons/history.svg',calendar:'/history/schedule.json',launchDate:'2026-12-14'},
    {id:'nature',name:'Nature & Science',shareIcon:'🌿',href:'/nature/',icon:'/game-icons/nature.svg',calendar:'/nature/schedule.json',launchDate:'2026-12-14'},
    {id:'nfl',name:'NFL',shareIcon:'🏈',href:'/nfl/',icon:'/game-icons/nfl.svg',calendar:'/nfl/schedule.json'},
    {id:'mlb',name:'MLB',shareIcon:'⚾',href:'/mlb/',icon:'/game-icons/mlb.svg',calendar:'/mlb/schedule.json'}
  ];
  const caps=[1,2,3,4,5],secondChanceCaps=[2,2,2,4,5];let cachedDate,cachedGames,recommendationHistoryKey,recommendationHistory;
  function pacificDate(now=new Date()){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);}
  // The results API imports a past private score into personal history only.
  // Keep the normal refresh path for incomplete events and identity changes.
  function isPastPrivateResult(event,social) {
    if(event?.type!=='result_saved'||event.status!=='private'||!event.owner||
       event.owner!==social?.user?.id||social.identityUncertain||!definitions.some(g=>g.id===event.game))return false;
    const date=event.date;
    if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
    const time=Date.parse(date+'T12:00:00Z');
    return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===date&&date<pacificDate();
  }
  function themeName(game,value=''){
    const theme=String(value||'');if(game!=='pop')return theme;
    const [name,...rest]=theme.split(' · ');
    if(name==='The Muppets'&&rest.includes('A Christmas Carol'))return 'The Muppet Christmas Carol';
    if(name==='Pirates')return 'Pirates of the Caribbean';
    const year=rest.join(' ').match(/\b(?:19|20)\d{2}\b/)?.[0];
    return year&&!name.includes(year)?name+' '+year:name;
  }
  function storageKey(id,edition,payload){return id==='country'?`go-figure-country-v5-${edition}${payload.revision?`-r${payload.revision}`:''}`:`go-figure-${id==='nfl'?'football':id}-v${payload.revision||1}-${edition}`;}
  function progress(raw){
    try{const s=typeof raw==='string'?JSON.parse(raw):raw;if(!s||!Number.isInteger(s.index)||s.index<0||s.index>5||!Array.isArray(s.rounds)||s.rounds.length!==5)return {status:'new'};
      if(!s.rounds.every((r,i)=>r&&Array.isArray(r.guesses)&&(r.score===null||Number.isInteger(r.score)&&r.score>=0&&r.score<=(s.scoringVersion===2?secondChanceCaps:caps)[i])))return {status:'new'};
      if(s.index===5&&s.rounds.every(r=>r.score!==null))return {status:'played',score:s.rounds.reduce((n,r)=>n+r.score,0)};
      if(s.index===5)return {status:'new'};
      const score=s.rounds.reduce((n,r,i)=>n+(Number.isInteger(r.score)?r.score:i===4&&Array.isArray(r.hits)?Math.min(5,new Set(r.hits.filter(h=>Number.isInteger(h)&&h>=0)).size):0),0);
      return {status:'started',round:s.index+1,score};
    }catch{return {status:'new'};}
  }
  function releaseFor(id,calendar,date){
    if(id==='country'){const r=calendar.releaseSchedule?.find(r=>r.date===date);const entry=[...(calendar.editions||[]),...(calendar.themeEditions||[])].find(e=>e.id===r?.edition);return entry?{edition:entry.id,file:'/content/'+entry.file}:null;}
    const r=calendar.releases?.find(r=>r.date===date);return r?{edition:r.edition||r.id,file:(definitions.find(g=>g.id===id)?.href || '/'+id+'/')+r.file,...(r.themeLabel?{themeLabel:r.themeLabel}:{})}:null;
  }
  async function loadDailyGames(now=new Date()){
    const date=pacificDate(now);if(date===cachedDate&&cachedGames)return cachedGames;
    const read=async (url,gameId,stage)=>{for(let attempt=0;attempt<2;attempt++){try{const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw Object.assign(Error('Could not load '+url),{permanent:r.status>=400&&r.status<500&&![408,429].includes(r.status)});const payload=await r.json();if(attempt)globalThis.GoFigureAnalytics?.track('game_load_recovered',{game_id:gameId,stage,retry_number:attempt});return payload;}catch(error){globalThis.GoFigureAnalytics?.track('game_load_failed',{game_id:gameId,stage,reason:error?.name==='TypeError'?'network':error?.permanent?'unavailable':'service',retry_number:attempt,will_retry:!attempt&&!error.permanent});if(attempt||error.permanent)throw error;}}};
    cachedDate=date;cachedGames=Promise.all(definitions.filter(game=>!game.launchDate||date>=game.launchDate).map(async game=>{try{const calendar=await read(game.calendar,game.id,'schedule'),release=releaseFor(game.id,calendar,date);if(!release)return {...game,date,status:'unavailable'};const payload=await read(release.file,game.id,'edition');return {...game,date,edition:release.edition,theme:themeName(game.id,release.themeLabel||payload.theme||''),payload,storageKey:storageKey(game.id,release.edition,payload),status:'available'};}catch{return {...game,date,status:'error'};}}));return cachedGames;
  }
  function withProgress(game,storage){
    if(game.status!=='available')return game;
    const account=globalThis.GoFigureSocial?.user,official=account&&globalThis.GoFigureSocial.results?.[game.id+':'+game.date];
    if(official&&Number.isInteger(official.score)&&official.score>=0&&official.score<=15&&official.edition===game.edition)return {...game,status:'played',score:official.score};
    // History already lives in the current account's storage namespace. A cached
    // accepted release can render immediately, even when no playable state is local.
    if(account){
      const history=globalThis.GoFigureHistory, id=game.id+':'+game.date;
      const saved=history?.readRelease ? history.readRelease(storage,id) : history?.read(storage).records[id];
      if(saved?.release===id&&saved.game===game.id&&saved.edition===game.edition&&saved.date===game.date)return {...game,status:'played',score:saved.score};
    }
    try{return {...game,...progress(storage.getItem(game.storageKey))};}catch{return {...game,status:'new'};}
  }
  function syncHistory(games,{storage}={}) {
    const history=typeof globalThis==='undefined'?null:globalThis.GoFigureHistory;
    if(!history || (typeof window!=='undefined' && window.GoFigureUrlContext?.reviewMode))return;
    if(storage===undefined)try{storage=globalThis.GoFigureStorage||localStorage;}catch{return;}
    history.importSavedCompletions(storage);
    const date=pacificDate();
    for(const game of games){
      if(game.date!==date)continue;
      try{if(JSON.parse(storage.getItem(game.storageKey))?.historyEligible===false)continue;}catch{}
      const saved=withProgress(game,storage);
      let complete=saved.status==='played';
      if(saved.status==='started' && saved.round===5)try{complete=JSON.parse(storage.getItem(game.storageKey)).rounds.every(round=>round.score!==null);}catch{}
      if(complete)history.recordCompletion({storage,game:game.id,edition:game.edition,score:saved.score,date});
    }
  }
  const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function loadingCard(g){
    return `<article class="game-tile is-loading" data-game="${g.id}" data-progress-state="loading" aria-busy="true"><img class="game-icon" src="${g.icon}" alt="" width="154" height="97"><div class="game-identity"><h2>${escape(g.name)}</h2><p><span class="skeleton-line skeleton-theme" aria-hidden="true"></span></p></div><div class="game-status"><span class="skeleton-line skeleton-score" aria-hidden="true"></span></div><div class="game-action skeleton-action" aria-hidden="true"><span class="skeleton-line"></span></div></article>`;
  }
  function cards(games,{exclude,storage,prioritize=false,checkingProgress=false,syncFailed=false,excludePlayed=false}={}){
    if(storage===undefined)try{storage=globalThis.GoFigureStorage||localStorage;}catch{storage=null;}
    let items=games.filter(g=>g.id!==exclude).map(g=>{const saved=withProgress(g,storage);return checkingProgress&&saved.status==='new'?{...saved,status:'checking'}:saved;});
    if(excludePlayed)items=items.filter(g=>g.status!=='played');
    if(prioritize){const priority={started:0,new:1,played:2,unavailable:3,error:4};items.sort((a,b)=>priority[a.status]-priority[b.status]);}
    return items.map(g=>{if(g.status==='loading')return loadingCard(g);const played=g.status==='played',started=g.status==='started',available=played||started||g.status==='new'||g.status==='checking';const label=played?'Review':started?'Continue':['error','checking'].includes(g.status)?'Open':'Play';
      const forFun=!!globalThis.GoFigureDailySelection?.read(g.date)?.locked&&!globalThis.GoFigureDailySelection.isScored(g.id,g.date);
      const status=g.status==='checking'?(syncFailed?'<span class="score-unavailable">Score unavailable</span>':'<span class="skeleton-sr">Checking scores…</span><span class="skeleton-line skeleton-score" aria-hidden="true"></span>'):g.status==='loading'?'<span>Loading…</span>':played?`<span>Played</span><strong class="game-score">${g.score}/15</strong>`:started?`<span>Round ${g.round} of 5</span><strong class="game-score">${g.score}/15</strong>`:g.status==='unavailable'?'<span>Not scheduled</span>':g.status==='error'?'<span>Couldn’t load</span>':'<span>Not played</span>';
      return `<article class="game-tile ${played?'is-played':g.status==='checking'?'is-checking':available?'is-available':'is-unavailable'}" data-game="${g.id}" data-progress-state="${g.status}"><img class="game-icon" src="${g.icon}" alt="" width="154" height="97"><div class="game-identity"><h2>${g.name}</h2><p>${escape(g.theme|| (g.status==='loading'?'\u00a0':g.status==='error'?'Try opening the game':'Check back soon'))}</p></div><div class="game-status">${forFun?'<span class="for-fun-label">For fun</span>':''}${status}${g.status==='loading'||g.status==='checking'||(!played&&!started&&!(globalThis.GoFigureHistory?.stats(storage,g.id)?.played>0))?'':`<button type="button" class="score-history-link" data-score-history="${g.id}" aria-label="Your ${g.name} scores">History</button>`}</div>${g.status==='unavailable'||g.status==='loading'?'':`<a class="game-action" href="${g.href}" data-game-id="${g.id}" data-edition="${escape(g.edition||'')}" data-progress="${g.status}" aria-label="${label} ${g.name}">${label}<span aria-hidden="true">→</span></a>`}</article>`;
    }).join('');
  }
  function dailySummary(games,{storage,checkingProgress=false}={}) {
    if(storage===undefined)try{storage=globalThis.GoFigureStorage||localStorage;}catch{storage=null;}
    const date=games[0]?.date||pacificDate(),selection=globalThis.GoFigureDailySelection?.read(date);
    const needsChoice=date>='2026-12-14';
    const items=games.filter(g=>g.status!=='unavailable'&&(!g.launchDate||date>=g.launchDate)&&(!needsChoice||selection?.locked&&selection.games.includes(g.id))).map(g=>withProgress(g,storage));
    const incomplete=needsChoice&&!selection?.locked||items.some(g=>g.status==='error'||g.status==='loading'||checkingProgress&&g.status==='new');
    const available=items.filter(g=>['new','started','played'].includes(g.status));
    return {games:available,points:available.reduce((sum,g)=>sum+(g.score||0),0),possible:available.length*15,
      incomplete,allComplete:!incomplete&&available.length>0&&available.every(g=>g.status==='played'),hasActivity:available.some(g=>g.status==='started'||g.status==='played')};
  }
  function shareDateLabel(date=pacificDate()) {
    return new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'}).format(new Date(date+'T00:00:00Z'));
  }
  function gameShareText({game,date=pacificDate(),theme='',rounds,pointsByRound=[2,2,2,4,5]}) {
    const definition=definitions.find(item=>item.id===game);
    if(!definition || !Array.isArray(rounds) || rounds.length!==5)return '';
    const scores=rounds.map(round=>Number.isFinite(round.score)?round.score:0);
    const total=scores.reduce((sum,score)=>sum+score,0),possible=pointsByRound.reduce((sum,score)=>sum+score,0);
    const squares=scores.map((score,index)=>score===pointsByRound[index]?'🟩':score>0?'🟨':'❌').join(' ');
    const forFun=globalThis.GoFigureDailySelection?.read(date)?.locked&&!globalThis.GoFigureDailySelection.isScored(game,date);
    return [`Go Figure: ${definition.name} · ${shareDateLabel(date)}${forFun?' · For fun':''}`,themeName(game,theme),`I scored ${total}/${possible}. Can you beat me?`,squares,`https://playgofigure.com${definition.href}?ref=scorecard`].filter(Boolean).join('\n');
  }
  function dailyShareText(summary,date=pacificDate()) {
    if(summary.incomplete||!summary.games.length)return '';
    const label=shareDateLabel(date);
    const lines=summary.games.map(g=>`${g.shareIcon||'🎮'} ${definitions.find(item=>item.id===g.id)?.name||g.name}: ${g.status==='new'?'Not played':`${g.score}/15${g.status==='started'?' · Playing':''}`}`);
    return [`Go Figure · ${label}`,...lines,`Total: ${summary.points}/${summary.possible}`,'Can you beat me?','https://playgofigure.com/?ref=scorecard'].join('\n');
  }
  function bindTracking(container,from){if(container.dataset.gameLinksBound)return;container.dataset.gameLinksBound='true';container.addEventListener('click',e=>{const link=e.target.closest('[data-game-id]');if(link)window.GoFigureAnalytics?.track('game_selected',{game:link.dataset.gameId,edition:link.dataset.edition,from,status:link.dataset.progress});});}
  function shareDailyScores(games,date,{status,field,from='home',requireComplete=false}={}) {
    const summary=dailySummary(games);
    if(date!==pacificDate()||summary.incomplete||!summary.hasActivity||requireComplete&&!summary.allComplete)return false;
    window.GoFigureAnalytics?.track('scorecard_share_clicked',{
      share_scope:'day',edition:'daily-summary',from,date,total_points:summary.points,
      points_possible:summary.possible,games_available:summary.games.length
    });
    // Stay inside the click gesture for iOS/Android native sharing.
    window.GoFigureShare.shareText({text:dailyShareText(summary,date),status,field,label:'Scores'});
    return true;
  }
  async function mountRecommendations(container,exclude) {
    if(!container)return;
    container.dataset.exclude=exclude;
    const results=document.querySelector('#game .results');
    if(!results)return;
    const date=pacificDate(),social=globalThis.GoFigureSocial;
    if(social?.user){
      const key=social.user.id+':'+date;
      if(recommendationHistoryKey!==key){recommendationHistoryKey=key;recommendationHistory=social.syncHistory().catch(()=>{recommendationHistoryKey=null;});}
      await recommendationHistory;
    }
    await globalThis.GoFigureDailySelection?.load(date,{force:!!social?.user});
    const games=await loadDailyGames();
    if(document.querySelector('#game .results')!==results)return;
    if(date!==pacificDate())return mountRecommendations(container,exclude);
    container.dataset.date=date;
    syncHistory(games);
    window.GoFigureHistoryUI?.bindStats(container);
    const summary=dailySummary(games),complete=summary.allComplete;
    globalThis.GoFigureAvatarNotice?.consider({date,complete,checking:false});
    let bar=results.querySelector('.day-finish-share');
    if(complete&&!bar){
      results.querySelector('.scorecard-top').insertAdjacentHTML('afterend',
        '<section class="day-finish-share" aria-label="Daily scores"><div><span class="day-finish-label">You’re done for today</span><strong class="day-finish-points"><span data-day-points></span></strong></div><button type="button" class="primary" id="share-all-scores">Share all scores</button></section>');
      bar=results.querySelector('.day-finish-share');
    }
    if(bar){
      bar.hidden=!complete;
      bar.querySelector('.day-finish-label').textContent=summary.games.length===4?'Your four:':'Your games:';
      bar.querySelector('[data-day-points]').textContent=`${summary.points} / ${summary.possible}`;
      bar.querySelector('#share-all-scores').onclick=()=>{
        if(!shareDailyScores(games,date,{status:results.querySelector('#copy-status'),field:results.querySelector('#share-text'),from:'scorecard',requireComplete:true})){
          results.querySelector('#copy-status').textContent='Daily scores have changed. Updating…';
          mountRecommendations(container,exclude);
        }
      };
    }
    results.classList.toggle('is-daily-complete',complete);
    const report=results.querySelector('.scorecard-breakdown'),secondary=results.querySelector('.scorecard-secondary'),awards=results.querySelector('.scorecard-achievements');
    if(complete){if(secondary)report.append(secondary);if(awards)report.append(awards);}else{if(secondary)report.after(secondary);if(awards)secondary.after(awards);}
    if(bar)globalThis.GoFigureDailyStanding?.mount(bar,{games,date,from:'scorecard'});
    if(complete)window.GoFigurePlayerMoments?.decorateFinish(bar,date);
    window.GoFigurePlayerMoments?.mountResult(results,exclude,date,games.find(g=>g.id===exclude)?.edition);
    const copy=results.querySelector('#copy');
    copy.className='text-button';
    copy.textContent=complete?'Share this game':'Share score';
    copy.closest('.controls').classList.toggle('has-daily-share',complete);
    const choice=globalThis.GoFigureDailySelection?.read(date),extras=games.filter(g=>choice?.locked&&!choice.games.includes(g.id)&&g.status!=='unavailable');
    container.hidden=complete&&!extras.length;
    document.body.classList.remove('has-other-games');
    if(complete){const remaining=cards(extras,{exclude,excludePlayed:true});container.hidden=!remaining;container.innerHTML='<h2>Play for fun</h2><div class="game-menu">'+remaining+'</div>';bindTracking(container,'scorecard');globalThis.GoFigureGuestScores?.mountResult(results,{game:exclude,date,score:summary.games.find(g=>g.id===exclude)?.score,games,summary});return;}
    const selected=choice?.locked?games.filter(g=>choice.games.includes(g.id)):games;
    container.innerHTML='<h2>Play next</h2><div class="game-menu">'+cards(selected,{exclude,prioritize:true})+'</div>';
    results.querySelector('.scorecard-top').after(container);
    const menu=container.querySelector('.game-menu'), alternatives=[...menu.children].slice(1);
    if(alternatives.length){const more=document.createElement('details');more.className='next-game-alternatives';more.innerHTML='<summary>More games</summary><div class="game-menu"></div>';more.querySelector('.game-menu').append(...alternatives);container.append(more);}
    for(const tile of container.querySelectorAll('.game-tile')){const action=tile.querySelector('.game-action');if(action){const arrow=document.createElement('span');arrow.setAttribute('aria-hidden','true');arrow.textContent='→';action.replaceChildren(document.createTextNode(action.getAttribute('aria-label')+' '),arrow);}}
    bindTracking(container,'scorecard');
    globalThis.GoFigureGuestScores?.mountResult(results,{game:exclude,date,score:summary.games.find(g=>g.id===exclude)?.score,games,summary});
  }
  if(typeof window!=='undefined'&&window.addEventListener){const refresh=()=>{const c=document.querySelector('#other-games');if(c&&c.dataset.exclude&&document.querySelector('#game .results'))mountRecommendations(c,c.dataset.exclude);};window.addEventListener('storage',refresh);window.addEventListener('pageshow',refresh);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});setInterval(()=>{const c=document.querySelector('#other-games');if(!document.hidden&&c?.dataset.date&&c.dataset.date!==pacificDate())refresh();},60000);}
  return {definitions,pacificDate,isPastPrivateResult,storageKey,progress,themeName,releaseFor,loadDailyGames,cards,syncHistory,dailySummary,gameShareText,dailyShareText,shareDailyScores,bindTracking,mountRecommendations};
});
