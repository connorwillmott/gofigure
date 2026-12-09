(async () => {
  await window.GoFigureSocial?.ready;
  let historyPending=!!window.GoFigureSocial?.user, historyFailed=false;
  window.GoFigureSocial?.syncHistory().catch(()=>{historyFailed=true;}).finally(()=>{historyPending=false;refresh();});
  const api = window.GoFigureGames;
  const container = document.querySelector('#daily-games');
  const total = document.querySelector('#daily-total');
  const points = document.querySelector('#daily-points');
  const share = document.querySelector('#share-day');
  const status = document.querySelector('#daily-share-status');
  let refreshing = false, shownDate, shownGames = [];
  function showTotal(summary) {
    total.hidden = !summary.hasActivity || summary.incomplete || !summary.possible;
    points.textContent = summary.incomplete ? '—' : `${summary.points} / ${summary.possible}`;
    share.disabled = summary.incomplete || !summary.hasActivity;
    const signature=JSON.stringify([shownDate,summary.points,summary.possible,summary.incomplete,summary.games.map(g=>[g.id,g.status,g.score])]);
    if(total.dataset.scoreSignature!==signature){status.textContent='';total.dataset.scoreSignature=signature;}
    if(summary.incomplete)status.textContent='Couldn’t load all scores.';
    const complete=summary.allComplete;
    total.classList.toggle('home-day-finish',complete);
    document.body.classList.toggle('day-complete',complete);
    const intro=document.querySelector('.hub-intro');
    intro.querySelector('h1').textContent=complete?'Done for today':'Today’s games';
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
  async function refresh() {
    if (refreshing) return;
    refreshing = true;
    try {
      const date = api.pacificDate();
      const focused = container.contains(document.activeElement) ? document.activeElement.dataset.gameId : null;
      const games = await api.loadDailyGames();
      // A slow fetch crossing midnight must not label yesterday’s scores today.
      if (date !== api.pacificDate()) { refreshing = false; return refresh(); }
      shownDate = date;
      shownGames = games;
      if (!historyPending && !historyFailed) api.syncHistory(games);
      container.innerHTML = api.cards(games,{checkingProgress:historyPending||historyFailed,syncFailed:historyFailed});
      container.setAttribute('aria-busy','false');
      if (window.GoFigureUrlContext?.shareReferral) {
        for (const link of container.querySelectorAll('[data-game-id]')) link.search = '?ref=scorecard';
      }
      if (focused) container.querySelector(`[data-game-id="${focused}"]`)?.focus({preventScroll: true});
      document.querySelector('#today').textContent = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Los_Angeles', weekday: 'long', month: 'short', day: 'numeric'
      }).format(new Date());
      const summary=api.dailySummary(games,{checkingProgress:historyPending||historyFailed});
      showTotal(summary);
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
  container.style.setProperty('--game-count', api.definitions.length);
  container.innerHTML = api.cards(api.definitions.map(game => ({...game, status: 'loading'})));
  refresh();
  window.GoFigureAnalytics?.track('hub_opened', {
    date: api.pacificDate(), referral_source: window.GoFigureUrlContext?.shareReferral ? 'scorecard' : null
  });
  window.GoFigureSocial?.subscribe(detail=>{if(detail?.type==='history_updated'||detail?.type==='result_saved')refresh();});
  window.addEventListener('storage', refresh);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  setInterval(() => { if (!document.hidden && api.pacificDate() !== shownDate) refresh(); }, 60000);
})();
