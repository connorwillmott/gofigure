const {test}=require('node:test'),assert=require('node:assert/strict');
const c=require('../content/curated-2026-12-20-publication/browser-common.cjs');
const {historical}=require('../lib/calendar-revision');
for(const {game,release:r} of require('../content/weekly/2026-12-27/release.json').entries){
 test(r.edition+' preserves the prior day, all aliases and picker decoys',()=>{
  const path='dist/'+game+'/schedule.json',schedule=c.read(path);
  assert.equal(c.games.pacificDate(new Date(r.date+'T08:00:00.000Z')),r.date);
  const yesterday=c.games.pacificDate(new Date(r.date+'T07:59:59.999Z'));
  assert.equal(c.games.releaseFor(game,schedule,yesterday).edition,schedule.releases[r.number-2].edition);
  assert.equal(c.games.releaseFor(game,schedule,r.date).edition,r.edition);
  const payload=c.backend.release(game,r.date).payload, pool=c.catalog(payload,game);
  assert.ok(c.answers.enabled(payload,game));
  for(const [alias,target] of Object.entries(payload.aliases)){
   assert.equal(c.norm(c.text.resolveCatalogGuess(alias,pool)?.name),c.norm(target),alias);
  }
  for(const candidate of pool)assert.equal(c.text.resolveCatalogGuess(candidate.name,pool)?.name,candidate.name);
  assert.equal(c.text.boardSuggestions('',pool,payload.questions[4].boardLimit,'browse').length,0);
  const corrupt=structuredClone(schedule);
  corrupt.releases[r.number-1].theme='Other';
  assert.throws(()=>historical(path,corrupt));
 });
}
