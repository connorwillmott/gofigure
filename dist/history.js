(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.GoFigureHistory = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function() {
  const STORAGE_KEY = 'go-figure-history-v1';
  const gamePatterns = {
    country: /^(?:RF-\d{3,}|(?:THEME|RUNWAY)-[a-z0-9-]+|GF60-WORLD-\d{2}|CURATED-WORLD-\d{3})$/,
    nfl: /^(?:NFL-\d{3,}|GF60-NFL-\d{2}|CURATED-NFL-\d{3})$/,
    pop: /^(?:POP-\d{3,}|GF60-POP-\d{2}|CURATED-POP-\d{3}|HOLIDAY-POP-(?:CHRISTMAS-2026|NEW-YEAR-2027))$/,
    mlb: /^(?:MLB-\d{3,}|GF60-MLB-\d{2}|CURATED-MLB-\d{3})$/,
    history: /^(?:HIS-\d{3,}|GF60-HISTORY-\d{2}|CURATED-HISTORY-\d{3}|HOLIDAY-HISTORY-(?:CHRISTMAS-2026|NEW-YEAR-2027))$/,
    nature: /^(?:NAT-\d{3,}|GF60-NATURE-\d{2}|CURATED-NATURE-\d{3})$/
  };
  const empty = () => ({version: 1, records: {}});
  const keyFor = (game, edition, release) => release || `${game}:${edition}`;
  const dateFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  function pacificDate(now = new Date()) {
    return dateFormatter.format(new Date(now));
  }
  function ordinal(date) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    const value = Date.parse(`${date}T00:00:00Z`);
    return Number.isFinite(value) && new Date(value).toISOString().slice(0, 10) === date ? value / 86400000 : null;
  }
  const dateFor = day => new Date(day * 86400000).toISOString().slice(0, 10);
  function validIdentity(game, edition) {
    return Object.hasOwn(gamePatterns, game) && typeof edition === 'string' && gamePatterns[game].test(edition);
  }
  function cleanRecord(record) {
    if (!record || !validIdentity(record.game, record.edition) || !Number.isInteger(record.score) || record.score < 0 || record.score > 15) return null;
    if (record.date !== null && ordinal(record.date) === null) return null;
    const completedAt = record.completedAt === null ? null : new Date(record.completedAt);
    if (completedAt && !Number.isFinite(completedAt.getTime())) return null;
    // A dated completion must have evidence of finishing on that Pacific day.
    if (record.date && (!completedAt || pacificDate(completedAt) !== record.date)) return null;
    return {
      game: record.game, edition: record.edition, score: record.score, date: record.date,
      ...(typeof record.release === "string" && record.release === `${record.game}:${record.date}` ? {release: record.release} : {}),
      completedAt: completedAt ? completedAt.toISOString() : null,
      ...(record.imported === true ? {imported: true, saveRank: Number.isSafeInteger(record.saveRank) ? record.saveRank : 0} : {})
    };
  }
  // A single refresh checks the same history for each tile, total and streak.
  // Re-read the scoped value every time so a cross-tab edit, sign-out or failed
  // write can never expose an earlier snapshot. Retain just the last version.
  let cached;
  function snapshot(storage) {
    try {
      const raw = storage?.getItem(STORAGE_KEY);
      if (cached && cached.storage === storage && cached.raw === raw) return cached.history;
      cached = null;
      const saved = JSON.parse(raw || 'null');
      if (!saved || saved.version !== 1 || !saved.records || typeof saved.records !== 'object' || Array.isArray(saved.records)) return empty();
      const history = empty();
      for (const value of Object.values(saved.records)) {
        const record = cleanRecord(value);
        if (record) history.records[keyFor(record.game, record.edition, record.release)] = record;
      }
      // An accepted result and the device save can refer to the same play.
      // Keep distinct dated releases, but never count the import a second time.
      for (const record of Object.values(history.records)) {
        if (!record.release) continue;
        const local = keyFor(record.game, record.edition);
        if (history.records[local]?.imported) delete history.records[local];
      }
      if (typeof raw === 'string') cached = {storage, raw, history};
      return history;
    } catch { cached = null; return empty(); }
  }
  function read(storage) {
    // Callers including the import and completion paths own mutable records.
    // cleanRecord retains only primitive fields, so a shallow copy suffices.
    const {records} = snapshot(storage);
    const copy = empty();
    for (const id of Object.keys(records)) copy.records[id] = {...records[id]};
    return copy;
  }
  // Accepted records are keyed by release. Return a copy of just that row.
  function readRelease(storage, id) {
    const record = snapshot(storage).records[id];
    return record?.release === id ? {...record} : null;
  }
  function write(storage, history) {
    try { storage.setItem(STORAGE_KEY, JSON.stringify(history)); return true; }
    catch { return false; }
  }
  function recordCompletion({storage, game, edition, score, date = null, completedAt, now = new Date(), eligible = true} = {}) {
    if (!eligible || !validIdentity(game, edition) || !Number.isInteger(score) || score < 0 || score > 15) return null;
    if (date !== null && ordinal(date) === null) return null;
    const finished = new Date(completedAt ?? now);
    if (!Number.isFinite(finished.getTime())) return null;
    // A saved puzzle from yesterday can add a score, but cannot earn today's streak.
    const confirmedDate = date && date === pacificDate(now) && date === pacificDate(finished) ? date : null;
    const history = read(storage);
    const official = Object.values(history.records).find(r=>r.release===`${game}:${date}`);
    if(official)return official;
    const key = keyFor(game, edition), previous = history.records[key];
    if (previous && !previous.imported && (previous.date || !confirmedDate)) return previous;
    const record = {
      game, edition, score: previous && !previous.imported ? previous.score : score,
      date: previous?.date || confirmedDate,
      completedAt: previous?.date ? previous.completedAt : finished.toISOString()
    };
    history.records[key] = record;
    return write(storage, history) ? record : null;
  }
  function stats(storage, game, now = new Date()) {
    const today = ordinal(pacificDate(now));
    const records = Object.values(snapshot(storage).records).filter(record => record.game === game && (record.date === null || ordinal(record.date) <= today));
    const distribution = Array(16).fill(0);
    for (const record of records) distribution[record.score]++;
    return {
      played: records.length,
      average: records.length ? records.reduce((sum, record) => sum + record.score, 0) / records.length : null,
      best: records.length ? records.reduce((best, record) => Math.max(best, record.score), 0) : null,
      distribution
    };
  }
  function streak(storage, now = new Date()) {
    const today = ordinal(pacificDate(now));
    const days = [...new Set(Object.values(snapshot(storage).records).filter(record => record.date !== null).map(record => ordinal(record.date)).filter(day => day <= today))].sort((a, b) => a - b);
    const played = new Set(days);
    let best = 0, run = 0, previous = null;
    for (const day of days) {
      run = previous === day - 1 ? run + 1 : 1;
      best = Math.max(best, run);
      previous = day;
    }
    let current = 0, cursor = played.has(today) ? today : today - 1;
    while (played.has(cursor)) { current++; cursor--; }
    const labels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    return {
      current, best, todayComplete: played.has(today),
      week: Array.from({length: 7}, (_, index) => {
        const day = today - 6 + index;
        const label = labels[new Date(day * 86400000).getUTCDay()];
        return {date: dateFor(day), label, played: played.has(day), today: day === today, future: day > today};
      })
    };
  }
  function savedIdentity(key) {
    // Parse the storage wrapper here. The same category rules validate both
    // imported saves and dated records received from the account.
    let match = /^go-figure-country-v([1-5])-(.+?)(?:-r(\d+))?$/.exec(key);
    if (match && validIdentity('country', match[2])) {
      return {game: 'country', edition: match[2], saveRank: Number(match[1]) * 1000000 + Number(match[3] || 0)};
    }
    match = /^go-figure-(football|pop|mlb|history|nature)-v(\d+)-(.+)$/.exec(key);
    if (!match) return null;
    const game = {football: 'nfl', pop: 'pop', mlb: 'mlb', history: 'history', nature: 'nature'}[match[1]];
    return validIdentity(game, match[3]) ? {game, edition: match[3], saveRank: Number(match[2])} : null;
  }
  function completedScore(raw) {
    try {
      const saved = JSON.parse(raw), caps = saved?.scoringVersion === 2 ? [2, 2, 2, 4, 5] : [1, 2, 3, 4, 5];
      if (!saved || saved.historyEligible === false || ![4, 5].includes(saved.index) || !Array.isArray(saved.rounds) || saved.rounds.length !== 5) return null;
      if (!saved.rounds.every((round, index) => round && Array.isArray(round.guesses) && Number.isInteger(round.score) && round.score >= 0 && round.score <= caps[index])) return null;
      return saved.rounds.reduce((sum, round) => sum + round.score, 0);
    } catch { return null; }
  }
  function importSavedCompletions(storage, {now = new Date()} = {}) {
    const candidates = {};
    try {
      // The account wrapper filters every key to implement length and key(i).
      // Snapshot once per import, with a fallback for plain Web Storage.
      const keys = typeof storage.snapshotKeys === 'function'
        ? storage.snapshotKeys()
        : Array.from({length: storage.length}, (_, i) => storage.key(i));
      for (const key of keys) {
        const identity = typeof key === 'string' ? savedIdentity(key) : null;
        if (!identity) continue;
        const score = completedScore(storage.getItem(key));
        if (score === null) continue;
        const id = keyFor(identity.game, identity.edition);
        if (!candidates[id] || identity.saveRank > candidates[id].saveRank) candidates[id] = {...identity, score};
      }
    } catch { return {imported: 0, available: false}; }
    const history = read(storage);
    for (const record of Object.values(history.records)) {
      if (record.release) delete candidates[keyFor(record.game, record.edition)];
    }
    let imported = 0;
    for (const [id, candidate] of Object.entries(candidates)) {
      const existing = history.records[id];
      if (existing && (!existing.imported || existing.saveRank >= candidate.saveRank)) continue;
      history.records[id] = {...candidate, date: null, completedAt: null, imported: true};
      imported++;
    }
    if (!imported) return {imported: 0, available: true};
    return write(storage, history) ? {imported, available: true} : {imported: 0, available: false};
  }
  return {STORAGE_KEY, read, readRelease, recordCompletion, importSavedCompletions, stats, streak, pacificDate};
});
