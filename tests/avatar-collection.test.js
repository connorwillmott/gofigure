const {test}=require('node:test'),assert=require('node:assert/strict');
const awards=require('../dist/achievements'),players=require('../lib/social/players'),avatars=require('../dist/avatars');
const families=['common','uncommon','rare','legendary'];
test('collection milestones count each owned rarity, have attainable tiers and correct singular/plural copy',()=>{
 for(const tier of families){
  const id=tier+'-collection',a=awards.lookup(id),capacity=avatars.packPresets.filter(p=>p.tier.toLowerCase()===tier).length;
  const item=awards.evaluate({[a.metric]:capacity}).find(x=>x.id===id);
  assert.equal(item.levels.at(-1),{common:18,uncommon:12,rare:8,legendary:4}[tier]);
  assert.ok(capacity>=item.levels.at(-1));
  for(const n of item.levels){
   assert.ok(awards.unlockIds({[a.metric]:n}).includes(n===1?id:id+'-level-'+n));
   assert.equal(awards.lookup(n===1?id:id+'-level-'+n).unlock,`Unlock ${n} ${a.avatarTier} avatar${n===1?'':'s'}`);
   assert.ok(!awards.unlockIds({[a.metric]:n-1}).includes(n===1?id:id+'-level-'+n));
  }
  assert.ok(awards.notices(awards.unlockIds({[a.metric]:capacity})).length===1);
 }
});
test('only the first shiny winner sees the exclusive; ordinary shinies never claim it',()=>{
 assert.equal(awards.lookup('first-glimmer').exclusive,true);
 assert.doesNotMatch(awards.render({shinyAvatars:9}),/First Glimmer/);
 assert.ok(!players.visibleIds({shinyAvatars:9}).includes('first-glimmer'));
 assert.match(awards.render({firstShinyAvatar:1}),/First Glimmer/);
 assert.equal(awards.notices(['thats-shiny','first-glimmer'])[0].id,'first-glimmer');
 assert.equal(awards.lookup('first-glimmer').noticeLabel,'First ever shiny');
});
test('cosmetic achievements never self-fund packs or change lifetime XP and levels',()=>{
 const before={completedGames:10,totalPoints:100,daysPlayed:4};
 const extra={commonAvatars:18,uncommonAvatars:12,rareAvatars:8,legendaryAvatars:4,shinyAvatars:5,firstShinyAvatar:1};
 assert.deepEqual(players.experience({...before,...extra}),players.experience(before));
 assert.deepEqual(players.experience(before,awards.unlockIds(extra)),players.experience(before));
 assert.deepEqual(awards.evaluate(extra).filter(a=>a.earned&&a.group==='avatars').map(a=>a.id),[
  'first-glimmer','thats-shiny','common-collection','uncommon-collection','rare-collection','legendary-collection','high-beams'
 ]);
 assert.ok(awards.unlockIds(extra).every(id=>id.length<=40&&awards.lookup(id)));
});
test('store activity tiers group notices and never award lifetime XP',()=>{
 const stats={adsWatched:100,miniRuns:250,miniMinutes:180,mostCopies:25};
 const ids=awards.unlockIds(stats);
 assert.equal(ids.length,16);
 assert.equal(awards.notices(ids).length,4);
 assert.deepEqual(players.experience(stats,ids),players.experience({}));
 for(const id of ids){
  const badge=awards.lookup(id);
  assert.ok(badge.cosmetic&&id.length<=40);
  assert.equal(awards.unlockIds({[badge.metric]:badge.target-1}).includes(id),false);
  assert.match(badge.unlock,new RegExp(String(badge.target)));
 }
});
