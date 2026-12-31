const test = require('node:test');
const assert = require('node:assert/strict');
const history = require('../dist/history.js');
function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {get length() {return values.size;}, key: index => [...values.keys()][index] ?? null,
    getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)};
}
const now = '2026-12-07T20:00:00Z';
const finish = (store, overrides = {}) => history.recordCompletion({storage: store, game: 'country', edition: 'THEME-example', score: 0, date: '2026-12-07', now, ...overrides});
const save = (scores = [2, 2, 2, 4, 5], index = 5) => JSON.stringify({version: 5, scoringVersion: 2, index, rounds: scores.map(score => ({score, guesses: []}))});

test('zero scores count once; reviewing, reloading and another game do not add streak days', () => {
  const store = storage();
  finish(store);
  finish(store, {score: 15});
  finish(store, {game: 'nfl', edition: 'NFL-001', score: 12});
  assert.equal(history.stats(store, 'country', now).played, 1);
  assert.equal(history.stats(store, 'country', now).distribution[0], 1);
  assert.equal(history.stats(store, 'nfl', now).average, 12);
  assert.equal(history.streak(store, now).current, 1);
  assert.equal(history.streak(store, now).todayComplete, true);
  assert.equal(history.streak(store, now).week.filter(day => day.played).length, 1);
});

test('scores and empty distributions stay separate by game', () => {
  const store = storage();
  finish(store, {score: 9});
  finish(store, {edition: 'THEME-another', score: 15});
  const result = history.stats(store, 'country', now);
  assert.equal(result.played, 2); assert.equal(result.average, 12); assert.equal(result.best, 15);
  assert.equal(result.distribution[9], 1); assert.equal(result.distribution[15], 1);
  assert.deepEqual(history.stats(store, 'pop', now), {played: 0, average: null, best: null, distribution: Array(16).fill(0)});
});

test('streak length and stored history continue beyond a year without truncation', () => {
  const store = storage();
  for (let index = 0; index < 800; index++) {
    const day = new Date(Date.UTC(2024, 0, 1 + index, 20));
    const date = day.toISOString().slice(0, 10);
    finish(store, {edition: `THEME-day-${index}`, date, now: day, score: index % 16});
  }
  const end = new Date(Date.UTC(2024, 0, 800, 20));
  assert.equal(history.streak(store, end).current, 800);
  assert.equal(history.streak(store, end).best, 800);
  assert.equal(Object.keys(history.read(store).records).length, 800);
  assert.equal(history.stats(store, 'country', end).played, 800);
});

test('yesterday stays current until a full missed day, and the longest streak survives gaps', () => {
  const store = storage();
  for (const [day, edition] of [['2026-12-03', 'THEME-one'], ['2026-12-04', 'THEME-two']]) {
    finish(store, {edition, date: day, now: `${day}T20:00:00Z`});
  }
  assert.equal(history.streak(store, '2026-12-05T20:00:00Z').current, 2);
  assert.equal(history.streak(store, '2026-12-06T20:00:00Z').current, 0);
  finish(store, {date: '2026-12-06', now: '2026-12-06T20:00:00Z', edition: 'THEME-three'});
  assert.equal(history.streak(store, now).current, 1);
  assert.equal(history.streak(store, now).best, 2);
});

test('Pacific date boundaries, DST and year changes preserve adjacent calendar days', () => {
  for (const days of [['2026-03-07', '2026-03-08', '2026-03-09'], ['2026-10-31', '2026-11-01', '2026-11-02'], ['2024-02-28', '2024-02-29', '2024-03-01'], ['2026-12-31', '2027-01-01', '2027-01-02']]) {
    const store = storage();
    days.forEach((date, index) => finish(store, {edition: `THEME-date-${index}`, date, now: `${date}T20:00:00Z`}));
    assert.equal(history.streak(store, `${days[2]}T20:00:00Z`).current, 3);
  }
  assert.equal(history.pacificDate('2026-12-08T07:59:59Z'), '2026-12-07');
  assert.equal(history.pacificDate('2026-12-08T08:00:00Z'), '2026-12-08');
});

test('the rolling strip ends today and retains previous-week completions', () => {
  const store = storage(); finish(store);
  const week = history.streak(store, '2026-12-09T20:00:00Z').week;
  assert.equal(week.length, 7);
  assert.equal(week[0].date, '2026-12-03');
  assert.equal(week[4].date, '2026-12-07'); assert.equal(week[4].played, true);
  assert.equal(week[6].date, '2026-12-09'); assert.equal(week[6].today, true);
  assert.equal(week.filter(day => day.today).length, 1);
  assert.equal(week.some(day => day.future), false);
  assert.deepEqual(week.map(day => day.label), ['T','F','S','S','M','T','W']);
  const monday = history.streak(store, '2026-12-14T20:00:00Z').week;
  assert.equal(monday[0].date, '2026-12-08');
  assert.equal(monday[6].date, '2026-12-14'); assert.equal(monday[6].label, 'M');
});

test('old puzzle completion can add a score without manufacturing today or yesterday streak dates', () => {
  const store = storage(); finish(store, {date: '2026-12-06'});
  assert.equal(history.stats(store, 'country', now).played, 1);
  assert.equal(history.streak(store, now).current, 0);
  assert.equal(Object.values(history.read(store).records)[0].date, null);
  finish(store, {date: '2026-12-07'});
  assert.equal(history.streak(store, now).current, 1);
});

test('imports keep historical scores, prefer newer revisions and never invent play dates', () => {
  const store = storage({
    'go-figure-country-v4-THEME-food': save([1, 1, 1, 1, 1]),
    'go-figure-country-v5-THEME-food-r2': save([2, 2, 2, 3, 4]),
    'go-figure-football-v1-NFL-001': save([0, 0, 0, 0, 0]),
    'go-figure-football-v2-NFL-001': save([2, 1, 0, 4, 3]),
    'go-figure-pop-v1-POP-001': save(),
    'go-figure-mlb-v1-MLB-001': save([2, 2, 2, 4, 0])
  });
  assert.equal(history.importSavedCompletions(store, {now}).imported, 4);
  assert.equal(history.stats(store, 'country', now).average, 13);
  assert.equal(history.stats(store, 'nfl', now).average, 10);
  assert.equal(history.streak(store, now).current, 0);
  assert.equal(history.importSavedCompletions(store, {now}).imported, 0);
  finish(store, {edition: 'THEME-food', score: 13});
  assert.equal(history.streak(store, now).current, 1);
  assert.equal(history.stats(store, 'country', now).played, 1);
  assert.equal(history.importSavedCompletions(store, {now}).imported, 0);
});

test('incomplete, impossible, prototype, review and mismatched save names are excluded', () => {
  const store = storage({
    'runway-review-go-figure-football-v1-NFL-001': save(),
    'go-figure-assist-prototype-v3-go-figure-country-v5-RF-001': save(),
    'go-figure-country-v5-playtest': save(),
    'go-figure-pop-v1-NFL-001': save(),
    'go-figure-football-v1-NFL-002': save([3, 2, 2, 4, 5]),
    'go-figure-football-v1-NFL-003': save([2, 2, 2, 4, null], 4),
    'go-figure-football-v1-NFL-004': 'broken',
    'go-figure-country-v5-THEME-foo': save([2, 2, 2, 4, null]),
    'go-figure-country-v5-RF-001': save([0, 0, 0, 0, 0])
  });
  assert.equal(history.importSavedCompletions(store, {now}).imported, 1);
  assert.equal(history.stats(store, 'country', now).distribution[0], 1);
});

test('genuine RUNWAY daily editions count, and final answers need no scorecard navigation', () => {
  const store = storage({
    'go-figure-country-v5-RUNWAY-pacific-neighbors-r2': save([2, 2, 1, 3, 2], 4),
    'runway-review-go-figure-country-v5-RUNWAY-europe': save(),
    'go-figure-country-v5-RUNWAY-incomplete': save([2, 2, 2, 4, null], 4)
  });
  assert.equal(history.importSavedCompletions(store, {now}).imported, 1);
  assert.equal(history.stats(store, 'country', now).average, 10);
  assert.equal(history.streak(store, now).current, 0);
  finish(store, {edition: 'RUNWAY-pacific-neighbors', score: 10});
  assert.equal(history.streak(store, now).current, 1);
  assert.equal(history.stats(store, 'country', now).played, 1);
});

test('explicit review provenance blocks canonical-looking saves and stale imports cannot replace a confirmed day', () => {
  const review = JSON.parse(save()); review.historyEligible = false;
  const store = storage({
    'go-figure-country-v5-THEME-review': JSON.stringify(review),
    'go-figure-football-v1-NFL-001': save([2, 2, 1, 3, 2])
  });
  assert.equal(history.importSavedCompletions(store, {now}).imported, 1);
  finish(store, {game: 'nfl', edition: 'NFL-001', score: 10});
  const confirmed = history.read(store).records['nfl:NFL-001'];
  store.setItem('go-figure-football-v9-NFL-001', save());
  assert.equal(history.importSavedCompletions(store, {now}).imported, 0);
  assert.deepEqual(history.read(store).records['nfl:NFL-001'], confirmed);
  assert.equal(history.stats(store, 'country', now).played, 0);
  assert.equal(history.stats(store, 'nfl', now).average, 10);
  assert.equal(history.streak(store, now).current, 1);
});

test('malformed history, denied storage and invalid completion data fail safely', () => {
  const denied = {get length() {throw Error('disabled');}, getItem() {throw Error('disabled');}, setItem() {throw Error('full');}};
  assert.equal(finish(denied), null);
  assert.deepEqual(history.read(denied).records, {});
  assert.equal(history.streak(denied, now).current, 0);
  assert.equal(history.importSavedCompletions(denied).available, false);
  const store = storage({[history.STORAGE_KEY]: '{broken'});
  for (const overrides of [{score: 16}, {score: -1}, {score: 0.5}, {game: 'unknown'}, {edition: 'playtest'}, {date: '2026-02-30'}, {completedAt: 'bad'}, {eligible: false}]) assert.equal(finish(store, overrides), null);
  assert.equal(history.stats(store, 'country', now).played, 0);
});

test('corrupt stored records cannot inject dates or scores and future dates are ignored', () => {
  const store = storage(); finish(store);
  const saved = history.read(store);
  saved.records.bad = {game: 'country', edition: 'THEME-corrupt', score: 14, date: '2026-12-06', completedAt: now};
  saved.records.future = {game: 'country', edition: 'THEME-future', score: 15, date: '2026-12-09', completedAt: '2026-12-09T20:00:00Z'};
  store.setItem(history.STORAGE_KEY, JSON.stringify(saved));
  assert.equal(history.stats(store, 'country', now).played, 1);
  assert.equal(history.streak(store, now).current, 1);
});

test('a three-day run, missed day and return retain played markers without joining the runs',()=>{
 const store=storage();
 for(const day of ['2026-12-07','2026-12-08','2026-12-09','2026-12-11'])finish(store,{edition:'THEME-gap-'+day,date:day,now:day+'T20:00:00Z'});
 const result=history.streak(store,'2026-12-11T20:00:00Z');
 assert.equal(result.current,1);assert.equal(result.best,3);
 assert.deepEqual(result.week.map(day=>day.played),[false,false,true,true,true,false,true]);
 assert.equal(history.stats(store,'country','2026-12-11T20:00:00Z').played,4);
});

test('every scheduled edition survives save import, dated completion and reload', () => {
  const games = require('../dist/games.js');
  for (const {id: game, calendar} of games.definitions) {
    const schedule = require('../dist' + calendar);
    for (const {date} of schedule.releaseSchedule || schedule.releases) {
      const {edition, file} = games.releaseFor(game, schedule, date);
      const key = games.storageKey(game, edition, require('../dist' + file));
      const store = storage({[key]: save()});
      const at = date + 'T20:00:00Z';
      assert.equal(history.importSavedCompletions(store).imported, 1, key);
      assert.equal(history.streak(store, at).current, 0, key);
      assert.equal(finish(store, {game, edition, date, now: at, score: 15})?.date, date, key);
      assert.equal(history.importSavedCompletions(store).imported, 0, key);
      assert.equal(history.stats(store, game, at).played, 1, key);
      assert.equal(history.streak(store, at).current, 1, key);
    }
  }
});

test('new editions respect revisions, category boundaries and review namespaces', () => {
  const store = storage({
    'go-figure-country-v5-GF60-WORLD-01': save(),
    'go-figure-country-v5-GF60-WORLD-01-r2': save([0, 0, 0, 0, 0]),
    'go-figure-football-v1-GF60-MLB-01': save(),
    'go-figure-pop-v1-GF60-POP-01-extra': save(),
    'review-go-figure-nature-v1-GF60-NATURE-01': save(),
    'other-account:go-figure-history-v1-GF60-HISTORY-01': save()
  });
  assert.equal(history.importSavedCompletions(store).imported, 1);
  assert.equal(history.stats(store, 'country').best, 0);
  assert.equal(finish(store, {game: 'history', edition: 'GF60-NATURE-01'}), null);
  assert.equal(finish(store, {game: 'history', edition: 'GF60-HISTORY-1'}), null);
});

test('an accepted account result for a new edition takes precedence over a local completion', () => {
  const record = {game: 'history', edition: 'GF60-HISTORY-04', date: '2026-12-19',
    completedAt: '2026-12-19T20:00:00Z', score: 9, release: 'history:2026-12-19'};
  const store = storage({[history.STORAGE_KEY]: JSON.stringify({version: 1, records: {[record.release]: record}})});
  const {game, edition, date, completedAt: at} = record;
  store.setItem('go-figure-history-v1-GF60-HISTORY-04', save());
  assert.equal(history.importSavedCompletions(store).imported, 0);
  assert.equal(finish(store, {game, edition, date, now: at, score: 15}).score, 9);
  // A previous client may already have stored both entries.
  const duplicate = {game, edition, date: null, completedAt: null, imported: true, score: 15};
  store.setItem(history.STORAGE_KEY, JSON.stringify({version: 1, records: {record, duplicate}}));
  assert.equal(history.stats(store, game, at).played, 1);
  assert.equal(history.stats(store, game, at).best, 9);
  assert.equal(history.streak(store, at).current, 1);
});

test('curated category namespaces and the four explicit holidays survive imports and account reloads', () => {
  const families = {country: 'WORLD', nfl: 'NFL', mlb: 'MLB', pop: 'POP', history: 'HISTORY', nature: 'NATURE'};
  const holidays = {pop: ['HOLIDAY-POP-CHRISTMAS-2026', 'HOLIDAY-POP-NEW-YEAR-2027'], history: ['HOLIDAY-HISTORY-CHRISTMAS-2026', 'HOLIDAY-HISTORY-NEW-YEAR-2027']};
  for (const [game, family] of Object.entries(families)) {
    for (const edition of [`CURATED-${family}-001`, `CURATED-${family}-999`, ...(holidays[game] || [])]) {
      const wrapper = game === 'nfl' ? 'football' : game;
      const key = `go-figure-${wrapper}-v${game === 'country' ? 5 : 1}-${edition}`;
      const store = storage({[key]: save()});
      assert.equal(history.importSavedCompletions(store, {now}).imported, 1, key);
      assert.equal(finish(store, {game, edition, score: 15})?.edition, edition);
      const record = {...history.read(store).records[`${game}:${edition}`], release: `${game}:2026-12-07`};
      store.setItem(history.STORAGE_KEY, JSON.stringify({version: 1, records: {[record.release]: record}}));
      assert.equal(history.stats(store, game, now).best, 15, edition);
      assert.equal(history.streak(store, now).current, 1, edition);
      for (const other of Object.keys(families).filter(x => x !== game)) {
        assert.equal(finish(storage(), {game: other, edition}), null, `${other}/${edition}`);
      }
    }
  }
});

test('curated and holiday identities reject malformed IDs and review save wrappers', () => {
  for (const edition of ['CURATED-HISTORY-01', 'CURATED-HISTORY-0001', 'CURATED-HISTORY-001-extra', 'curated-history-001',
    'HOLIDAY-HISTORY-CHRISTMAS-2027', 'HOLIDAY-HISTORY-NEW-YEAR-2026', 'HOLIDAY-HISTORY-EASTER-2027', 'HOLIDAY-HISTORY-CHRISTMAS-2026-extra']) {
    const store = storage({[`go-figure-history-v1-${edition}`]: save()});
    assert.equal(history.importSavedCompletions(store, {now}).imported, 0, edition);
    assert.equal(finish(store, {game: 'history', edition}), null, edition);
  }
  const store = storage({
    'review-go-figure-history-v1-CURATED-HISTORY-001': save(),
    'other-account:go-figure-pop-v1-HOLIDAY-POP-CHRISTMAS-2026': save(),
    'go-figure-country-v5-CURATED-WORLD-001-r3': save([0, 0, 0, 0, 0]),
    'go-figure-country-v5-CURATED-WORLD-001-r2': save()
  });
  assert.equal(history.importSavedCompletions(store, {now}).imported, 1);
  assert.equal(history.stats(store, 'country', now).best, 0);
});

test('reused history remains private across reader mutations, account changes and same-length edits', () => {
  const id = 'nfl:2026-12-07';
  const encoded = score => JSON.stringify({version: 1, records: {player: {
    release: id, game: 'nfl', edition: 'NFL-001', date: '2026-12-07', score, completedAt: now
  }}});
  const a = storage({[history.STORAGE_KEY]: encoded(0)});
  const b = storage({[history.STORAGE_KEY]: encoded(9)});
  const first = history.read(a);
  first.records[id].score = 15;
  delete first.records[id];
  history.readRelease(a,id).score = 12;
  assert.equal(history.readRelease(a,id).score, 0);
  assert.equal(history.stats(a, 'nfl', now).average, 0);
  assert.equal(history.stats(b, 'nfl', now).average, 9);
  assert.equal(history.read(a).records[id].score, 0);
  a.setItem(history.STORAGE_KEY, encoded(4));
  assert.equal(history.readRelease(a,id).score, 4);
  assert.equal(history.streak(a, '2026-12-06T20:00:00Z').todayComplete, false);
  assert.equal(history.streak(a, now).todayComplete, true);
  a.setItem(history.STORAGE_KEY, '{');
  assert.equal(history.readRelease(a,id), null);
  a.setItem(history.STORAGE_KEY, encoded(4));
  assert.equal(history.readRelease(a,id).score, 4);
  a.getItem = () => { throw Error('access revoked'); };
  assert.equal(history.readRelease(a,id), null);
  assert.equal(history.stats(a, 'nfl', now).played, 0);
});

test('failed completion and import writes never leak into later history reads', () => {
  const store = storage();
  finish(store, {score: 4});
  const old = history.read(store);
  store.setItem('go-figure-football-v1-NFL-001', save());
  store.setItem = () => { throw Error('quota'); };
  assert.equal(finish(store, {edition:'THEME-quota'}), null);
  assert.deepEqual(history.read(store), old);
  assert.deepEqual(history.importSavedCompletions(store), {imported:0,available:false});
  assert.deepEqual(history.read(store), old);
  assert.equal(history.readRelease(store,'country:THEME-example'), null);
});

test('repeated reads recheck the raw value but validate each unchanged record just once', () => {
  const vm = require('node:vm');
  const fs = require('node:fs');
  let reads = 0, parses = 0;
  const context = {JSON:{parse(raw){parses++; return JSON.parse(raw);}}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../dist/history.js'),'utf8'),context);
  const api=context.GoFigureHistory;
  const id='nfl:2026-12-07';
  let value=JSON.stringify({version:1,records:{old:{release:id,game:'nfl',edition:'NFL-001',date:'2026-12-07',score:3,completedAt:now}}});
  const storage={getItem(){reads++; return value;}};
  api.read(storage);
  api.streak(storage,now);
  api.stats(storage,'nfl',now);
  assert.equal(api.readRelease(storage,id).score,3);
  assert.equal(reads,4);
  assert.equal(parses,1);
  value=value.replace('"score":3','"score":7');
  assert.equal(api.readRelease(storage,id).score,7);
  assert.equal(parses,2);
  assert.equal(api.readRelease({...storage},id).score,7);
  assert.equal(parses,3);
});
