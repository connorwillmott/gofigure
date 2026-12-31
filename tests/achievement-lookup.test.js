const test = require('node:test');
const assert = require('node:assert/strict');
const awards = require('../dist/achievements');
const players = require('../lib/social/players');

test('all badge ids select the original base or a fresh, correctly numbered tier', () => {
  const all = awards.evaluate();
  const ids = new Set();
  for (const [i,base] of awards.definitions.entries()) {
    assert.equal(awards.lookup(base.id), base);
    ids.add(base.id);
    const {levels} = all[i];
    for (const [index,target] of levels.entries()) {
      const id = base.id+'-level-'+target;
      if (index === 0) {
        assert.equal(awards.lookup(id), null);
        continue;
      }
      assert.ok(!ids.has(id));
      ids.add(id);
      const tier = awards.lookup(id);
      assert.equal(tier.id,id);
      assert.equal(tier.name,base.name+' · Level '+(index+1));
      assert.equal(tier.familyId,base.id);
      assert.equal(tier.target,target);
      assert.equal(tier.mark,String(target));
      assert.equal(tier.cosmetic,base.cosmetic);
      tier.name = 'changed';
      tier.unlock = 'changed';
      assert.notEqual(awards.lookup(id).name,'changed');
      assert.notEqual(awards.lookup(id).unlock,'changed');
    }
  }
});

test('unknown ids cannot generate XP or appear in public rarity snapshots', () => {
  const ids = ['constructor','__proto__','toString','full-house-level-07','full-house-level-8'];
  for (const id of [...ids,[],{},null,undefined,1]) assert.equal(awards.lookup(id),null);
  assert.deepEqual(players.experience({},ids),{xp:0,level:1});
  assert.deepEqual(players.raritySnapshot({population:5,counts:{}},ids).counts,{});
});

test('successive players retain separate notices, cosmetic exclusions and XP', () => {
  const ids = ['full-house','full-house-level-7','full-house-level-30','rare-collection-level-3'];
  assert.equal(players.experience({},ids).xp,25);
  assert.equal(players.experience({},[]).xp,0);
  assert.deepEqual(players.earnedIds({},ids),['full-house-level-30','rare-collection-level-3']);
  assert.deepEqual(awards.notices(ids)[0].ackIds,ids.slice(0,3));
  assert.deepEqual(awards.notices(['full-house'])[0].ackIds,['full-house']);
});
