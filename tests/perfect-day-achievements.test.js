const test=require('node:test'),assert=require('node:assert/strict');
const a=require('../dist/achievements'),players=require('../lib/social/players');
test('Clean Sweep explicitly rewards 60/60 and retains its existing IDs and tiers',()=>{
 assert.equal(a.lookup('clean-sweep').unlock,'Score 60/60 in your four games in one day');
 assert.equal(a.lookup('clean-sweep-level-5').unlock,'Score 60/60 in your four games on 5 days');
 assert.ok(a.unlockIds({cleanSweeps:1}).includes('clean-sweep'));
 assert.ok(!a.unlockIds({perfectGames:4,bestFourGameScore:60}).includes('clean-sweep'));
});
test('First to Sixty requires its own verified counter, not any personal perfect day',()=>{
 for(const stats of [{},{cleanSweeps:100,perfectGames:400,bestFourGameScore:60},{firstPerfectDay:'1'},{firstPerfectDay:-1}])assert.ok(!a.unlockIds(stats).includes('first-to-sixty'));
 assert.ok(a.unlockIds({firstPerfectDay:1}).includes('first-to-sixty'));
 assert.ok(players.qualifiedIds({firstPerfectDay:1}).includes('first-to-sixty'));
 assert.equal(a.lookup('first-to-sixty-level-2'),null);
});
test('exclusive rarity is a one-person distinction and never invents ownership percentages',()=>{
 assert.equal(a.rarity('first-to-sixty',null,{earned:true}).label,'Ultra Legendary');
 assert.match(a.rarityLabel('first-to-sixty',null),/Only one player can earn this badge/);
 assert.doesNotMatch(a.rarityLabel('first-to-sixty',null),/NaN|undefined|%/);
 assert.equal(a.rarity('clean-sweep',null),null);
 const s={population:10,counts:{'clean-sweep':1,'first-to-sixty':1}};
 assert.deepEqual(a.sortByRarity([a.lookup('clean-sweep'),a.lookup('first-to-sixty')],s).map(x=>x.id),['first-to-sixty','clean-sweep']);
});
test('both awards retain existing celebration, public sharing and experience paths',()=>{
 const ids=a.unlockIds({cleanSweeps:1,firstPerfectDay:1});assert.deepEqual(ids,['clean-sweep','first-to-sixty']);
 assert.equal(a.notices(ids).length,2);assert.equal(players.experience({cleanSweeps:1,firstPerfectDay:1}).xp,50);
 const card=players.card({playerId:'fixture',name:'Fixture',relationship:'none',sharing:true,stats:{cleanSweeps:1,firstPerfectDay:1}},50);
 assert.deepEqual(card.achievements,['first-to-sixty','clean-sweep']);assert.deepEqual(players.card({...card,sharing:false,stats:{firstPerfectDay:1}},50).achievements,[]);
 assert.match(a.render({cleanSweeps:1,firstPerfectDay:1}),/First to Sixty/);
});
test('the exclusive award is absent from all locked goals and appears only for its winner',()=>{
 for(const stats of [{},{cleanSweeps:20,perfectGames:80,bestFourGameScore:60}]){
  assert.equal(a.evaluate(stats).find(item=>item.id==='first-to-sixty').hidden,true);
  assert.doesNotMatch(a.render(stats),/First to Sixty|Ultra Legendary/);
  assert.ok(!players.visibleIds(stats).includes('first-to-sixty'));
 }
 assert.ok(players.visibleIds({firstPerfectDay:1}).includes('first-to-sixty'));
 assert.equal(a.evaluate({firstPerfectDay:1}).find(item=>item.id==='first-to-sixty').hidden,false);
 assert.match(a.render({firstPerfectDay:1}),/First to Sixty/);
});
