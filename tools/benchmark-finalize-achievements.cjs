// Run this file from the checkout to measure. Uses only disposable PGlite data.
const {fixture} = require(require('node:path').resolve('tools/avatar-store-fixture.cjs'));
const assert = require('node:assert/strict');

async function measure(db, players, winners) {
  await db.exec(`begin;
    insert into auth.users(id,email,email_confirmed_at,is_anonymous)
      select ('10000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,
        'fixture'||i||'@example.invalid',now(),false from generate_series(1,${players}) i;
    insert into public.gf_profiles(user_id,display_name,name_chosen,world_visible)
      select id,'Fixture',true,true from auth.users;
    insert into gf_private.achievement_days(day,available) values((now() at time zone 'America/Los_Angeles')::date-1,4);
    insert into gf_private.achievement_entries(day,user_id,points,played)
      select day,user_id,case when row_number() over()<=${winners} then 60 else (row_number() over()%55)::int end,4
      from gf_private.achievement_days cross join public.gf_profiles;
    update gf_private.podium_reward_settings set starts_on=(now() at time zone 'America/Los_Angeles')::date-2;
    analyze gf_private.achievement_entries;
    analyze public.gf_profiles;`);

  const samples = [];
  for (let i = 0; i <= 5; i++) {
    await db.exec('savepoint trial; set local role service_role');
    const start = performance.now();
    await db.query('select gf_private.finalize_achievements()');
    if (i) samples.push(+(performance.now()-start).toFixed(2));
    const {rows} = await db.query(`select count(*)::int as players,
      count(*) filter(where rank=1)::int as winners,
      count(*) filter(where margin=0)::int as draws,
      (select count(*)::int from gf_private.podium_rewards where rank=1 and xp=500) as prizes
      from gf_private.achievement_placements`);
    assert.deepEqual(rows[0], {players, winners, draws:winners>1?winners:0, prizes:winners});
    await db.exec('rollback to trial; release trial');
  }
  samples.sort((a,b)=>a-b);
  console.log(JSON.stringify({players, winners, medianMs:samples[2], samples}));
  await db.exec('rollback');
}

(async () => {
  const {db} = await fixture();
  try {
    for (const [players,winners] of [[20,1],[500,1],[10000,1],[10000,100],[10000,1000],[10000,2000]]) {
      await measure(db,players,winners);
    }
  } finally { await db.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});
