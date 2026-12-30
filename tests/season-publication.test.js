const test = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {entries} = require('../content/weekly/2026-12-29/release.json');
const {beforeSeason} = require('../lib/curated-publication');
const {games,backend,scorer} = require('../content/curated-2026-12-20-publication/browser-common.cjs');
const digest = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');

for (const {id:game,calendar} of games.definitions) {
  test(game+' adds thirty consecutive days with matching gameplay and scoring payloads',()=>{
    const path = 'dist'+calendar;
    const dates = require('../'+path);
    const added = entries.filter(e=>e.game===game);
    const key = game==='country'?'releaseSchedule':'releases';
    const old = beforeSeason(path, dates);
    assert.equal(added.length,30);
    assert.equal(dates[key].length,old[key].length+30);
    const start = Date.parse(old[key].at(-1).date);
    for (const [i,a] of added.entries()) {
      const day = new Date(start+(i+1)*86400000).toISOString().slice(0,10);
      const r = games.releaseFor(game,dates,day);
      assert.equal(r.edition,a.id);
      assert.equal('dist'+r.file,a.file);
      const p = require('../'+a.file);
      assert.equal(digest(p),a.runtimeHash);
      assert.equal(backend.release(game,day).hash,a.submissionHash);
      const qs = scorer.puzzlesFor(game,p);
      assert.equal(qs.length,5);
      for (const q of qs) {
        assert.ok(q.detail.trim() && q.tidbit.trim());
        assert.notEqual(q.detail,q.answer);
        assert.ok(!q.prompt || !q.detail.startsWith(q.prompt));
      }
      const board = qs[4];
      assert.equal(new Set(board.rows.map(r=>r[1])).size,board.boardLimit);
      if(board.boardClues?.length)assert.equal(board.boardClues.length,board.boardLimit);
    }
    const altered=structuredClone(dates);
    altered[key].at(-1).date='2027-12-31';
    assert.throws(()=>beforeSeason(path,altered), /Season release changed/);
  });
}

test('the pen name, the French border and the caffeine board have consistent clues and reveals',()=>{
  const novels = require('../dist/history/season30/his-93014.json').questions[2];
  assert.equal(novels.oddOut.value,'Adventures of Huckleberry Finn');
  assert.match(novels.comparisonResult,/Samuel Clemens/);
  const france = require('../dist/content/season30/theme-eurovision-93010.json').questions[3];
  assert.equal(france.boardTitle,france.answer);
  assert.doesNotMatch(france.periodLabel,/contest/i);
  const caffeine = require('../dist/nature/season30/nat-93025.json').questions[4];
  assert.match(caffeine.boardTitle,/clues/);
  assert.equal(new Set(caffeine.boardClues).size,6);
  assert.match(caffeine.detail,/yaupon/);
});
