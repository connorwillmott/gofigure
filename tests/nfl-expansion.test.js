const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, 'dist/nfl', file), 'utf8'));
const preparedPlan = require('../content/prepared-120-publication/sports-release-plan.json').sports.nfl;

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
  const publicSchedule = require('./helpers/sports-calendars').legacy.nfl;
  const reviewSchedule = read('review-schedule.json');
  assert.equal(publicSchedule.releases.length, 40 + preparedPlan.extensions.length);
  assert.deepEqual(publicSchedule.releases.slice(0, 40), preparedPlan.baselineReleases);
  for (const release of publicSchedule.releases.slice(0, 40)) {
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
  const {catalog} = await loadCatalog('www.playgofigure.com', '', new Date(Date.parse(read('schedule.json').releases.at(-1).date+'T20:00:00Z')+86400000).toISOString());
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

// Additive publication has separate gates; the original forty checks above
// retain every original clue, lineup, source-repair and variety assertion.
test('prepared NFL games append a dated contiguous reviewed extension and preserve every original payload',()=>{
 const crypto=require('node:crypto'),schedule=require('./helpers/sports-calendars').legacy.nfl,readRoot=f=>JSON.parse(fs.readFileSync(path.join(root,f)));
 const review=new Map(readRoot('content/prepared-120-publication/sports-current-review.json').editions.filter(e=>e.game==='nfl').map(e=>[e.id,e]));
 assert.equal(preparedPlan.baselineCount,40);assert.equal(preparedPlan.extensions.length,26);assert.equal(schedule.releases[40].date,'2027-01-08');assert.equal(schedule.releases.at(-1).date,'2027-02-02');
 const fields=['date','day','id','file'];assert.deepEqual(schedule.releases.slice(40),preparedPlan.extensions.map(r=>Object.fromEntries(fields.map(k=>[k,r[k]]))));
 for(const [f,sha]of Object.entries(preparedPlan.baselineFiles))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex'),sha,f);
 const metrics=new Set(),ids=new Set();
 for(const [i,release]of preparedPlan.extensions.entries()){
  assert.equal(release.date,new Date(Date.UTC(2027,0,8+i)).toISOString().slice(0,10));assert.ok(!ids.has(release.id));ids.add(release.id);
  const g=read(release.file),original=readRoot(release.source),names=read(g.playerCatalog);assert.equal(review.get(g.id).status,'pass');
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,release.source))).digest('hex'),release.sourceSha256);
  assert.equal(g.id,release.id);assert.ok(!Object.hasOwn(g,'guessNames'));assert.deepEqual(names,original.guessNames);assert.deepEqual(g.questions,original.questions);assert.deepEqual(g.aliases,original.aliases);
  assert.deepEqual(g.questions.map(q=>q.type),['choice','choice','odd-one-out','ranking','country-board']);assert.notEqual(g.questions[0].answer,g.questions[1].answer);
  const prior=new Set();
  for(const [round,q]of g.questions.entries()){
   assert.equal(q.rows.length,q.playerIds.length);assert.ok(Number.isInteger(q.year));assert.match(q.detail,new RegExp(q.year+' regular season'));
   for(const id of [...q.playerIds,...(q.oddPlayerId?[q.oddPlayerId]:[])])assert.match(q.officialEvidence[id],/^https:\/\/(www\.nfl\.com|www\.espn\.com|sports\.core\.api\.espn\.com)\//);
   if(round<2){metrics.add(q.answer);assert.equal(new Set(q.options).size,4);assert.ok(q.options.includes(q.answer));}
   if(round<4){q.rows.forEach(r=>prior.add(r[1]));if(q.oddOut)prior.add(q.oddOut.country);}
   if(round===3)assert.deepEqual([...q.order].sort(),[0,1,2,3]);
  }
  const board=g.questions[4];assert.ok(board.rows.length>=7&&board.rows.length<=10);assert.equal(board.rows.length,board.boardLimit);assert.ok(board.rows.filter(r=>prior.has(r[1])).length<=3);
  for(const row of board.rows)assert.ok(names.includes(row[1]));assert.ok(!board.teamsByPlayer);
  const hydrated={...g,guessNames:names};delete hydrated.guessNames;assert.equal(JSON.stringify(hydrated),JSON.stringify(g));
  const actual=read('schedule.json').releases.find(r=>r.id===g.id);if(actual){const fromServer=require('../lib/social/catalog').release('nfl',actual.date);assert.equal(fromServer.edition,g.id);assert.deepEqual(fromServer.payload,g);}else assert.ok(require('./helpers/sports-calendars').plan.sports.nfl.deferredIds.includes(g.id));
 }
 assert.ok(metrics.size>=10);for(const r of review.values())if(r.status==='hold')assert.ok(!schedule.releases.some(x=>x.id===r.id));
});
test('unchanged public NFL loader loads a prepared game and its independent complete catalog',async()=>{
 const first=read('schedule.json').releases.find(r=>preparedPlan.extensions.some(p=>p.id===r.id));const {catalog,requested}=await loadCatalog('www.playgofigure.com','',first.date+'T20:00:00Z');assert.equal(catalog.edition,first.id);assert.ok(catalog.payload.guessNames.length>500);assert.ok(requested.some(p=>p.includes('/prepared/nfl/players/')));
});
