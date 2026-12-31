const test = require('node:test');
const assert = require('node:assert/strict');
const {scopedStorage} = require('../src/social/storage');
const history = require('../dist/history');

test('each import visits each native key once and uses only current, in-scope saves', () => {
  const values = new Map();
  let calls = 0;
  const raw = {
    get length() { return values.size; },
    key(i) { calls++; return [...values.keys()][i] ?? null; },
    getItem(k) { return values.get(k) ?? null; },
    setItem(k, v) { values.set(k, v); },
    removeItem(k) { values.delete(k); }
  };
  const [guest, a, b] = [null, 'a', 'ab'].map(user => scopedStorage(raw, user));
  const key = i => 'go-figure-football-v1-NFL-' + i;
  const save = JSON.stringify({index: 5, scoringVersion: 2,
    rounds: [2, 2, 2, 4, 5].map(score => ({score, guesses: []}))});
  guest.setItem(key(100), save);
  b.setItem(key(101), save);
  for (let i = 200; i < 300; i++) a.setItem(key(i), save);
  const check = (store, expected) => {
    calls = 0;
    const size = raw.length;
    assert.deepEqual(history.importSavedCompletions(store), {imported: expected, available: true});
    assert.equal(calls, size);
  };
  check(a, 100);
  check(guest, 1);
  check(b, 1);
  assert.deepEqual(Object.keys(history.read(guest).records), ['nfl:NFL-100']);
  assert.deepEqual(Object.keys(history.read(b).records), ['nfl:NFL-101']);
  const old = a.snapshotKeys();
  // Simulate a different tab replacing one key. Storage length is unchanged.
  raw.removeItem('gf-account:a:' + key(200));
  raw.setItem('gf-account:a:' + key(300), save);
  check(a, 1);
  assert.ok(old.includes(key(200)) && !old.includes(key(300)));
  assert.equal(history.read(a).records['nfl:NFL-300'].score, 15);
  check(a, 0);
});

test('unavailable key enumeration does not write partial history', () => {
  const storage = scopedStorage({length: 3, key() { throw Error('blocked'); }}, 'a');
  assert.deepEqual(history.importSavedCompletions(storage), {imported: 0, available: false});
});
