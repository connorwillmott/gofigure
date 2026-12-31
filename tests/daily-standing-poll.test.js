const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {setImmediate: settle} = require('node:timers/promises');

const day = '2026-12-31';
function score(rank = 5) {
  return {scope: 'world', start: day, end: day, joined: true, possible: 60, available: 4,
    totalPlayers: 24, rows: [{isYou: true, points: 46, played: 4, rank}]};
}

// Exercise both the standing and the actual ten-second shared leaderboard cache.
// Deliver ticks explicitly because browsers may throttle or freeze hidden tabs.
function fixture() {
  let now = Date.parse(day + 'T18:00:00Z');
  const ticks = [], subscribers = [], calls = [];
  const document = Object.assign(new EventTarget(), {hidden: false, querySelector: () => null});
  const window = Object.assign(new EventTarget(), {
    document, Intl,
    Date: class extends Date {
      constructor(...args) { super(...(args.length ? args : [now])); }
      static now() { return now; }
    },
    setInterval(fn, ms) { if (ms === 60000) ticks.push(fn); },
    GoFigureGames: {
      pacificDate: () => day,
      dailySummary: () => ({allComplete: true, points: 46, possible: 60})
    },
    GoFigureSocial: {
      enabled: true, user: {id: 'fixture'},
      subscribe(fn) { subscribers.push(fn); },
      async worldLeaderboard(game, period) {
        calls.push([game, period]);
        return fixtureState.fetchBoard();
      }
    }
  });
  const classes = {add() {}, remove() {}}, line = {classList: classes}, button = {};
  let standing;
  const share = {className: 'primary', before(node) { standing = node; }};
  const host = {isConnected: true, classList: classes, querySelector(selector) {
    return selector === '.daily-standing' ? standing : share;
  }};
  document.createElement = () => ({
    querySelector: selector => selector === 'button' ? button : line,
    remove() { standing = null; }
  });
  window.window = window;
  const context = vm.createContext(window);
  for (const script of ['leaderboard-ui', 'daily-standing']) {
    vm.runInContext(fs.readFileSync(require.resolve('../dist/' + script), 'utf8'), context);
  }
  const fixtureState = {
    window, document, calls, line, share, fetchBoard: score,
    mounted: () => !!standing,
    notify() { subscribers.forEach(fn => fn()); },
    mount(from = 'home') { window.GoFigureDailyStanding.mount(host, {games: [], date: day, from}); },
    visibility(hidden) {
      document.hidden = hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    },
    advance(ms) { now += ms; },
    async minutes(count) {
      for (let i = 0; i < count; i++) {
        now += 60000;
        ticks.forEach(fn => fn());
        await settle();
      }
    }
  };
  return fixtureState;
}

test('a finished day pauses hidden polls and refreshes once on return', async t => {
  const f = fixture();
  f.mount();
  await settle();
  assert.equal(f.line.textContent, '#5 on Global today');
  assert.equal(f.calls.length, 1);
  f.visibility(true);
  await f.minutes(30);
  const beforeReturn = f.calls.length;
  f.advance(20000); // Return after the shared leaderboard cache would have expired.
  f.fetchBoard = () => score(3);
  f.visibility(false);
  f.window.dispatchEvent(new Event('focus'));
  await settle();
  t.diagnostic('Calls through 30 hidden ticks: ' + beforeReturn + ', including return: ' + f.calls.length);
  assert.equal(beforeReturn, 1);
  assert.deepEqual(f.calls, [['all', 'today'], ['all', 'today']]);
  assert.equal(f.line.textContent, '#3 on Global today');
  assert.equal(f.share.className, 'primary');
});

test('visible pages and browsers without document.hidden keep polling', async () => {
  for (const supportsVisibility of [true, false]) {
    const f = fixture();
    if (!supportsVisibility) delete f.document.hidden;
    f.mount();
    await f.minutes(30);
    assert.equal(f.calls.length, 31);
    assert.equal(f.line.textContent, '#5 on Global today');
  }
});

test('hidden scorecards defer the first request and recover from a dropped connection', async () => {
  const f = fixture();
  f.visibility(true);
  f.mount('scorecard');
  f.notify();
  assert.equal(f.calls.length, 0);
  f.fetchBoard = () => {throw TypeError('offline');};
  f.visibility(false);
  await settle();
  assert.equal(f.line.textContent, 'See today’s scores');
  f.fetchBoard = score;
  await f.minutes(1);
  assert.equal(f.calls.length, 2);
  assert.equal(f.line.textContent, '#5 on Global today');
  assert.equal(f.share.className, 'text-button');
});

test('returning refresh wins over a slow pre-hide request', async () => {
  const f = fixture();
  let release;
  f.fetchBoard = () => new Promise(resolve => { release = resolve; });
  f.mount();
  f.visibility(true);
  await f.minutes(1);
  f.fetchBoard = () => score(3);
  f.visibility(false);
  await settle();
  release(score(9));
  await settle();
  assert.equal(f.line.textContent, '#3 on Global today');
  assert.equal(f.calls.length, 2);
});

test('midnight and account changes invalidate hidden standings', async () => {
  for (const change of ['date', 'user']) {
    const f = fixture();
    f.mount();
    await settle();
    f.visibility(true);
    if (change === 'date') f.window.GoFigureGames.pacificDate = () => '2027-01-01';
    else {
      f.window.GoFigureSocial.user = {id: 'another-fixture'};
      f.notify();
      assert.ok(!f.mounted());
    }
    f.visibility(false);
    assert.ok(!f.mounted());
    assert.equal(f.calls.length, 1);
  }
});
