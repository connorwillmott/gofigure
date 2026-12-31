// Run from the checkout being measured. Only uses its disposable PGlite fixture.
const path = require('node:path');
const assert = require('node:assert/strict');
const {fixture} = require(path.resolve('tools/avatar-store-fixture.cjs'));

async function measure(db, label, actor, action, ids) {
  const args = [actor, action, {ids}];
  const sql = 'select public.gf_players($1,$2,$3) as result';
  await db.exec('savepoint sample; set local role service_role');
  const samples = [];
  for (let i = 0; i < 9; i++) {
    const start = performance.now();
    const {rows} = await db.query(sql, args);
    if (i >= 2) samples.push(performance.now() - start);
    assert.equal(Object.keys(rows[0].result).length, ids.length);
    if (action === 'summaries') {
      assert(rows[0].result.every(s => (s.cachedXp === 1000) === (label === 'fresh')));
    }
  }
  // Count separately so instrumentation does not change the timed runs.
  await db.exec("reset role; set local track_functions='all'; set local role service_role");
  const calls = async () => (await db.query(`select calls::int from pg_stat_xact_user_functions
    where schemaname='gf_private' and funcname='player_visible'`)).rows[0]?.calls ?? 0;
  const before = await calls();
  await db.query(sql, args);
  console.log(label, ids.length, 'IDs, median ms', samples.sort((a,b) => a-b)[3].toFixed(2),
    'visibility checks', (await calls()) - before);
  await db.exec('rollback to sample; release sample');
}

async function run() {
  const {db} = await fixture();
  try {
    for (const size of [25, 1000, 10000, 50000]) {
      console.log(size, 'profiles');
      await db.exec(`begin;
        insert into auth.users(id,email,email_confirmed_at,is_anonymous)
          select ('10000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,
            'fixture'||i||'@example.invalid',now(),false from generate_series(1,${size})i;
        insert into public.gf_profiles(user_id,display_name,name_chosen,world_visible)
          select id,'Player',true,true from auth.users;
        insert into gf_private.player_experience(user_id,xp) select id,1000 from auth.users;
        analyze gf_private.player_experience; analyze public.gf_profiles;`);
      const {rows} = await db.query('select user_id,player_id from public.gf_profiles order by user_id limit 201');
      const actor = rows[0].user_id;
      const players = rows.slice(0,21).map(row => row.player_id);
      await measure(db, 'fresh', actor, 'summaries', players);
      await measure(db, 'links', actor, 'links', rows.map(row => row.user_id));
      await db.exec("update gf_private.player_experience set updated_at=now()-interval '10 minutes'");
      await measure(db, 'expired', actor, 'summaries', players);
      await db.exec('rollback');
    }
  } finally {
    await db.close();
  }
}

run().catch(error => {console.error(error); process.exitCode=1;});
