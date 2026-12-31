const {test,before,after}=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('../tools/avatar-store-fixture.cjs');
const ids=Array.from({length:5},(_,i)=>'24000000-0000-4000-8000-'+String(i+1).padStart(12,'0'));
let f;
const day=async n=>(await f.db.query("select ((now() at time zone 'America/Los_Angeles')::date+$1::integer)::text d",[n])).rows[0].d;
const query=async(q,args=[]) => (await f.db.query(q,args)).rows;
const service=async q=>f.db.transaction(async tx=>{await tx.exec('set local role service_role');return tx.query(q);});
async function enter(d,scores){
 await query('insert into gf_private.achievement_days(day,available) values($1,4)',[d]);
 for(let i=0;i<scores.length;i++)await query('insert into gf_private.achievement_entries(day,user_id,points,played) values($1,$2,$3,4)',[d,ids[i],scores[i]]);
}
const rank=async d=>(await query('select rank,xp from gf_private.podium_rewards where day=$1 order by rank,user_id',[d])).map(x=>[x.rank,Number(x.xp)]);
const xp=async id=>(await query('select xp,podium_xp from gf_private.player_experience where user_id=$1',[id])).map(x=>[Number(x.xp),Number(x.podium_xp)])[0];
const finalize=()=>service('select gf_private.finalize_achievements()');
const prize=(id,ack=[])=>f.rpc('gf_podium_rewards',{p_actor:id,p_ack:ack});
before(async()=>{f=await fixture();for(const id of ids)await f.player(id,800);});
after(async()=>f.db.close());

test('rollout starts with the next full Pacific day and never backfills older boards',async()=>{
 assert.equal((await query('select starts_on::text from gf_private.podium_reward_settings'))[0].starts_on,await day(1));
 const old=await day(-3);await enter(old,[44,39,36,33]);await finalize();
 assert.equal((await query('select finalized from gf_private.achievement_days where day=$1',[old]))[0].finalized,true);
 assert.deepEqual(await rank(old),[]);assert.deepEqual(await xp(ids[0]),[800,0]);
});

test('only finalized official rank 1–3 is credited, once; shared ranks use official gaps',async()=>{
 const d=await day(-2),yesterday=await day(-1),today=await day(0);
 await query('update gf_private.podium_reward_settings set starts_on=$1',[d]);
 // Include a player without an existing XP cache entry.
 await query('delete from gf_private.player_experience where user_id=$1',[ids[2]]);
 await enter(d,[55,42,38,33]);
 await enter(yesterday,[55,55,43,39]);
 await enter(today,[60,59,58,57]);
 await Promise.all([finalize(),finalize()]);
 assert.deepEqual(await rank(d),[[1,500],[2,300],[3,150]]);
 assert.deepEqual(await rank(yesterday),[[1,500],[1,500],[3,150]]);
 assert.deepEqual(await rank(today),[]);
 assert.deepEqual(await xp(ids[0]),[1800,1000]);
 assert.deepEqual(await xp(ids[1]),[1600,800]);
 assert.deepEqual(await xp(ids[2]),[300,300]);
 assert.deepEqual(await xp(ids[3]),[800,0]);
 assert.deepEqual(await xp(ids[4]),[800,0]);
 // A later mutation to source data can't revise a frozen placement/award.
 await query('update gf_private.achievement_entries set points=60 where day=$1 and user_id=$2',[d,ids[3]]);
 await finalize();
 assert.deepEqual(await rank(d),[[1,500],[2,300],[3,150]]);
 assert.deepEqual(await rank(await day(-3)),[]);
});

test('normal XP refreshes and store spending preserve both the award and monotonic XP',async()=>{
 const p=(await query('select player_id from public.gf_profiles where user_id=$1',[ids[0]]))[0].player_id;
 const refresh=async amount=>f.rpc('gf_players',{p_actor:ids[0],p_action:'experience',p_data:{id:p,xp:amount}});
 assert.equal(Number((await refresh(900)).xp),1900);
 assert.equal(Number((await refresh(845)).xp),1900);
 assert.equal(Number((await refresh(900)).xp),1900);
 const batch=await f.rpc('gf_players',{p_actor:ids[0],p_action:'experience-batch',p_data:{records:[{id:p,xp:925}]}});
 assert.equal(Number(batch[0].experience.xp),1925);
 await query('update gf_private.avatar_store_settings set purchases_enabled=true');
 const state=()=>f.rpc('gf_avatar_store_state',{p_actor:ids[0]});
 const before=(await state()).wallet;assert.equal(before.earned,1925);assert.equal(before.available,1925);
 const q=await f.rpc('gf_avatar_store_quote',{p_actor:ids[0],p_pack:'common',p_avatar:null,p_version:5});
 const result=await f.rpc('gf_avatar_store_purchase',{p_actor:ids[0],p_quote:q.id});
 assert.equal(result.wallet.earned,1925);assert.equal(result.wallet.available,1845);
 assert.deepEqual(await xp(ids[0]),[1925,1000]);
});

test('each account can dismiss only its own notices; dismissal never awards XP',async()=>{
 const y=await day(-1),previous=await day(-2);
 assert.deepEqual(await prize(ids[0]),[{day:y,rank:1,xp:500},{day:previous,rank:1,xp:500}]);
 assert.deepEqual(await prize(ids[4],[y]),[]);
 assert.equal((await prize(ids[0])).length,2);
 assert.deepEqual(await prize(ids[0],[y]),[{day:previous,rank:1,xp:500}]);
 assert.deepEqual(await prize(ids[0],[y]),[{day:previous,rank:1,xp:500}]);
 assert.equal((await prize(ids[1])).length,2);
 assert.deepEqual(await xp(ids[0]),[1925,1000]);
 for(const role of ['anon','authenticated']){
  const [acl]=await query("select has_function_privilege($1,'public.gf_podium_rewards(uuid,date[])','execute') f,has_table_privilege($1,'gf_private.podium_rewards','select') as r",[role]);
  assert.deepEqual(acl,{f:false,r:false});
 }
 const [acl]=await query("select has_column_privilege('service_role','gf_private.podium_rewards','rank','update') rank,has_column_privilege('service_role','gf_private.podium_reward_settings','starts_on','update') settings");
 assert.deepEqual(acl,{rank:false,settings:false});
});

test('winner margins, rank gaps and shared last place are calculated per closed day', async () => {
  const boards = [[], [60], [0,0,0], [55,60,55,2,2], [60,40,60,60,34], [0,1]];
  const days = [];
  for (const [i, scores] of boards.entries()) {
    days.push(await day(-10-i));
    await enter(days[i], scores);
  }
  await finalize();
  await finalize();
  for (const [i, scores] of boards.entries()) {
    const [status] = await query('select finalized from gf_private.achievement_days where day=$1', [days[i]]);
    assert.equal(status.finalized, true);
    const rows = await query(`select user_id,rank,players,points,played,available,last_place,margin
      from gf_private.achievement_placements where day=$1 order by user_id`, [days[i]]);
    assert.deepEqual(rows, scores.map((points, index) => {
      const rank = 1 + scores.filter(score => score > points).length;
      const others = scores.filter((_, j) => j !== index);
      return {
        user_id: ids[index], rank, players: scores.length, points, played: 4, available: 4,
        last_place: rank > 1 && points === Math.min(...scores),
        margin: rank === 1 && others.length ? points - Math.max(...others) : null
      };
    }));
  }
  for (const role of ['anon', 'authenticated', 'service_role']) {
    const [acl] = await query("select has_function_privilege($1,'gf_private.finalize_achievements()','execute') as allowed", [role]);
    assert.equal(acl.allowed, role === 'service_role');
  }
});
