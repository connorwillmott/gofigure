const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const text = require('../dist/text.js');
const scoring = require('../dist/scoring.js');
const stateApi = require('../dist/state.js');

function loadBrowserFile(relativePath, exposedNames, globals = {}) {
  const source = fs.readFileSync(path.join(root, relativePath), 'utf8');
  const context = vm.createContext({
    window: {GoFigureText: text},
    ...globals
  });
  vm.runInContext(`${source}\nglobalThis.__tested = {${exposedNames.join(',')}};`, context, {
    filename: relativePath
  });
  return context.__tested;
}

const deterministicMath = Object.create(Math);
deterministicMath.random = () => 0;
const formats = loadBrowserFile('dist/formats.js', [
  'displayCountryName', 'countryFlag', 'formatFigure', 'curate', 'shuffled',
  'rankingIndices', 'startRound', 'rankingScore', 'choiceView', 'rankingView', 'footballBoardUsesTeamHints'
], {Math: deterministicMath});
const judgeApi = loadBrowserFile('dist/judge.js', [
  'normalizeGuess', 'terms', 'sameWord', 'isOlderPopulationShare', 'judge'
]);

test('NFL board logo hints default off outside drafts and explicit specialist exceptions', () => {
  assert.equal(formats.footballBoardUsesTeamHints('NFL-009', 'Throwback to 2018'), false);
  assert.equal(formats.footballBoardUsesTeamHints('NFL-021', 'Dual-Threat QBs'), false);
  assert.equal(formats.footballBoardUsesTeamHints('NFL-022', 'Eagles'), false);
  assert.equal(formats.footballBoardUsesTeamHints('NFL-999', 'A future theme'), false);
  assert.equal(formats.footballBoardUsesTeamHints('NFL-016', 'Draft Night · 2024'), true);
  for (const edition of ['NFL-007', 'NFL-017', 'NFL-018', 'NFL-027', 'NFL-031']) {
    assert.equal(formats.footballBoardUsesTeamHints(edition, 'Specialist board'), true);
  }
});

function country(name) {
  return {name, key: text.canonicalCountry(name), code: name.slice(0, 2).toUpperCase(), flag: ''};
}

test('normalizes accents, punctuation, apostrophes, and leading filler', () => {
  assert.equal(text.normalize('  The Côte d’Ivoire!  '), 'cote divoire');
  assert.equal(text.normalize('Most people aged 65+'), 'people aged 65');
  assert.equal(text.normalize(''), '');
});

test('canonicalizes common country spellings to the board labels', () => {
  const cases = [
    ['USA', 'united states'],
    ['United States of America', 'united states'],
    ['China, mainland', 'china'],
    ['DRC', 'dr congo'],
    ['Congo-Brazzaville', 'republic of the congo'],
    ['Côte d’Ivoire', 'ivory coast'],
    ['Turkey', 'turkiye'],
    ['Viet Nam', 'vietnam'],
    ['Palestine', 'west bank and gaza'],
    ['', '']
  ];
  for (const [input, expected] of cases) assert.equal(text.canonicalCountry(input), expected, input);
});

test('country suggestions rank prefixes first and tolerate short misspellings', () => {
  const countries = ['Canada', 'China', 'Chad', 'Chile', 'DR Congo', 'Ivory Coast'].map(country);
  assert.equal(text.countrySuggestions('china', countries)[0].name, 'China');
  assert.equal(text.countrySuggestions('chna', countries)[0].name, 'China');
  assert.equal(text.countrySuggestions('drc', countries)[0].name, 'DR Congo');
  assert.equal(text.countrySuggestions('cote', countries)[0].name, 'Ivory Coast');
  assert.deepEqual(text.countrySuggestions('   ', countries), []);
});

test('edit distance handles edits and caps irrelevant long-distance matches', () => {
  assert.equal(text.editDistance('china', 'chna'), 1);
  assert.equal(text.editDistance('china', 'chnia'), 2);
  assert.equal(text.editDistance('china', 'chile'), 2);
  assert.equal(text.editDistance('abcdefgh', 'x'), 3);
});

test('country display names use familiar labels and flags use regional indicator pairs', () => {
  assert.equal(formats.displayCountryName('West Bank and Gaza'), 'Palestine');
  assert.equal(formats.displayCountryName('Viet Nam'), 'Vietnam');
  assert.equal(formats.countryFlag('United States'), '🇺🇸');
  assert.equal(formats.countryFlag('Not a country'), '');
});

test('figure formatting keeps precision consistent and respects hidden units', () => {
  const decimalPuzzle = {answer: 'Land area', rows: [['', 'A', '3.2'], ['', 'B', '2']]};
  assert.equal(formats.formatFigure(decimalPuzzle, '2'), '2.0 km²');
  assert.equal(formats.formatFigure(decimalPuzzle, '3.2'), '3.2 km²');
  assert.equal(formats.formatFigure(decimalPuzzle, '3.2', false, false), '3.2');

  const integerPuzzle = {answer: 'Total population', rows: [['', 'A', '12'], ['', 'B', '8']]};
  assert.equal(formats.formatFigure(integerPuzzle, '8'), '8 people');

  const fertility = {answer: 'Total fertility rate', rows: [['', 'A', '6.0']]};
  assert.equal(formats.formatFigure(fertility, '6.0'), '6.0');
  assert.equal(formats.formatFigure(fertility, '6.0', true), '6.0 births/woman');
});

test('curation maps a source dataset to the expected daily round type and choice set', () => {
  const source = {answer: 'Land area', rows: [['', 'Canada', '9.9M']], source: 'https://example.test/source'};
  const curated = formats.curate('1.1', 0, {'RF-001': [source]}, []);
  assert.equal(curated.answer, 'Land area');
  assert.equal(curated.type, 'choice');
  assert.equal(curated.level, 'Easy');
  assert.equal(curated.year, 2022);
  assert.equal(curated.rows[0][0], '🇨🇦');
  assert.equal(curated.options.length, 4);
  assert.ok(curated.options.includes(curated.answer));
});

test('scoring follows the 1–5 round weights, caps, misses, and scorecard rules', () => {
  assert.deepEqual([...scoring.POINTS_BY_ROUND], [1, 2, 3, 4, 5]);
  assert.equal(scoring.MAX_GAME_POINTS, 15);
  assert.equal(scoring.maxPointsForRound(-1), 0);
  assert.equal(scoring.maxPointsForRound(5), 0);

  assert.equal(scoring.scoreChoice(0, true), 1);
  assert.equal(scoring.scoreChoice(1, true), 2);
  assert.equal(scoring.scoreChoice(1, false), 0);
  assert.equal(scoring.scoreFreeForm(2, false), 3);
  assert.equal(scoring.scoreFreeForm(3, false, 2), 2);
  assert.equal(scoring.scoreFreeForm(3, true), 2, 'choice conversion caps a four-point question at two');
  assert.equal(scoring.scoreFreeForm(3, true, 3), 1, 'prior misses reduce converted-round points');
  assert.equal(scoring.scoreCountryBoard(4, 3), 3);
  assert.equal(scoring.scoreCountryBoard(4, 9), 5);
  assert.equal(scoring.scoreCountryBoard(4, -1), 0);
  assert.equal(scoring.roundPoints({score: null}), 0);
  assert.equal(scoring.roundPoints({score: 4}), 4);
});

test('ranking awards partial credit for relative order, including shifted entries', () => {
  const puzzle = {rows: [
    ['', 'A', '100'], ['', 'B', '90'], ['', 'C', '90'],
    ['', 'D', '80'], ['', 'E', '70'], ['', 'F', '60']
  ]};
  assert.deepEqual([...formats.rankingIndices(puzzle)], [0, 1, 3, 5]);
  assert.deepEqual({...formats.rankingScore([0, 1, 3, 5], [0, 1, 3, 5])}, {points: 4, right: 6, pairs: 6});
  assert.deepEqual({...formats.rankingScore([1, 0, 3, 5], [0, 1, 3, 5])}, {points: 3, right: 5, pairs: 6});
  assert.deepEqual({...formats.rankingScore([5, 3, 1, 0], [0, 1, 3, 5])}, {points: 0, right: 0, pairs: 6});
  assert.deepEqual({...formats.rankingScore([5, 0, 1, 3], [0, 1, 3, 5])}, {points: 2, right: 3, pairs: 6}, 'three correctly ordered entries survive a misplaced leader');
  const permutations = xs => xs.length ? xs.flatMap((x,i) => permutations(xs.filter((_,j)=>j!==i)).map(tail=>[x,...tail])) : [[]];
  const distribution = Array(7).fill(0);
  for(const order of permutations([0,1,2,3])) {
    const result = formats.rankingScore(order,[0,1,2,3]);
    distribution[result.right]++;
    assert.equal(result.points, [0,1,1,2,3,3,4][result.right]);
    assert.equal(result.points===4, order.every((v,i)=>v===i));
  }
  assert.deepEqual(distribution,[1,3,5,6,5,3,1]);
});

test('round initialization preserves the correct state shape for each round type', () => {
    const choice = formats.startRound({type: 'choice', options: ['A', 'B', 'C', 'D']});
    assert.deepEqual([...choice.guesses], []);
    assert.equal(choice.score, null);
    assert.deepEqual([...choice.options].sort(), ['A', 'B', 'C', 'D']);

    const board = formats.startRound({type: 'country-board', options: ['x'], rows: []});
    assert.deepEqual([...board.hits], []);

    const odd = formats.startRound({type: 'odd-one-out', options: [], rows: []});
    assert.equal(odd.options.length, 5);
    assert.equal(odd.options.filter(option => option === 'odd-out').length, 1);
    assert.equal(odd.options.filter(Number.isInteger).length, 4);

    const ranking = formats.startRound({type: 'ranking', options: ['unused'], rows: [
      ['', 'A', '100'], ['', 'B', '80'], ['', 'C', '60'], ['', 'D', '40']
    ]});
    assert.deepEqual([...ranking.order].sort((a, b) => a - b), [0, 1, 2, 3]);
    assert.equal(ranking.order.length, 4);
});

test('ranking and choice views include the interaction controls and accessible context', () => {
  assert.match(formats.choiceView({options: ['A', 'B']}), /data-choice="1"/);
  const markup = formats.rankingView({answer: 'Population', rows: [['🇨🇦', 'Canada'], ['🇺🇸', 'United States']]}, {order: [1, 0]});
  assert.match(markup, /aria-describedby="ranking-help"/);
  assert.match(markup, /Submit ranking/);
  assert.match(markup, /Move .* up/);
});

test('answer judge distinguishes correct, near, related, unrelated, and typo guesses', () => {
  const puzzle = {
    answer: 'Total fertility rate',
    aliases: ['fertility rate', 'children per woman'],
    hot: ['births per woman'],
    warm: ['population'],
    cold: ['coffee production']
  };
  assert.equal(judgeApi.judge(puzzle, 'children per woman'), 'Correct');
  assert.equal(judgeApi.judge(puzzle, 'fertilty rate'), 'Correct');
  assert.equal(judgeApi.judge(puzzle, 'births per woman'), 'Hot');
  assert.equal(judgeApi.judge(puzzle, 'population'), 'Warm');
  assert.equal(judgeApi.judge(puzzle, 'coffee production'), 'Cold');
  assert.equal(judgeApi.judge(puzzle, '!!!'), 'Cold');
});

test('population-over-65 rubric accepts whole-population percentage phrasing only', () => {
  assert.equal(judgeApi.judge({judgeProfile: 'olderPopulationShare', answer: 'Share of people aged 65 or older', aliases: [], hot: [], warm: []}, 'percentage of population over 65'), 'Correct');
  assert.equal(judgeApi.judge({judgeProfile: 'olderPopulationShare', answer: 'Share of people aged 65 or older', aliases: [], hot: [], warm: []}, 'population aged 65 plus'), 'Warm');
  assert.equal(judgeApi.isOlderPopulationShare('percentage of people aged 65 and older'), true);
  assert.equal(judgeApi.isOlderPopulationShare('share of the population aged 65 and older'), true);
  assert.equal(judgeApi.isOlderPopulationShare('percentage of people aged 60 or older'), false);
  assert.equal(judgeApi.isOlderPopulationShare('percentage of people over 65 and their GDP'), false);
});

test('daily edition loader selects Pacific-date games, scheduled editions, and explicit review editions', async () => {
  const source = fs.readFileSync(path.join(root, 'dist/week.js'), 'utf8');
  const manifest = {
    timeZone: 'America/Los_Angeles',
    cycleStartDate: '2026-11-28',
    releaseStartDate: '2026-11-29',
    editions: [
      {id: 'RF-001', index: 0, file: 'editions/RF-001.json'},
      {id: 'RF-002', index: 1, file: 'editions/RF-002.json'},
      {id: 'RF-003', index: 2, file: 'editions/RF-003.json'}
    ],
    releaseSchedule: [{date: '2026-11-29', edition: 'RF-001'}],
    playtestFile: 'editions/playtest.json'
  };

  async function load(at, search = '', hostname = 'playgofigure.com') {
    const requestedFiles = [];
    const replacedUrls = [];
    const gameElement = {};
    class FixedDate extends Date {
      constructor(...args) { super(...(args.length ? args : [at])); }
    }
    const context = vm.createContext({
      window: {},
      document: {querySelector: () => gameElement},
      location: {search, pathname: '/', hash: '', hostname},
      history: {replaceState: (_state, _title, url) => replacedUrls.push(url)},
      URLSearchParams,
      Date: FixedDate,
      fetch: async url => {
        requestedFiles.push(url);
        const payload = url.endsWith('manifest.json') ? manifest : {id: url.split('/').at(-1).replace('.json', '')};
        return {ok: true, json: async () => payload};
      }
    });
    vm.runInContext(source, context, {filename: 'dist/week.js'});
    const result = await context.window.GoFigureCatalog;
    return {result, requestedFiles, gameElement, replacedUrls};
  }

  const beforeMidnight = await load('2026-11-29T07:59:59.999Z');
  assert.equal(beforeMidnight.result.gameDate, '2026-11-28');
  assert.equal(beforeMidnight.result.edition, 'RF-001');

  const atMidnight = await load('2026-11-29T08:00:00.000Z');
  assert.equal(atMidnight.result.gameDate, '2026-11-29');
  assert.equal(atMidnight.result.edition, 'RF-001');
  assert.equal(atMidnight.requestedFiles.length, 2, 'loads the manifest and one edition payload only');

  const explicitEdition = await load('2026-11-29T08:00:00.000Z', '?game=RF-002');
  assert.equal(explicitEdition.result.edition, 'RF-001', 'public visitors always receive the scheduled daily game');
  assert.deepEqual(explicitEdition.replacedUrls, ['/'], 'the public URL is cleaned back to the homepage');

  const productionReviewOverride = await load('2026-11-29T08:00:00.000Z', '?game=RF-002&review=1');
  assert.equal(productionReviewOverride.result.edition, 'RF-001', 'production never exposes a fixed-edition override');
  assert.deepEqual(productionReviewOverride.replacedUrls, ['/']);

  const reviewEdition = await load('2026-11-29T08:00:00.000Z', '?game=RF-002&review=1', '127.0.0.1');
  assert.equal(reviewEdition.result.edition, 'RF-002', 'review mode can still select an edition');
  assert.deepEqual(reviewEdition.replacedUrls, [], 'review links retain their edition and mode');

  const playtest = await load('2026-11-29T08:00:00.000Z', '?game=playtest&review=1', 'localhost');
  assert.equal(playtest.result.edition, 'playtest');
  assert.match(playtest.requestedFiles.at(-1), /playtest\.json$/);

  const referral = await load('2026-11-29T08:00:00.000Z', '?ref=scorecard');
  assert.equal(referral.result.shareReferral, true);
  assert.deepEqual(referral.replacedUrls, ['/'], 'legacy referral URLs are cleaned after attribution is read');

  const unscheduled = await load('2026-11-30T08:00:00.000Z');
  assert.equal(unscheduled.result.edition, null, 'does not silently fall back to an old game');
  assert.match(unscheduled.gameElement.innerHTML || '', /not scheduled yet/);
});

test('entry page removes public query strings before loading app scripts', () => {
  const html = fs.readFileSync(path.join(root, 'dist/country/index.html'), 'utf8');
  const bootstrap = fs.readFileSync(path.join(root, 'dist/url-context.js'), 'utf8');
  const cleanupScript = html.search(/src="\/url-context\.js(?:\?[^"]*)?"/);
  const dailyLoader = html.search(/src="\/week\.js(?:\?[^"]*)?"/);
  assert.ok(cleanupScript >= 0 && dailyLoader > cleanupScript, 'URL cleanup loads before the daily game loader');

  function run(search, hostname) {
    const replacedUrls = [];
    const context = vm.createContext({
      URLSearchParams,
      location: {search, hostname, pathname: '/', hash: ''},
      history: undefined,
      window: {}
    });
    context.window.history = {replaceState: (_state, _title, url) => replacedUrls.push(url)};
    vm.runInContext(bootstrap, context);
    return {urlContext: context.window.GoFigureUrlContext, replacedUrls};
  }

  const publicVisit = run('?game=RF-002&ref=scorecard', 'www.playgofigure.com');
  assert.deepEqual(JSON.parse(JSON.stringify(publicVisit.urlContext)), {reviewMode: false, requested: null, shareReferral: true});
  assert.deepEqual(publicVisit.replacedUrls, ['/']);

  const localReview = run('?game=RF-002&review=1', '127.0.0.1');
  assert.deepEqual(JSON.parse(JSON.stringify(localReview.urlContext)), {reviewMode: true, requested: 'RF-002', shareReferral: false});
  assert.deepEqual(localReview.replacedUrls, []);
});


function stateFixtures() {
  const puzzles = [
    {type: 'choice'}, {type: 'choice'}, {type: 'odd-one-out'},
    {type: 'ranking', rows: [['', 'A', '100'], ['', 'B', '80'], ['', 'C', '60'], ['', 'D', '40']]},
    {type: 'country-board', boardLimit: 7, rows: Array.from({length: 8}, (_, i) => ['', `Country ${i}`, String(100 - i)])}
  ];
  const startRound = () => ({guesses: [], score: null});
  return {puzzles, startRound};
}

function memoryStorage(entries = {}) {
  const values = new Map(Object.entries(entries));
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, value),
    values
  };
}

function oldRounds() {
  return [
    {guesses: [], score: 4, solved: true, outcome: 'Correct'},
    {guesses: [], score: 4, solved: true, outcome: 'Correct'},
    {guesses: [], score: 4, solved: true, outcome: 'Correct'},
    {guesses: [], score: 3, solved: true, outcome: 'Correct', hits: [0, 2, 3]},
    {guesses: [], score: 3, solved: false, outcome: 'Partial credit', order: [1, 0, 2, 3], submittedOrder: [1, 0, 2, 3]}
  ];
}

test('fresh game state starts at round one with five empty scoring rounds', () => {
  const {puzzles, startRound} = stateFixtures();
  const fresh = stateApi.createFreshState(puzzles, startRound);
  assert.equal(fresh.version, 5);
  assert.equal(fresh.index, 0);
  assert.equal(fresh.rounds.length, 5);
  assert.ok(fresh.rounds.every(round => round.score === null && round.guesses.length === 0));
});

test('saved-state restore rejects corrupt JSON and invalid round shapes safely', () => {
  const {puzzles, startRound} = stateFixtures();
  const params = {storageKey: 'current', previousKeys: [], edition: 'RF-001', puzzles, startRound,
    rankingIndices: formats.rankingIndices, maxPointsForRound: scoring.maxPointsForRound, scoreCountryBoard: scoring.scoreCountryBoard};
  assert.equal(stateApi.restoreSavedState({...params, storage: memoryStorage({current: '{bad json'})}), null);
  assert.equal(stateApi.restoreSavedState({...params, storage: memoryStorage({current: JSON.stringify({version: 5, index: 0, rounds: []})})}), null);
});

test('latest save restores in place and normalizes give-up scores and obsolete hint data', () => {
  const {puzzles, startRound} = stateFixtures();
  const rounds = oldRounds();
  rounds[0].hintsUsed = 1;
  rounds[1].outcome = 'Gave up';
  rounds[1].score = null;
  const storage = memoryStorage({current: JSON.stringify({version: 5, index: 2, rounds})});
  const restored = stateApi.restoreSavedState({storage, storageKey: 'current', previousKeys: [], edition: 'RF-001', puzzles, startRound,
    rankingIndices: formats.rankingIndices, maxPointsForRound: scoring.maxPointsForRound, scoreCountryBoard: scoring.scoreCountryBoard});
  assert.equal(restored.index, 2);
  assert.equal(restored.rounds[1].score, 0);
  assert.equal('hintsUsed' in restored.rounds[0], false);
  assert.equal(restored.rounds[2].score, 4, 'current-version scores stay unchanged');
});

test('v4 saves migrate to 1-2-3-4-5 scoring and repair ranking and board credit', () => {
  const {puzzles, startRound} = stateFixtures();
  const rounds = oldRounds();
  [rounds[3], rounds[4]] = [rounds[4], rounds[3]];
  const storage = memoryStorage({current: JSON.stringify({version: 4, index: 4, rounds})});
  const restored = stateApi.restoreSavedState({storage, storageKey: 'current', previousKeys: [], edition: 'RF-001', puzzles, startRound,
    rankingIndices: formats.rankingIndices, maxPointsForRound: scoring.maxPointsForRound, scoreCountryBoard: scoring.scoreCountryBoard});
  assert.deepEqual(restored.rounds.map(round => round.score), [1, 2, 3, 2, 3]);
  assert.equal(restored.rounds[3].outcome, 'Partial credit');
  assert.equal(restored.rounds[3].pairReport, '2 of 4 countries in the right position.');
  assert.equal(restored.rounds[4].pairReport, 'You found 3 of 7 countries on the board.');
  assert.equal(JSON.parse(storage.getItem('current')).version, 5, 'migration is saved for next load');
});

test('v3 edition saves swap the old final-round order and clamp the active round', () => {
  const {puzzles, startRound} = stateFixtures();
  const rounds = oldRounds();
  const storage = memoryStorage({'go-figure-country-v3-RF-001': JSON.stringify({version: 3, index: 4, rounds})});
  const restored = stateApi.restoreSavedState({storage, storageKey: 'current', previousKeys: ['go-figure-country-v3-RF-001'], edition: 'RF-001', puzzles, startRound,
    rankingIndices: formats.rankingIndices, maxPointsForRound: scoring.maxPointsForRound, scoreCountryBoard: scoring.scoreCountryBoard});
  assert.equal(restored.index, 3);
  assert.equal(restored.analyticsCompleted, false);
  assert.equal(restored.rounds[3].pairReport, '2 of 4 countries in the right position.');
  assert.equal(restored.rounds[4].pairReport, 'You found 3 of 7 countries on the board.');
});

test('v1 and v2 saves preserve the first two rounds and restart at round three', () => {
  for (const version of [1, 2]) {
    const {puzzles, startRound} = stateFixtures();
    const storage = memoryStorage({[`go-figure-country-v${version}-RF-001`]: JSON.stringify({version, index: 4, rounds: oldRounds()})});
    const restored = stateApi.restoreSavedState({storage, storageKey: 'current', previousKeys: [`go-figure-country-v${version}-RF-001`], edition: 'RF-001', puzzles, startRound,
      rankingIndices: formats.rankingIndices, maxPointsForRound: scoring.maxPointsForRound, scoreCountryBoard: scoring.scoreCountryBoard});
    assert.equal(restored.index, 2);
    assert.equal(restored.analyticsCompleted, false);
    assert.deepEqual(restored.rounds.slice(0, 2).map(round => round.score), [1, 2]);
    assert.ok(restored.rounds.slice(2).every(round => round.score === null));
  }
});

test('site metadata, structured data, crawler rules, and sitemap stay aligned', () => {
  const html = fs.readFileSync(path.join(root, 'dist/country/index.html'), 'utf8');
  assert.match(html, /<title>Go Figure — Daily Country Trivia Game<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/www\.playgofigure\.com\/country\/">/);
  assert.match(html, /Play a free daily country puzzle/);
  const jsonLdText = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  assert.ok(jsonLdText, 'structured data block exists');
  const jsonLd = JSON.parse(jsonLdText);
  assert.equal(jsonLd['@type'], 'SoftwareApplication');
  assert.equal(jsonLd.name, 'Go Figure');
  assert.equal(jsonLd.applicationCategory, 'GameApplication');
  assert.equal(jsonLd.offers.price, '0');
  assert.equal(jsonLd.aggregateRating, undefined, 'does not invent ratings');

  const robots = fs.readFileSync(path.join(root, 'dist/robots.txt'), 'utf8');
  assert.match(robots, /User-agent: OAI-SearchBot\s+Allow: \/\s/);
  assert.match(robots, /User-agent: GPTBot\s+Disallow: \/\s/);
  const sitemap = fs.readFileSync(path.join(root, 'dist/sitemap.xml'), 'utf8');
  assert.match(sitemap, /<loc>https:\/\/www\.playgofigure\.com\/<\/loc>/);
  assert.doesNotMatch(sitemap, /\?game=|\?ref=/);

  const footballHtml = fs.readFileSync(path.join(root, 'dist/nfl/index.html'), 'utf8');
  assert.match(footballHtml, /<link rel="canonical" href="https:\/\/www\.playgofigure\.com\/nfl\/">/);
  assert.match(footballHtml, /<meta property="og:url" content="https:\/\/www\.playgofigure\.com\/nfl\/">/);
  assert.match(footballHtml, /<meta property="og:image" content="https:\/\/www\.playgofigure\.com\/share-preview-football\.png">/);
  assert.match(footballHtml, /<meta property="og:image:type" content="image\/png">/);
  assert.match(footballHtml, /<meta name="twitter:image" content="https:\/\/www\.playgofigure\.com\/share-preview-football\.png">/);
});

test('scorecard links stay on the game route with no game or referral query string', () => {
  const game = fs.readFileSync(path.join(root, 'dist/game.js'), 'utf8');
  assert.match(game, /new URL\("https:\/\/playgofigure\.com\/country\/"\)/);
  assert.ok(game.includes('I scored ${total}/${MAX_GAME_POINTS}. Can you beat me?\\n${squares}'));
  assert.match(game, /navigator\.clipboard\.writeText\(share\)/);
  assert.match(game, /const shareData = \{text: share\}/);
  assert.match(game, /navigator\.share\(shareData\)/);
  assert.match(game, /textContent = "Score copied\."/);
  assert.doesNotMatch(game, /solved · .*partial · .*missed/i);
  assert.match(game, /if \(football\) \{\s+shareUrl\.pathname = "\/nfl\/";/);
  assert.doesNotMatch(game, /shareUrl\.searchParams\.set\("day"/);
  assert.doesNotMatch(game, /history\.replaceState/);
});
