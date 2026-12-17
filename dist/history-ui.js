(function(root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.GoFigureHistoryUI = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function(root) {
  const names = {country: 'World', nfl: 'NFL', pop: 'Pop Culture', history: 'History', nature: 'Nature & Science', mlb: 'MLB'};
  const bindings = new WeakMap();
  let activeDialog = null, sequence = 0;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]));
  const count = value => new Intl.NumberFormat('en-US').format(Math.max(0, Number(value) || 0));
  function storageFor(options) {
    if (Object.prototype.hasOwnProperty.call(options, 'storage')) return options.storage;
    try { return root.GoFigureStorage || root.localStorage; } catch { return null; }
  }
  function mountStreak(container, options = {}) {
    if (!container || !root.GoFigureHistory) return null;
    const storage = storageFor(options);
    const data = root.GoFigureHistory.streak(storage, options.now);
    const current = Math.max(0, data.current || 0), best = Math.max(0, data.best || 0);
    const compact = options.compact === true;
    container.classList.add('history-streak');
    container.classList.toggle('history-streak--compact', compact);
    container.setAttribute('aria-label', 'Daily streak');
    const caption = !storage ? 'Scores aren’t saved in this browser.' : data.todayComplete ? 'Today complete' : 'Finish any game to count today';
    if (compact) {
      container.innerHTML = `<p class="history-streak-ack">${!storage ? caption : data.todayComplete ? `Streak saved · <strong>${count(current)}</strong>-day streak` : `<strong>${count(current)}</strong>-day streak · Finish a game today`}</p>`;
      return data;
    }
    container.innerHTML = `<div class="history-streak-summary"><p class="history-streak-current"><strong>${count(current)}</strong><span>day streak</span></p></div>${compact ? '' : `<ol class="history-week" aria-label="Last seven days">${(data.week || []).map(day => `<li class="${day.played ? 'is-played ' : ''}${day.today ? 'is-today ' : ''}${day.future ? 'is-future' : ''}"${day.today ? ' aria-current="date"' : ''}><span class="history-week-label" aria-hidden="true">${escape(String(day.label || '').slice(0, 1))}</span><span class="history-week-mark" aria-hidden="true">${day.played ? '✓' : day.today ? '·' : ''}</span><span class="history-sr-only">${escape(day.date)}: ${day.played ? 'completed' : day.future ? 'upcoming' : day.today ? 'today, not completed' : 'not played'}</span></li>`).join('')}</ol>`}<p class="history-streak-caption history-sr-only">${caption}</p>`;
    return data;
  }
  function openStats(game, options = {}) {
    if (!names[game] || !root.document || !root.GoFigureHistory) return null;
    if (activeDialog) activeDialog.close();
    const storage = storageFor(options);
    const stats = root.GoFigureHistory.stats(storage, game, options.now);
    const streak = root.GoFigureHistory.streak(storage, options.now);
    const values = Array.from({length: 16}, (_, index) => Math.max(0, Number(stats.distribution?.[index]) || 0));
    const maximum = Math.max(1, ...values);
    const played = Math.max(0, Number(stats.played) || 0);
    const average = played ? Number(stats.average || 0).toFixed(1) : '—';
    const best = played ? count(stats.best) : '—';
    const doc = root.document, trigger = options.trigger || doc.activeElement;
    const dialog = doc.createElement('dialog');
    const id = `score-history-${++sequence}`;
    dialog.className = 'history-dialog';
    dialog.setAttribute('aria-labelledby', `${id}-title`);
    dialog.innerHTML = `<div class="history-dialog-heading"><h2 id="${id}-title">Your ${escape(names[game])} scores</h2><button type="button" class="history-close text-button" aria-label="Close score history" autofocus>×</button></div><dl class="history-stat-totals"><div><dt>Played</dt><dd>${count(played)}</dd></div><div><dt>Average</dt><dd>${average}</dd></div><div><dt>Best</dt><dd>${best}</dd></div></dl><p class="history-longest">Longest daily streak <strong>${count(streak.best)} ${streak.best === 1 ? 'day' : 'days'}</strong></p><h3>Score distribution</h3>${played ? '' : '<p class="history-empty">Finish a game to add your first score.</p>'}<figure class="history-distribution"><div class="history-bars" role="img" aria-label="${escape(`Score distribution. ${values.map((value, score) => `${score} points: ${value} ${value === 1 ? 'game' : 'games'}`).join('. ')}.`)}">${values.map((value, score) => `<div class="history-bar-column"><span class="history-bar-count" aria-hidden="true">${value || ''}</span><span class="history-bar-track" aria-hidden="true"><span class="history-bar-fill" style="height:${value / maximum * 100}%"></span></span><span class="history-bar-score" aria-hidden="true">${score}</span></div>`).join('')}</div><figcaption>Points out of 15</figcaption></figure><p class="history-storage-note">${storage ? (root.GoFigureSocial?.user ? 'Signed in. Finished scores sync to your account.' : 'Saved in this browser. Clearing browser data removes your history.') : 'Scores can’t be saved in this browser.'}</p>`;
    const previousOverflow = doc.body.style.overflow;
    dialog.querySelector('.history-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      doc.body.style.overflow = previousOverflow;
      if (activeDialog === dialog) activeDialog = null;
      dialog.remove();
      if (trigger?.isConnected && typeof trigger.focus === 'function') trigger.focus({preventScroll: true});
    }, {once: true});
    doc.body.append(dialog);
    activeDialog = dialog;
    dialog.showModal();
    doc.body.style.overflow = 'hidden';
    return dialog;
  }
  function bindStats(container, options = {}) {
    if (!container) return;
    if (bindings.has(container)) { bindings.set(container, options); return; }
    bindings.set(container, options);
    container.addEventListener('click', event => {
      const trigger = event.target.closest('[data-score-history]');
      if (!trigger || !container.contains(trigger)) return;
      const game = trigger.dataset.scoreHistory;
      if (!names[game]) return;
      event.preventDefault();
      openStats(game, {...bindings.get(container), trigger});
    });
  }
  return {mountStreak, openStats, bindStats};
});
