const test=require('node:test'),assert=require('node:assert/strict'),a=require('../dist/achievements'),p=require('../lib/social/players');
const snapshot=counts=>({population:1000,counts,updatedAt:'2026-12-15T20:00:00Z'});
test('rarity boundaries use actual ownership, without rounding across a band',()=>{
 for(const [n,key]of [[1000,'common'],[500,'common'],[499,'uncommon'],[200,'uncommon'],[199,'rare'],[50,'rare'],[49,'legendary'],[1,'legendary'],[0,'legendary']])assert.equal(a.rarity('first-one-down',snapshot({'first-one-down':n})).key,key);
 assert.equal(a.rarity('first-one-down',snapshot({'first-one-down':499})).percentage,49.9);
});
test('missing, empty and malformed rarity never invent a tier',()=>{
 for(const s of [undefined,{},snapshot({}),{population:0,counts:{}},{population:'1000',counts:{}},snapshot({'first-one-down':-1}),snapshot({'first-one-down':1001}),snapshot({'first-one-down':'5'}),snapshot({'first-one-down':NaN})])assert.equal(a.rarity('first-one-down',s),null);
 assert.equal(a.rarity('fake',snapshot({fake:2})),null);assert.equal(a.rarity('first-one-down',snapshot({'first-one-down':0}),{earned:true}),null);
 assert.equal(a.rarityLabel('first-one-down',null),'');
});
test('profile sort uses counts within tiers, leaves stable ties, puts unknown last and never mutates',()=>{
 const ids=['first-one-down','nailed-it','hat-trick','peaked-early','back-again','plus-one'],items=ids.map(id=>a.lookup(id));
 const s=snapshot({'first-one-down':1000,'nailed-it':70,'hat-trick':10,'peaked-early':60,'back-again':10});
 assert.deepEqual(a.sortByRarity(items,s).map(x=>x.id),['hat-trick','back-again','peaked-early','nailed-it','first-one-down','plus-one']);assert.deepEqual(items.map(x=>x.id),ids);assert.deepEqual(a.sortByRarity(items,null),items);
});
test('tier counts stay independent and all qualifying lower tiers stay in the trusted ledger list',()=>{
 const ids=p.qualifiedIds({completedGames:20,fullDays:8},['full-house-level-7','fake']);assert.ok(ids.includes('full-house'));assert.ok(ids.includes('full-house-level-7'));assert.ok(!ids.includes('fake'));
 const s=snapshot({'full-house':800,'full-house-level-7':40});assert.equal(a.rarity('full-house',s).label,'Common');assert.equal(a.rarity('full-house-level-7',s).label,'Legendary');
});
test('public snapshot whitelist includes only approved IDs and no identities or private data',()=>{
 const s=p.raritySnapshot({...snapshot({'nailed-it':20,'peaked-early':1,fake:5}),user_id:'secret'},['nailed-it','fake']);assert.deepEqual(s,snapshot({'nailed-it':20}));
 assert.equal(p.raritySnapshot({population:0,counts:{}},[]),null);assert.ok(!p.visibleIds({}).includes('peaked-early'));assert.ok(p.visibleIds({earlyPeaks:1}).includes('peaked-early'));assert.ok(p.visibleIds({}).includes('full-house-level-7'));
});
test('own profile labels earned tier and next tier separately while keeping hidden badges locked',()=>{
 const rarity=snapshot({'first-one-down':1000,'repeat-performance':600,'repeat-performance-level-10':100,'repeat-performance-level-25':20,'repeat-performance-level-50':0});
 const html=a.render({completedGames:30,perfectGames:26,rarity});
 assert.match(html,/Legendary/);assert.match(html,/Common/);assert.doesNotMatch(html,/About rarity/);assert.doesNotMatch(html,/Peaked Early|Any Movement\?/);
 const featured=html.split('achievement-featured')[1].split('</div></div>')[0];assert.ok(featured.indexOf('Repeat Performance')<featured.indexOf('First One Down'));assert.match(featured,/rarity-legendary/);
 assert.doesNotMatch(a.render(),/achievement-rarity rarity-(common|uncommon|rare|legendary)\"/);assert.doesNotMatch(a.render(),/rarity-ultra-legendary/);
});

test('collection distinguishes the earned level requirement from the next goal',()=>{
 const html=a.render({fullDays:8,rarity:snapshot({'full-house-level-7':20,'full-house-level-30':1})});
 assert.match(html,/<small>Finish your four games on 7 days<\/small><small>Next level: Finish your four games on 30 days · 8 \/ 30<\/small>/);
});
