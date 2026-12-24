const {test,before,after}=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('../tools/avatar-store-fixture.cjs'),awards=require('../dist/achievements');
let f,n=700;
const player=()=>f.player('70000000-0000-4000-8000-'+String(n++).padStart(12,'0'),100000);
const stats=id=>f.rpc('gf_achievement_stats',{p_actor:id});
async function open(id,pack='legendary'){
 const q=await f.rpc('gf_avatar_store_quote',{p_actor:id,p_pack:pack,p_avatar:null,p_version:5});
 return f.rpc('gf_avatar_store_purchase',{p_actor:id,p_quote:q.id});
}
before(async()=>{f=await fixture();await f.db.exec('update gf_private.avatar_store_settings set purchases_enabled=true');});
after(async()=>{await f.db.close();});
test('previews, free pictures and equips earn no collection progress; confirmed drops do',async()=>{
 const a=await player(),b=await player();
 await f.rpc('gf_avatar_preferences',{p_actor:a,p_kind:'preset',p_value:'good-egg',p_expected:0});
 await f.rpc('gf_avatar_store_quote',{p_actor:a,p_pack:'rare',p_avatar:null,p_version:5});
 for(const key of ['commonAvatars','uncommonAvatars','rareAvatars','legendaryAvatars','shinyAvatars','firstShinyAvatar'])assert.equal((await stats(a))[key],0);
 const r=await open(a),s=await stats(a);
 for(const tier of ['Common','Uncommon','Rare','Legendary'])assert.equal(s[tier.toLowerCase()+'Avatars'],r.receipt.items.filter(i=>i.tier===tier).length);
 assert.ok(s.legendaryAvatars>=1);
 assert.equal((await stats(b)).legendaryAvatars,0);
 await f.rpc('gf_avatar_store_purchase',{p_actor:a,p_quote:r.receipt.id});assert.deepEqual(await stats(a),s);
});
test('the whole collection unlocks the right tiers once and preserves game counters and XP',async()=>{
 const a=await player(),old=await stats(a);let s=await f.rpc('gf_avatar_store_state',{p_actor:a});
 const first=await open(a);
 await f.db.query(`insert into gf_private.avatar_inventory(user_id,avatar_id,purchase_id)
  select $1,id,$2 from gf_private.avatar_catalog where drop_enabled and tier<>'Free' on conflict do nothing`,[a,first.receipt.id]);
 await open(a);
 s=await f.rpc('gf_avatar_store_state',{p_actor:a});
 const current=await stats(a);assert.equal(s.owned.length,83);
 for(const [key,value]of Object.entries(old))if(key==='mostCopies')assert.equal(current[key],2);else if(!/Avatars$/.test(key)&&key!=='firstShinyAvatar')assert.deepEqual(current[key],value,key);
 for(const [tier,total,milestone]of [['common',32,18],['uncommon',24,12],['rare',18,8],['legendary',9,4]]){
  assert.equal(current[tier+'Avatars'],total);assert.ok(awards.unlockIds(current).includes(tier+'-collection-level-'+milestone));
 }
 assert.equal(s.wallet.earned,100000);
});
test('a repeat can unlock the first shiny without changing distinct counts or acquisition date',async()=>{
 const a=await player();
 const first=await open(a);
 await f.db.query(`insert into gf_private.avatar_inventory(user_id,avatar_id,purchase_id)
  select $1,id,$2 from gf_private.avatar_catalog where drop_enabled and tier<>'Free' on conflict do nothing`,[a,first.receipt.id]);
 await f.db.exec("update gf_private.avatar_inventory set shiny=false,acquired_at='2026-01-01'; delete from gf_private.unique_achievement_claims where achievement='first-glimmer'");
 await f.db.exec("create function gf_private.test_upgrade()returns trigger language plpgsql as $$begin new.shiny:=true;return new;end$$;create trigger test_upgrade before insert on gf_private.avatar_inventory for each row execute function gf_private.test_upgrade()");
 try{
  const r=await open(a);
  assert.ok(r.receipt.items.every(i=>i.copies===2&&!i.hadShiny));
  const totals=await stats(a);
  assert.equal(totals.firstShinyAvatar,1);assert.equal(totals.shinyAvatars,3);
  assert.equal(totals.legendaryAvatars,9);
  assert.equal((await f.db.query("select count(*)::int n from gf_private.avatar_inventory where user_id=$1 and acquired_at='2026-01-01'",[a])).rows[0].n,83);
  assert.equal((await f.db.query("select earned_at > '2026-01-01' as valid from gf_private.unique_achievement_claims where achievement='first-glimmer'")).rows[0].valid,true);
 }finally{await f.db.exec('drop trigger test_upgrade on gf_private.avatar_inventory;drop function gf_private.test_upgrade()')}
});
test('shiny claims roll back with failed purchases and remain reserved after winner deletion',async()=>{
 const a=await player(),b=await player();
 // Test-only forcing occurs before the real after-insert trigger; production
 // has no roll override. Clear unrelated randomized test winners in this DB.
 await f.db.exec("delete from gf_private.unique_achievement_claims where achievement='first-glimmer';create function gf_private.force_test_shiny()returns trigger language plpgsql as $$begin new.shiny:=true;return new;end$$;create trigger force_test_shiny before insert on gf_private.avatar_inventory for each row execute function gf_private.force_test_shiny();");
 try{
  await assert.rejects(()=>f.db.transaction(async tx=>{
   const q=(await tx.query("select public.gf_avatar_store_quote($1,'rare',null,5)as v",[a])).rows[0].v;
   await tx.query('select public.gf_avatar_store_purchase($1,$2)',[a,q.id]);throw Error('rollback_fixture');
  }),/rollback_fixture/);
  assert.equal((await stats(a)).firstShinyAvatar,0);assert.equal((await stats(a)).shinyAvatars,0);
  await open(a,'rare');await open(b,'rare');
  assert.equal((await stats(a)).firstShinyAvatar,1);assert.equal((await stats(a)).shinyAvatars,3);
  assert.equal((await stats(b)).firstShinyAvatar,0);assert.equal((await stats(b)).shinyAvatars,3);
  const ids=awards.unlockIds(await stats(a)),notice=await f.rpc('gf_achievement_notices',{p_actor:a,p_earned:ids,p_ack:[]});
  assert.ok(notice.includes('first-glimmer'));assert.ok(notice.includes('thats-shiny'));
  await f.rpc('gf_achievement_notices',{p_actor:a,p_earned:[],p_ack:notice});
  assert.deepEqual(await f.rpc('gf_achievement_notices',{p_actor:a,p_earned:ids,p_ack:[]}),[]);
  await f.db.query('delete from auth.users where id=$1',[a]);const c=await player();await open(c,'rare');
  assert.equal((await stats(c)).firstShinyAvatar,0);
  assert.equal((await f.db.query("select user_id from gf_private.unique_achievement_claims where achievement='first-glimmer'")).rows[0].user_id,null);
 }finally{await f.db.exec('drop trigger force_test_shiny on gf_private.avatar_inventory;drop function gf_private.force_test_shiny()');}
});
test('existing shinies backfill by acquisition time; migration does not change accounts, wallet or past awards',async()=>{
 const ids=['80000000-0000-4000-8000-000000000001','80000000-0000-4000-8000-000000000002'];let before;
 const upgraded=await fixture({beforeAchievements:async db=>{
  for(const id of ids){
   await db.query('insert into auth.users(id,email,email_confirmed_at,is_anonymous)values($1,$2,now(),false)',[id,'old@example.invalid']);
   await db.query("insert into public.gf_profiles(user_id,display_name,name_chosen)values($1,'Existing',true)",[id]);
   await db.query('insert into gf_private.player_experience(user_id,xp)values($1,1000)',[id]);
  }
  await db.exec('update gf_private.avatar_store_settings set purchases_enabled=true');
  for(const [i,id]of ids.entries()){
   const q=(await db.query("select public.gf_avatar_store_quote($1,'common',null,1)as v",[id])).rows[0].v;
   await db.query('select public.gf_avatar_store_purchase($1,$2)',[id,q.id]);
   await db.query("update gf_private.avatar_inventory set shiny=true,acquired_at=now()-($2||' days')::interval where user_id=$1",[id,String(i+1)]);
  }
  before=(await db.query('select to_jsonb(p)as profile,(select to_jsonb(w)from gf_private.avatar_wallets w where w.user_id=p.user_id)as wallet from public.gf_profiles p order by user_id')).rows;
 }});
 try{
  assert.equal((await upgraded.rpc('gf_achievement_stats',{p_actor:ids[0]})).firstShinyAvatar,0);
  assert.equal((await upgraded.rpc('gf_achievement_stats',{p_actor:ids[1]})).firstShinyAvatar,1);
  const after=(await upgraded.db.query('select to_jsonb(p)as profile,(select to_jsonb(w)from gf_private.avatar_wallets w where w.user_id=p.user_id)as wallet from public.gf_profiles p order by user_id')).rows;assert.deepEqual(after,before.map(row=>({...row,wallet:{...row.wallet,bonus:0,spot_id:null,spot_started:null,last_reward:null,game_bests:{},ads_watched:0,mini_runs:0,mini_ticks:0,mini_receipt:null,mini_session:null}})));
 }finally{await upgraded.db.close();}
});
test('new helpers have fixed search paths, invoker rights and no browser grants',async()=>{
 for(const role of ['anon','authenticated'])for(const sig of ['gf_private.avatar_achievement_counts(uuid)','gf_private.claim_first_shiny_avatar()'])assert.equal((await f.db.query("select has_function_privilege($1,$2,'EXECUTE')as ok",[role,sig])).rows[0].ok,false);
 const r=(await f.db.query("select prosecdef,proconfig from pg_proc where proname in('avatar_achievement_counts','claim_first_shiny_avatar')")).rows;assert.equal(r.length,2);assert.ok(r.every(p=>!p.prosecdef&&p.proconfig.some(v=>v.startsWith('search_path='))));
 await assert.rejects(()=>stats('99999999-0000-4000-8000-000000000001'),/profile_required/);
});
