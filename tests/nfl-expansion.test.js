const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, 'dist/nfl', file), 'utf8'));

async function loadCatalog(hostname, search, instant) {
  const requested = [];
  class Clock extends Date { constructor(...args) { super(...(args.length ? args : [instant])); } }
  const context = vm.createContext({
    window: {}, location: {hostname, search}, URLSearchParams, Intl, Date: Clock,
    document: {querySelector: () => ({innerHTML: ''})}, console,
    fetch: async url => {requested.push(url); return {ok: true, json: async () => read(url.replace('/nfl/', ''))};}
  });
  vm.runInContext(fs.readFileSync(path.join(root, 'dist/nfl/catalog.js'), 'utf8'), context);
  return {catalog: await context.window.GoFigureCatalog, requested};
}

test('approved NFL expansion is complete and scheduled in the reviewed order', () => {
  const publicSchedule = read('schedule.json');
  const reviewSchedule = read('review-schedule.json');
  assert.equal(publicSchedule.releases.length, 40);
  for (const release of publicSchedule.releases) {
    const review = reviewSchedule.releases.find(r => r.id === release.id);
    assert.equal(review.file, release.file);
    assert.equal(review.day, release.day);
  }
  assert.equal(reviewSchedule.releases.length, 40);
  const drafts = reviewSchedule.releases.filter(release => release.day > 20);
  assert.equal(drafts.length, 20);
  for (const release of drafts) {
    const game = read(release.file);
    assert.equal(release.reviewOnly, undefined);
    assert.equal(game.playerCatalog, 'players-expansion.json');
    assert.deepEqual(game.questions.map(q => q.type), ['choice', 'choice', 'odd-one-out', 'ranking', 'country-board']);
    const board = game.questions[4];
    assert.ok(board.boardLimit >= 7 && board.boardLimit <= 10);
    assert.equal(board.rows.length, board.boardLimit);
    assert.equal(board.boardTeamHints.length, board.boardLimit);
    assert.notEqual(game.questions[0].answer, game.questions[1].answer);
  }
});

test('public NFL visitors cannot select or load draft days through query parameters', async () => {
  const {catalog, requested} = await loadCatalog('www.playgofigure.com', '?review=1&day=21', '2026-11-30T20:00:00Z');
  assert.equal(catalog.edition, 'NFL-002');
  assert.equal(requested[0], '/nfl/schedule.json');
  assert.ok(!requested.some(url => url.includes('review-schedule') || url.includes('expansion') || url.includes('day-21')));
});

test('local NFL review loads the new day and its separate full player catalog', async () => {
  const {catalog, requested} = await loadCatalog('localhost', '?review=1&day=21', '2026-11-30T20:00:00Z');
  assert.equal(catalog.edition, 'NFL-021');
  assert.equal(catalog.payload.theme, 'Dual-Threat QBs');
  assert.equal(requested[0], '/nfl/review-schedule.json');
  assert.ok(requested.includes('/nfl/players-expansion.json'));
});

test('NFL calendar stops after the final approved release', async () => {
  const {catalog} = await loadCatalog('www.playgofigure.com', '', '2027-01-08T20:00:00Z');
  assert.equal(catalog.payload, null);
});

test('NFL public and local calendars both use the approved order', async () => {
  const instant = '2026-12-01T20:00:00Z';
  const local = await loadCatalog('localhost', '?review=1', instant);
  const publicGame = await loadCatalog('www.playgofigure.com', '', instant);
  assert.equal(local.catalog.edition, 'NFL-009');
  assert.equal(local.catalog.payload.theme, 'Throwback to 2018');
  assert.equal(local.catalog.gameDate, '2026-12-01');
  assert.equal(publicGame.catalog.edition, 'NFL-009');
});

test('upcoming NFL MC answers vary across the release queue', () => {
  const upcoming = read('review-schedule.json').releases.slice(2).map(r=>read(r.file));
  const pairs=upcoming.map(g=>g.questions.slice(0,2).map(q=>q.answer));
  assert.equal(new Set(pairs.slice(0,4).flat()).size,8,'opening four days use eight distinct answers');
  const frequency=new Map();
  for(let i=0;i<pairs.length;i++) {
    assert.equal(new Set(pairs[i]).size,2);
    for(const answer of pairs[i]) {
      frequency.set(answer,(frequency.get(answer)||0)+1);
      assert.ok(!pairs[i-1]?.includes(answer),`${upcoming[i].theme}: repeats yesterday’s ${answer}`);
    }
  }
  assert.ok(frequency.size>=25);
  assert.ok(Math.max(...frequency.values())<=8);
  const catchOrTD=pairs.flat().filter(a=>a==='Receptions'||a.toLowerCase().includes('touchdowns')).length;
  assert.ok(catchOrTD<=19,'no more than a quarter of upcoming answers are catches or touchdowns');
});

test('Total touchdowns is named consistently in the source and playable drafts', () => {
  for(const release of read('review-schedule.json').releases) {
    assert.ok(!JSON.stringify(read(release.file)).includes('Touchdowns scored'));
  }
  const board=read('day-35.json').questions[4];
  assert.match(board.boardTitle,/Total touchdowns/);
  assert.match(board.boardHintNote,/Touchdown passes thrown do not count/);
});

test('Super Bowl Champions covers four winning teams and a seven-team final board', () => {
  const game=read('day-6.json');
  assert.deepEqual(game.questions.slice(0,4).map(q=>q.year),[2017,2021,2020,2013]);
  const board=game.questions[4];
  assert.equal(board.boardLimit,7);
  assert.ok(board.rows.some(r=>r[1]==='Seahawks'));
  assert.match(board.answer,/2013–2021/);
});
