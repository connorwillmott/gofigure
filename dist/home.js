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
    status.textContent = summary.incomplete ? 'Couldn’t load all scores.' : '';
    total.classList.toggle('home-day-finish',summary.allComplete);
    let label=total.querySelector('.home-finish-label');
    if(summary.allComplete&&!label){label=document.createElement('span');label.className='home-finish-label';label.textContent='You’re done for today';total.prepend(label);}
    if(label)label.hidden=!summary.allComplete;
    if(summary.allComplete)window.GoFigurePlayerMoments?.decorateFinish(total,shownDate);
    else total.querySelectorAll('.tomorrow-preview,.finish-new-awards').forEach(el=>el.remove());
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
      const streakHost=document.querySelector('#daily-streak');
      const streak=!historyPending && !historyFailed ? window.GoFigureHistoryUI?.mountStreak(streakHost) : null;
      streakHost.hidden=!(streak?.best>0 || streak?.current>0);
      container.innerHTML = api.cards(games,{checkingProgress:historyPending||historyFailed});
      if (window.GoFigureUrlContext?.shareReferral) {
        for (const link of container.querySelectorAll('[data-game-id]')) link.search = '?ref=scorecard';
      }
      if (focused) container.querySelector(`[data-game-id="${focused}"]`)?.focus({preventScroll: true});
      document.querySelector('#today').textContent = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Los_Angeles', weekday: 'long', month: 'short', day: 'numeric'
      }).format(new Date());
      if(historyPending||historyFailed){total.hidden=true;share.disabled=true;status.textContent=historyFailed?'Couldn’t sync scores. You can still open a game.':'';}
      else showTotal(api.dailySummary(games));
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
    const summary = api.dailySummary(shownGames);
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
  window.addEventListener('storage', refresh);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  setInterval(() => { if (!document.hidden && api.pacificDate() !== shownDate) refresh(); }, 60000);
})();
