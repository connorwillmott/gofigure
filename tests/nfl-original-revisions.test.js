const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.join(__dirname, '..');
const config = require('../content/nfl-original-revisions.json');
const readDay = day => JSON.parse(fs.readFileSync(path.join(root, `dist/nfl/day-${day}.json`)));

test('original NFL revisions preserve the already-published games and release dates', () => {
  for (const [file, expected] of Object.entries(config.preservedEditions)) {
    const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'dist/nfl', file))).digest('hex');
    assert.equal(hash, expected, file);
  }
  for (const update of config.editions) assert.equal(readDay(update.day).revision, update.revision);
  const schedule = require('./helpers/sports-calendars').legacy.nfl;
  const prepared = require('../content/prepared-120-publication/sports-release-plan.json').sports.nfl;
  assert.equal(schedule.releases.length, 40 + prepared.extensions.length);
  assert.deepEqual(schedule.releases.slice(0,40),prepared.baselineReleases);
  assert.equal(schedule.releases[0].date, '2026-11-29');
  assert.equal(schedule.releases[39].date, '2027-01-07');
});

test('every player in the rebuilt Hall of Famers rounds belongs to the verified eligibility list', () => {
  const allowed = new Set(config.hallEligibility.players.map(player => player.name));
  const ids = new Set(config.hallEligibility.players.map(player => player.playerId));
  for (const q of readDay(17).questions.slice(0, 4)) {
    for (const row of q.rows) assert.ok(allowed.has(row[1]), row[1]);
    if (q.oddOut) assert.ok(allowed.has(q.oddOut.country), q.oddOut.country);
    assert.ok(q.eligibilityPlayerIds.every(id => ids.has(id)));
    assert.ok(q.additionalSources.some(source => source.url === config.hallEligibility.source));
  }
  assert.ok(!allowed.has('Brandon Stokley'));
  assert.ok(!allowed.has('Khalil Mack'));
});

test('1999 rushing and passing repairs match the independently recorded official NFL tables', () => {
  for (const table of config.officialTables) {
    const q = readDay(table.day).questions[table.round - 1];
    assert.equal(q.source, table.source);
    const values = new Map(table.rows);
    for (const row of q.rows) assert.equal(Number(row[2].replaceAll(',', '')), values.get(row[1]), row[1]);
    if (q.oddOut) {
      assert.equal(Number(q.oddOut.value.replaceAll(',', '')), values.get(q.oddOut.country));
      assert.equal(q.oddOut.rank, table.rows.findIndex(row => row[0] === q.oddOut.country) + 1);
    }
  }
});

test('Special Teams expands the complete kicking board and removes distance-bucket guessing', () => {
  const game = readDay(7);
  assert.equal(game.theme, 'Special Teams');
  assert.equal(game.questions[1].answer, 'Punt return yards');
  assert.equal(game.questions[4].boardLimit, 10);
  assert.equal(game.questions[4].rows.length, 10);
});
