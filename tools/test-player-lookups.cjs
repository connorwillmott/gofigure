// Exercise both ID namespaces against the service-only RPC in the social DB replay.
const assert = require('node:assert/strict');
const user = i => 'ab000000-0000-4000-8000-' + String(i).padStart(12, '0');
const player = i => 'cd000000-0000-4000-8000-' + String(i).padStart(12, '0');

module.exports = async function testPlayerLookups(db) {
  await db.exec(`begin;
    insert into auth.users(id,email,email_confirmed_at,is_anonymous)
      select ('ab000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,
       'fixture'||i||'@example.invalid',now(),false from generate_series(1,500)i;
    insert into public.gf_profiles(user_id,player_id,display_name,name_chosen,world_visible)
      select id,('cd'||substring(id::text from 3))::uuid,'Player',id<>'${user(9)}',
       id not in ('${user(1)}','${user(3)}','${user(4)}','${user(5)}','${user(6)}') from auth.users;
    insert into public.gf_friendships(user_low,user_high) values ('${user(1)}','${user(4)}');
    insert into gf_private.friend_requests(sender,recipient) values
      ('${user(1)}','${user(5)}'),('${user(6)}','${user(1)}');
    insert into public.gf_blocks(blocker,blocked) values
      ('${user(1)}','${user(7)}'),('${user(8)}','${user(1)}');
    insert into gf_private.player_experience(user_id,xp,updated_at) values
      ('${user(1)}',125,now()),('${user(2)}',50,now()-interval '5 minutes');
    insert into gf_private.achievement_awards(user_id,achievement) values
      ('${user(1)}','getting-going'),('${user(2)}','getting-going');
    analyze public.gf_profiles;
    set local track_functions='all';
    set local role service_role;`);
  try {
    const rpc = async (action, data, actor = user(1)) =>
      (await db.query('select public.gf_players($1,$2,$3) as value', [actor,action,data])).rows[0].value;
    const checks = async () => (await db.query(`select calls::int from pg_stat_xact_user_functions
      where schemaname='gf_private' and funcname='player_visible'`)).rows[0]?.calls ?? 0;
    const reject = async (action, data, error, actor) => {
      await db.exec('savepoint invalid');
      try { await assert.rejects(rpc(action,data,actor), error); }
      finally { await db.exec('rollback to invalid; release invalid'); }
    };
    for (const action of ['links', 'summaries']) {
      const links = action === 'links', id = links ? user : player;
      const empty = links ? {} : [];
      const ids = [9,1,3,2,4,1,6,5,7,8,999].map(id);
      ids.push(null,42,{},'bad',id(10).toUpperCase(),id(10).replaceAll('-',''),(links ? player : user)(10));
      const expected = [1,2,4,5,6]; // Self, public, private friend, outgoing and incoming.
      const before = await checks();
      const result = await rpc(action,{ids});
      assert.equal((await checks()) - before, 9, 'only distinct matching profiles are checked');
      if (links) {
        assert.deepEqual(result, Object.fromEntries(expected.map(i => [user(i),player(i)])));
      } else {
        // The API joins on playerId and preserves the order of the leaderboard.
        assert.deepEqual(result.map(row => row.playerId).sort(), expected.map(player));
        const byId = i => result.find(row => row.playerId === player(i));
        assert.deepEqual(byId(1), {playerId:player(1),cachedXp:125,stats:null,earned:[]});
        assert.equal(byId(2).cachedXp, null);
        assert.equal(byId(2).stats.completedGames, 0);
        assert.deepEqual(byId(2).earned, ['getting-going']);
        assert.equal(byId(4).stats.completedGames, 0);
      }
      assert.deepEqual(await rpc(action,{}), empty);
      assert.deepEqual(await rpc(action,{ids:[]}), empty);
      await reject(action,{ids:null},/invalid_players/);
      await reject(action,{ids:Array(links ? 202 : 22).fill(id(1))},/invalid_players/);
      await reject(action,{ids},/profile_required/,user(9));
      await reject(action,{ids},/profile_required/,null);
    }
  } finally {
    await db.exec('rollback');
  }
  console.log('PASS: bounded player lookups, mixed visibility, ID namespaces, XP cache and request limits');
};
