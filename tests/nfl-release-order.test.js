const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const order = require('../content/nfl-release-order.json');
const review = require('../dist/nfl/review-schedule.json');
const publicSchedule = require('../dist/nfl/schedule.json');
const prepared = require('../content/prepared-120-publication/sports-release-plan.json').sports.nfl;
const originalPublicReleases = require('./helpers/sports-calendars').legacy.nfl.releases.slice(0, 40);

test('NFL proposed order contains every edition once and leads with fifteen editorial picks', () => {
  const ids = order.editions.map(item => item.id);
  assert.equal(new Set(ids).size, 40);
  assert.deepEqual([...ids].sort(), Array.from({length: 40}, (_, i) => `NFL-${String(i + 1).padStart(3, '0')}`));
  assert.equal(order.editions.slice(2, 17).filter(item => item.tier === 'lead').length, 15);
  assert.equal(order.editions.filter(item => item.tier === 'lead').length, 15);
  assert.equal(order.editions[2].theme, 'Throwback to 2018');
  for (let index = 2; index < order.editions.length; index++) {
    const previous = new Set(order.editions[index - 1].families);
    assert.ok(order.editions[index].families.every(family => !previous.has(family)), `Similar themes at position ${index + 1}`);
    assert.notEqual(order.editions[index].boardMetric, order.editions[index - 1].boardMetric, `Repeated final-board stat at ${index + 1}`);
    assert.notEqual(order.editions[index].boardFamily, order.editions[index - 1].boardFamily, `Similar final boards at ${index + 1}`);
  }
});

test('NFL approved positions preserve identities and already published dates', () => {
  const recency=require('./helpers/sports-calendars');assert.equal(publicSchedule.releases.length,recency.legacy.nfl.releases.filter(r=>r.date<recency.plan.effectiveFrom).length+recency.expectedFuture("nfl").length);
  assert.deepEqual(originalPublicReleases, prepared.baselineReleases);
  assert.equal(review.releases.length, 40);
  for (const [index, release] of review.releases.entries()) {
    assert.equal(release.id, order.editions[index].id);
    assert.equal(release.queuePosition, index + 1);
    assert.equal(release.file, `day-${release.day}.json`);
    const game = JSON.parse(fs.readFileSync(path.join(root, 'dist/nfl', release.file)));
    assert.equal(game.theme, order.editions[index].theme);
    const expected = new Date(Date.UTC(2026, 10, 29 + index)).toISOString().slice(0, 10);
    assert.equal(release.date, expected);
    if (release.date < require('./helpers/sports-calendars').plan.effectiveFrom) {
      assert.equal(release.id, publicSchedule.releases[index].id);
      assert.equal(release.date, publicSchedule.releases[index].date);
    }
  }
  assert.deepEqual(originalPublicReleases.map(r=>r.id), order.editions.map(r=>r.id));
  assert.equal(review.releases[2].file, 'day-9.json');
  assert.equal(review.releases[2].date, '2026-12-01');
  assert.equal(publicSchedule.releases[2].file, 'day-9.json');
});
