(async () => {
  await window.GoFigureSocial?.ready;
  let historyPending=false, historyFailed=false, syncVersion=0;
  async function syncScores(){
    const social=window.GoFigureSocial,owner=social?.user?.id,version=++syncVersion;
    historyPending=!!owner;
    historyFailed=false;
    if(!owner)return;
    let failed=false;
    try{await social.syncHistory();}catch{failed=true;}
    // Once accepted scores arrive, a failed import of old games cannot
    // revoke today's total. Older clients may finish without an event.
    if(version!==syncVersion||owner!==social.user?.id||!historyPending)return;
    historyPending=false;
    historyFailed=failed;
    refresh({reuseSelection:true});
  }
  const api = window.GoFigureGames;
  const selection = window.GoFigureDailySelection;
  const loading = window.GoFigureHomeLoading;
  let choosingDate, chosen = new Set(), locking = false;
  const esc = value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const container = document.querySelector('#daily-games');
  const total = document.querySelector('#daily-total');
  const points = document.querySelector('#daily-points');
  const share = document.querySelector('#share-day');
  const status = document.querySelector('#daily-share-status');
  let refreshing = false, shownDate, shownGames = [];
  function showTotal(summary) {
    total.hidden = (!summary.hasActivity&&!(shownDate>=selection?.LAUNCH&&selection?.read(shownDate)?.locked)) || summary.incomplete || !summary.possible;
    points.textContent = summary.incomplete ? '—' : `${summary.points} / ${summary.possible}`;
    share.disabled = summary.incomplete || !summary.hasActivity;
    const signature=JSON.stringify([shownDate,summary.points,summary.possible,summary.incomplete,summary.games.map(g=>[g.id,g.status,g.score])]);
    if(total.dataset.scoreSignature!==signature){if(status.dataset.selectionNotice!==shownDate)status.textContent='';total.dataset.scoreSignature=signature;}
    if(summary.incomplete)status.textContent='Couldn’t load all scores.';
    const complete=summary.allComplete;
    window.GoFigureDailyStanding?.mount(total,{games:shownGames,date:shownDate,from:'home'});
    total.classList.toggle('home-day-finish',complete);
    document.body.classList.toggle('day-complete',complete);
    const intro=document.querySelector('.hub-intro');
    intro.querySelector('h1').textContent=complete?(shownDate>=selection?.LAUNCH&&!selection?.read(shownDate)?.implicit?'Your four:':'Done for today'):'Today’s games';
    intro.querySelector(':scope > p').textContent=shownDate>=selection?.LAUNCH?(selection?.read(shownDate)?.implicit?'All available games count today.':'Your four count toward today’s score. Extras are for fun.'):'Pick a game. Five rounds each.';
    intro.querySelector(':scope > p').hidden=complete;
    total.querySelector('.daily-total-label').hidden=complete;
    const streakHost=document.querySelector('#daily-streak');
    if(complete)total.append(streakHost);else intro.after(streakHost);
    const streak=window.GoFigureHistoryUI?.mountStreak(streakHost,{compact:complete});
    streakHost.hidden=!(streak?.best>0||streak?.current>0);
    let tomorrow=document.querySelector('#home-tomorrow');
    if(complete&&tomorrow&&tomorrow.dataset.date!==shownDate){tomorrow.remove();tomorrow=null;}
    if(complete&&!tomorrow){
      tomorrow=document.createElement('details');tomorrow.id='home-tomorrow';tomorrow.dataset.date=shownDate;tomorrow.className='home-tomorrow';tomorrow.hidden=true;
      tomorrow.innerHTML='<summary>Tomorrow’s games</summary><section class="tomorrow-preview" hidden></section>';
      document.querySelector('.home-play-area').after(tomorrow);
      window.GoFigurePlayerMoments?.mountTomorrow(tomorrow.querySelector('.tomorrow-preview'),shownDate).then(()=>{if(tomorrow.isConnected)tomorrow.hidden=tomorrow.querySelector('.tomorrow-preview').hidden;});
    }else if(!complete)tomorrow?.remove();
  }
  function renderPicker(games,date) {
    loading?.finish();loading?.remember({date,games:games.filter(g=>g.status!=='unavailable'),picker:true});
    if(choosingDate!==date){choosingDate=date;chosen=new Set();}
    document.body.classList.remove('day-complete');document.body.classList.add('is-choosing-four');
    total.hidden=true;share.disabled=true;document.querySelector('#daily-streak').hidden=true;
    const intro=document.querySelector('.hub-intro');intro.querySelector('h1').textContent='Pick your four';intro.querySelector(':scope > p').hidden=false;intro.querySelector(':scope > p').textContent='Four games count toward your score. Play the others for fun.';
    const requested=window.GoFigureUrlContext?.chooseGame;
    const available=games.filter(g=>g.status==='available'),ids=new Set(available.map(g=>g.id));chosen=new Set([...chosen].filter(id=>ids.has(id)));
    const unavailable=games.some(g=>g.status==='error');
    container.innerHTML='<div class="four-picker">'+games.filter(g=>g.status!=='unavailable').map(g=>'<button type="button" class="four-choice'+(chosen.has(g.id)?' is-selected':'')+(requested===g.id?' is-requested':'')+'" data-pick="'+g.id+'" aria-pressed="'+chosen.has(g.id)+'" '+(locking||g.status==='error'||chosen.size===4&&!chosen.has(g.id)?'disabled':'')+'><img src="'+g.icon+'" alt="" width="54" height="48"><span><strong>'+esc(g.name)+'</strong><span>'+esc(g.theme||'Couldn’t load today’s theme')+'</span></span><span class="four-check" aria-hidden="true">'+(chosen.has(g.id)?'✓':'')+'</span></button>').join('')+'</div><section class="four-lock"><div><strong aria-live="polite">'+chosen.size+' of 4 selected</strong><span>Up to 60 points</span></div><button type="button" class="four-lock-button" id="lock-four" '+(locking||chosen.size!==4||unavailable?'disabled':'')+'>'+(locking?'Saving…':'Lock in 4 games')+'</button><p>Your choices are fixed for today.</p></section>'+(unavailable?'<p>Some games couldn’t load. <button type="button" id="retry-game-list" class="text-button">Try again</button></p>':'');
    container.setAttribute('aria-busy',String(locking));
    for(const button of container.querySelectorAll('[data-pick]'))button.onclick=()=>{const id=button.dataset.pick;if(chosen.has(id))chosen.delete(id);else if(chosen.size<4)chosen.add(id);renderPicker(games,date);container.querySelector('[data-pick="'+id+'"]').focus({preventScroll:true});};
    container.querySelector('#retry-game-list')?.addEventListener('click',()=>location.reload());
    container.querySelector('#lock-four').onclick=async()=>{if(locking||chosen.size!==4)return;locking=true;status.textContent='';renderPicker(games,date);try{const saved=await selection.lock(date,[...chosen]);if(!saved.locked)throw Error('Could not save your four. Try again.');status.textContent=saved.conflict?'Your four were already chosen on another tab or device.':'';if(saved.conflict)status.dataset.selectionNotice=date;window.GoFigureAnalytics?.track('daily_four_locked',{date,games:saved.games});if(requested&&ids.has(requested)){location.href=available.find(g=>g.id===requested).href;return;}}catch(error){status.textContent=error.message;}finally{locking=false;}refresh();};
  }
  async function refresh({reuseSelection=false}={}) {
    if (refreshing) return;
    refreshing = true;
    try {
      const date = api.pacificDate();
      document.querySelector('#today').textContent = new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',weekday:'long',month:'short',day:'numeric'}).format(new Date());
      const focused = container.contains(document.activeElement) ? document.activeElement.dataset.gameId : null;
      const games = await api.loadDailyGames();
      // A slow fetch crossing midnight must not label yesterday’s scores today.
      if (date !== api.pacificDate()) { refreshing = false; return refresh(); }
      shownDate = date;
      shownGames = games;
      let choice;try{choice=await selection?.load(date,{force:!!window.GoFigureSocial?.user&&!(reuseSelection&&selection.read(date)?.locked)});}catch{loading?.finish();container.innerHTML='<section class="four-load-error"><h2>Couldn’t load your four</h2><p>Reconnect before starting a game.</p><button type="button" id="retry-four">Try again</button></section>';container.querySelector('button').onclick=refresh;total.hidden=true;container.setAttribute('aria-busy','false');return;}
      if(choice&&!choice.locked){renderPicker(games,date);window.GoFigureAvatarNotice?.consider({date,complete:false,checking:historyPending||historyFailed});window.GoFigureGuestScores?.mountHome({games,date});window.GoFigureFormatNote?.consider({date,historyPending,historyFailed,available:games.filter(g=>g.status==='available').length});return;}
      if (!historyPending && !historyFailed) api.syncHistory(games);
      const selected=choice?.locked?games.filter(g=>choice.games.includes(g.id)):games,extras=choice?.locked?games.filter(g=>!choice.games.includes(g.id)&&g.status!=='unavailable'):[];
      const summary=api.dailySummary(games,{checkingProgress:historyPending||historyFailed});
      if(historyPending&&summary.incomplete&&loading?.pending){loading.show({games,date,choice});api.bindTracking(container,'home');return;}
      loading?.finish();document.body.classList.remove('is-choosing-four');
      const renderCards=items=>api.cards(items,{checkingProgress:historyPending||historyFailed,syncFailed:historyFailed});
      container.innerHTML = date>=selection?.LAUNCH?'<section class="scored-games"><h2 class="game-group-heading">'+(choice?.implicit?'Your games':'Your four')+'</h2><div class="game-menu">'+renderCards(selected)+'</div></section>'+(extras.length?'<section class="for-fun-games"><h2 class="game-group-heading">Play for fun</h2><div class="game-menu">'+renderCards(extras)+'</div></section>':''):renderCards(games);
      container.setAttribute('aria-busy','false');
      if (window.GoFigureUrlContext?.shareReferral) {
        for (const link of container.querySelectorAll('[data-game-id]')) link.search = '?ref=scorecard';
      }
      if (focused) container.querySelector(`[data-game-id="${focused}"]`)?.focus({preventScroll: true});
      document.querySelector('#today').textContent = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Los_Angeles', weekday: 'long', month: 'short', day: 'numeric'
      }).format(new Date());
      showTotal(summary);
      window.GoFigureAvatarNotice?.consider({date,complete:summary.allComplete,checking:historyPending||historyFailed});
      if(!summary.incomplete)loading?.remember({date,games:games.filter(g=>g.status!=='unavailable'),selected,extras,complete:summary.allComplete});
      window.GoFigureGuestScores?.mountHome({games,date,summary});
      window.GoFigureFormatNote?.consider({date,historyPending,historyFailed,available:games.filter(g=>g.status==='available').length});
      if(historyPending&&summary.incomplete)status.textContent='';
      if(historyFailed&&!status.textContent)status.textContent='Couldn’t sync scores. Showing saved progress. You can still open a game.';
      api.bindTracking(container, 'home');
    } finally { refreshing = false; }
  }
  share.onclick = () => {
    if (api.pacificDate() !== shownDate) {
      share.disabled = true;
      status.textContent = 'A new day has started. Loading today’s games…';
      refresh();
      return;
    }
    const summary = api.dailySummary(shownGames,{checkingProgress:historyPending||historyFailed});
    showTotal(summary);
    if (share.disabled) return;
    api.shareDailyScores(shownGames, shownDate, {status, field:document.querySelector('#daily-share-text'), from:'home'});
  };
  window.GoFigureHistoryUI?.bindStats(container);
  container.style.setProperty('--game-count', api.definitions.filter(g=>!g.launchDate||api.pacificDate()>=g.launchDate).length);
  if(loading)loading.show({games:api.definitions,date:api.pacificDate()});
  else container.innerHTML = api.cards(api.definitions.filter(g=>!g.launchDate||api.pacificDate()>=g.launchDate).map(game => ({...game, status: 'loading'})));
  window.GoFigureAnalytics?.track('hub_opened', {
    date: api.pacificDate(), referral_source: window.GoFigureUrlContext?.shareReferral ? 'scorecard' : null
  });
  window.GoFigureSocial?.subscribe(detail=>{
    if(api.isPastPrivateResult?.(detail,window.GoFigureSocial)&&shownDate===api.pacificDate())return;
    if(detail?.type==='history_updated'){
      if(!detail.owner||detail.owner!==window.GoFigureSocial.user?.id)return;
      historyPending=false;
      historyFailed=false;
      refresh({reuseSelection:true});
      return;
    }
    if(!detail)syncScores();
    if(!detail||detail.type==='result_saved')refresh();
  });
  syncScores();
  refresh();
  selection?.subscribe(()=>{if(!refreshing&&!locking)refresh();});
  window.addEventListener('storage', refresh);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  setInterval(() => { if (!document.hidden && api.pacificDate() !== shownDate) refresh(); }, 60000);
})();
