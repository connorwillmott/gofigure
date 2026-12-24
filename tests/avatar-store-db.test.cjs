const {test,before,after,beforeEach}=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('../tools/avatar-store-fixture.cjs'),av=require('../dist/avatars');
let f,n=100;
const player=xp=>f.player('10000000-0000-4000-8000-'+String(n++).padStart(12,'0'),xp);
const stats=actor=>f.rpc('gf_achievement_stats',{p_actor:actor});
const state=actor=>f.rpc('gf_avatar_store_state',{p_actor:actor});
const quote=(actor,pack='common',avatar=null,version=5)=>f.rpc('gf_avatar_store_quote',{p_actor:actor,p_pack:pack,p_avatar:avatar,p_version:version});
const buy=(actor,q)=>f.rpc('gf_avatar_store_purchase',{p_actor:actor,p_quote:q.id});
const equip=(actor,id,shiny=false,version=0)=>f.rpc('gf_avatar_store_equip',{p_actor:actor,p_avatar:id,p_shiny:shiny,p_expected:version});
before(async()=>{f=await fixture();
 // Keep normal pack outcomes deterministic. Bonus cases override the roll inside rolled-back transactions.
 await f.db.exec('create or replace function gf_private.roll_one_of_one() returns boolean language sql as $$select false$$');
 assert.equal((await f.db.query('select catalog_version from gf_private.avatar_store_settings')).rows[0].catalog_version,5);});after(async()=>{await f.db.close();});
beforeEach(async()=>{await f.db.exec('update gf_private.avatar_store_settings set purchases_enabled=true,catalog_version=5');});
test('catalog matches every shipped illustration and free presets retain their identities',async()=>{
 const rows=(await f.db.query('select id,title,tier from gf_private.avatar_catalog order by id')).rows;
 assert.deepEqual(rows,av.allPresets.map(p=>({id:p.id,title:p.name,tier:p.tier||'Free'})).sort((a,b)=>a.id.localeCompare(b.id)));
 assert.equal(av.presets.length,20);assert.equal(av.packPresets.length,83);
});
test('migration starts with purchases off and does not grant browser access',async()=>{
 const sql=require('fs').readFileSync('supabase/migrations/20261222163734_avatar_store.sql','utf8');assert.match(sql,/values\(true,1,false\)/);
 for(const role of ['anon','authenticated']){
  for(const signature of ['gf_avatar_store_spot(uuid,uuid)','gf_avatar_store_state(uuid)','gf_avatar_store_quote(uuid,text,text,integer)','gf_avatar_store_purchase(uuid,uuid)','gf_avatar_store_equip(uuid,text,boolean,integer)','gf_avatar_store_notice(uuid,text)'])assert.equal((await f.db.query("select has_function_privilege($1,$2,'EXECUTE') as ok",[role,'public.'+signature])).rows[0].ok,false);
  for(const table of ['avatar_catalog','avatar_store_settings','avatar_wallets','avatar_quotes','avatar_purchases','avatar_inventory','avatar_store_notices','avatar_uniques'])assert.equal((await f.db.query("select has_table_privilege($1,$2,'SELECT,INSERT,UPDATE,DELETE') as ok",[role,'gf_private.'+table])).rows[0].ok,false);
 }
 const rows=(await f.db.query("select c.relname,c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='gf_private' and c.relname in ('avatar_catalog','avatar_store_settings','avatar_wallets','avatar_quotes','avatar_purchases','avatar_inventory','avatar_store_notices','avatar_uniques')")).rows;
 assert.equal(rows.length,8);assert.ok(rows.every(r=>r.relrowsecurity));
 const functions=(await f.db.query("select proname,prosecdef,proconfig from pg_proc where proname like 'gf_avatar_store_%'")).rows;assert.equal(functions.length,6);assert.ok(functions.every(p=>!p.prosecdef&&p.proconfig.some(v=>v.startsWith('search_path='))));
});
test('unstarted accounts have zero available XP; invalid owners are rejected',async()=>{
 const a=await player(0);assert.equal((await state(a)).wallet.available,0);
 await assert.rejects(()=>state('99999999-0000-4000-8000-000000000001'),/profile_required/);
 const q=await quote(a);await assert.rejects(()=>buy(a,q),/store_insufficient_xp/);assert.equal((await state(a)).owned.length,0);
});
test('service calls cannot edit the rollout switch, catalog version or avatar identities',async()=>{
 for(const column of ['purchases_enabled','catalog_version'])assert.equal((await f.db.query("select has_column_privilege('service_role','gf_private.avatar_store_settings',$1,'UPDATE')as ok",[column])).rows[0].ok,false);
 assert.equal((await f.db.query("select has_column_privilege('service_role','gf_private.avatar_store_settings','id','UPDATE')as ok")).rows[0].ok,true);
 for(const action of ['INSERT','UPDATE','DELETE'])assert.equal((await f.db.query("select has_table_privilege('service_role','gf_private.avatar_catalog',$1)as ok",[action])).rows[0].ok,false);
 await assert.rejects(()=>f.db.transaction(async tx=>{await tx.exec('set local role service_role');await tx.exec('update gf_private.avatar_store_settings set purchases_enabled=true');}),/permission denied/);
});
test('normal packs have the promised contents and prices',async()=>{
 for(const [pack,cost,slots]of [['common',80,['Wildcard','Wildcard','Wildcard']],['uncommon',125,['Uncommon','Wildcard','Wildcard']],['rare',200,['Rare','Wildcard','Wildcard']],['legendary',500,['Legendary','Wildcard','Wildcard']]]){
  const a=await player(),q=await quote(a,pack);assert.equal(q.cost,cost);assert.deepEqual(q.slots,slots);
  const weights=['Common','Uncommon','Rare','Legendary'].map(t=>q.weights[t]);
  assert.deepEqual(weights,pack==='legendary'?[600,270,100,30]:pack==='rare'?[780,160,50,10]:[880,90,25,5]);
  const r=await buy(a,q);assert.equal(r.receipt.items.length,3);assert.equal(new Set(r.receipt.items.map(i=>i.id)).size,3);
  for(const tier of slots.filter(t=>t!=='Wildcard'))assert.ok(r.receipt.items.some(i=>i.tier===tier));
  assert.equal(r.wallet.spent,cost);assert.equal(r.wallet.available,1080-cost);assert.equal(r.wallet.earned,1080);assert.equal(r.wallet.level,11);
 }
});
test('quote reuse, purchase retry and concurrent duplicate calls debit only once',async()=>{
 const a=await player(),q=await quote(a);assert.equal((await quote(a)).id,q.id);
 const [first,second]=await Promise.all([buy(a,q),buy(a,q)]);assert.deepEqual(first.receipt,second.receipt);assert.equal(second.replayed,true);
 assert.equal((await state(a)).wallet.spent,80);assert.equal((await state(a)).owned.length,3);
});
test('two old previews cannot both spend after the inventory changes',async()=>{
 const a=await player(),common=await quote(a),rare=await quote(a,'rare');await buy(a,common);
 await assert.rejects(()=>buy(a,rare),/store_quote_stale/);assert.equal((await state(a)).wallet.spent,80);
});
test('cross-account previews, receipt retries and owned avatars stay isolated',async()=>{
 const a=await player(),b=await player(),q=await quote(a);await assert.rejects(()=>buy(b,q),/store_quote_unavailable/);
 const r=await buy(a,q);await assert.rejects(()=>buy(b,q),/store_quote_unavailable/);await assert.rejects(()=>equip(b,r.receipt.items[0].id),/avatar_unowned/);
 assert.equal((await state(b)).wallet.spent,0);assert.equal((await state(b)).lastReceipt,null);
});
test('expiration, catalog updates and changed drop pools require a new preview',async()=>{
 const a=await player(),q=await quote(a);await f.db.query("update gf_private.avatar_quotes set expires_at=now()-interval '1 second'where id=$1",[q.id]);await assert.rejects(()=>buy(a,q),/store_quote_expired/);
 const newer=await quote(a);await f.db.exec('update gf_private.avatar_store_settings set catalog_version=6');await assert.rejects(()=>buy(a,newer),/store_quote_stale/);await assert.rejects(()=>quote(a),/store_catalog_changed/);
 await f.db.exec('update gf_private.avatar_store_settings set catalog_version=5');await f.db.exec("update gf_private.avatar_catalog set drop_enabled=false where id='leap-year'");
 try{await assert.rejects(()=>buy(a,newer),/store_quote_stale/);}finally{await f.db.exec("update gf_private.avatar_catalog set drop_enabled=true where id='leap-year'");}
 assert.equal((await state(a)).wallet.spent,0);
});
test('paused stores reject new spending while fulfilled receipts still recover',async()=>{
 const a=await player(),q=await quote(a),r=await buy(a,q),pending=await quote(a,'rare');
 await f.db.exec('update gf_private.avatar_store_settings set purchases_enabled=false');
 assert.equal((await state(a)).purchasesEnabled,false);await assert.rejects(()=>quote(a,'rare'),/store_paused/);await assert.rejects(()=>buy(a,pending),/store_paused/);
 await f.db.query("update gf_private.avatar_quotes set expires_at=now()-interval '1 day'where id=$1",[q.id]);assert.deepEqual((await buy(a,q)).receipt,r.receipt);
});
test('an error partway through opening rolls back the receipt, cards and spending',async()=>{
 const a=await player(),q=await quote(a);
 await f.db.exec(`create function gf_private.store_test_fail()returns trigger language plpgsql as $$begin if new.user_id='${a}'then raise exception 'fixture_rollback';end if;return new;end$$;create trigger store_test_fail after insert on gf_private.avatar_inventory for each row execute function gf_private.store_test_fail();`);
 try{await assert.rejects(()=>buy(a,q),/fixture_rollback/);}finally{await f.db.exec('drop trigger store_test_fail on gf_private.avatar_inventory;drop function gf_private.store_test_fail()');}
 const s=await state(a);assert.equal(s.wallet.spent,0);assert.equal(s.owned.length,0);assert.equal(s.lastReceipt,null);
 assert.equal((await buy(a,q)).wallet.spent,80);
});
test('ownership, shiny variants and avatar versions are enforced by both equip routes',async()=>{
 const a=await player(),q=await quote(a),r=await buy(a,q),item=r.receipt.items[0];
 await f.db.query('update gf_private.avatar_inventory set shiny=false where user_id=$1 and avatar_id=$2',[a,item.id]);
 await assert.rejects(()=>equip(a,item.id,true),/avatar_unowned/);
 const normal=await equip(a,item.id);assert.equal(normal.avatar.id,item.id);assert.equal(normal.version,1);
 await assert.rejects(()=>equip(a,'good-egg',false,0),/avatar_conflict/);
 await f.db.query('update gf_private.avatar_inventory set shiny=true where user_id=$1 and avatar_id=$2',[a,item.id]);
 const shiny=await equip(a,item.id,true,1);assert.equal(shiny.avatar.shiny,true);
 const untouched=await f.rpc('gf_avatar_preferences',{p_actor:a,p_kind:'preset',p_value:item.id,p_expected:2});assert.equal(untouched.avatar.shiny,true);
 assert.equal((await equip(a,item.id,false,3)).avatar.shiny,undefined);
 await assert.rejects(()=>equip(a,'good-egg',true,4),/avatar_unowned/);
 const b=await player();await assert.rejects(()=>f.rpc('gf_avatar_preferences',{p_actor:b,p_kind:'preset',p_value:item.id,p_expected:0}),/avatar_unowned/);
 assert.equal((await equip(b,'good-egg')).avatar.id,'good-egg');
});
test('account deletion locks new purchases and cascades store-only data',async()=>{
 const a=await player(),q=await quote(a);await f.rpc('gf_avatar_delete_state',{p_actor:a,p_begin:true});
 await assert.rejects(()=>buy(a,q),/avatar_locked/);await assert.rejects(()=>quote(a),/avatar_locked/);await f.rpc('gf_avatar_delete_state',{p_actor:a,p_begin:false});await buy(a,q);
 await f.db.query('delete from auth.users where id=$1',[a]);
 for(const table of ['avatar_wallets','avatar_quotes','avatar_purchases','avatar_inventory','avatar_store_notices','avatar_uniques'])assert.equal((await f.db.query(`select count(*)::int as n from gf_private.${table} where user_id=$1`,[a])).rows[0].n,0);
});
test('full collections can open all packs and duplicate cards count once per receipt',async()=>{
 const a=await player(100000),first=await buy(a,await quote(a));
 await f.db.query(`insert into gf_private.avatar_inventory(user_id,avatar_id,shiny,purchase_id)
  select $1,id,true,$2 from gf_private.avatar_catalog where drop_enabled and tier<>'Free'
  on conflict(user_id,avatar_id) do update set shiny=true`,[a,first.receipt.id]);
 let s=await state(a);
 assert.deepEqual(s.offers.map(p=>p.pack),['common','uncommon','rare','legendary']);
 for(const offer of s.offers){
  assert.equal(offer.complete,false);
  const q=await quote(a,offer.pack),r=await buy(a,q);
  for(const item of r.receipt.items){
   assert.equal(item.copies,s.owned.find(i=>i.id===item.id).copies+1);
   assert.ok(item.hadShiny);
  }
  assert.deepEqual((await buy(a,q)).receipt,r.receipt);
  s=await state(a);
  assert.equal(s.owned.length,av.packPresets.length);
  assert.ok(s.owned.every(i=>i.shiny));
 }
 assert.equal((await stats(a)).mostCopies,Math.max(...s.owned.map(i=>i.copies)));
 assert.equal(s.owned.reduce((n,i)=>n+i.copies,0),av.packPresets.length+12);
 assert.equal(s.wallet.earned,100000);assert.ok(s.wallet.available>=0);
 const spent=(await f.db.query('select sum(cost)::int as total from gf_private.avatar_purchases where user_id=$1',[a])).rows[0].total;assert.equal(s.wallet.spent,spent);
 assert.equal((await f.db.query('select count(*)::int as n from public.gf_results where user_id=$1',[a])).rows[0].n,0);
});
test('new releases append to the catalog without changing ownership, receipts, XP or levels',async()=>{
 const a=await player(),q=await quote(a),r=await buy(a,q),old=await state(a),pending=await quote(a,'rare');
 for(const sql of ["update gf_private.avatar_catalog set id='different-id' where id='good-egg'","update gf_private.avatar_catalog set tier='Rare' where id='good-egg'","delete from gf_private.avatar_catalog where id='good-egg'"])await assert.rejects(()=>f.db.exec(sql),/catalog_identity_immutable/);
 await f.db.exec("insert into gf_private.avatar_catalog(id,title,tier)values('future-fixture','Future fixture','Common')");
 const next=await state(a);assert.equal(next.catalogVersion,6);assert.deepEqual(next.wallet,old.wallet);assert.deepEqual(next.owned,old.owned);assert.deepEqual(next.lastReceipt,r.receipt);
 await assert.rejects(()=>buy(a,pending),/store_quote_stale/);await assert.rejects(()=>quote(a),/store_catalog_changed/);
 const fresh=await quote(a,'common',null,6);assert.equal(fresh.catalogVersion,6);
});
test('installing the store preserves existing photos, free avatars, XP and scores',async()=>{
 const a='60000000-0000-4000-8000-000000000001',b='60000000-0000-4000-8000-000000000002';let before;
 const upgraded=await fixture({beforeStore:async db=>{
  for(const id of [a,b]){await db.query('insert into auth.users(id,email,email_confirmed_at,is_anonymous)values($1,$2,now(),false)',[id,'existing@example.invalid']);await db.query("insert into public.gf_profiles(user_id,display_name,name_chosen,avatar_preset,avatar_version)values($1,'Existing',true,'good-egg',4)",[id]);await db.query('insert into gf_private.player_experience(user_id,xp)values($1,1760)',[id]);}
  await db.query("update public.gf_profiles set avatar_preset=null,avatar_path=player_id::text||'/10000000-0000-4000-8000-000000000005.jpg' where user_id=$1",[b]);before=(await db.query('select to_jsonb(p)as value from public.gf_profiles p where user_id=any($1::uuid[])order by user_id',[[a,b]])).rows;
 }});
 try{
  const after=(await upgraded.db.query("select to_jsonb(p)-'avatar_shiny' as value from public.gf_profiles p where user_id=any($1::uuid[])order by user_id",[[a,b]])).rows;assert.deepEqual(after,before);
  for(const id of [a,b]){const s=await upgraded.rpc('gf_avatar_store_state',{p_actor:id});assert.equal(s.wallet.earned,1760);assert.equal(s.wallet.available,1760);assert.equal(s.wallet.spent,0);assert.equal(s.wallet.level,18);assert.equal(s.purchasesEnabled,false);assert.deepEqual(s.owned,[]);}
  assert.equal((await upgraded.rpc('gf_avatar_preferences',{p_actor:a})).avatar.id,'good-egg');assert.equal((await upgraded.rpc('gf_avatar_preferences',{p_actor:b})).avatar.kind,'photo');
 }finally{await upgraded.db.close();}
});

test('the store introduction is claimed once per account without spending XP',async()=>{
 const a=await player(),b=await player(),notice=(actor,action='check')=>f.rpc('gf_avatar_store_notice',{p_actor:actor,p_action:action});
 assert.equal((await notice(a)).eligible,true);assert.equal((await notice(b)).eligible,true);
 const [first,second]=await Promise.all([notice(a,'claim'),notice(a,'claim')]);assert.equal(first.claimed,true);assert.equal(second.claimed,false);assert.equal((await notice(a)).eligible,false);assert.equal((await notice(a)).shown,true);assert.equal((await notice(b)).eligible,true);
 assert.equal((await state(a)).wallet.spent,0);assert.equal((await state(a)).owned.length,0);assert.equal((await f.db.query('select count(*)::int as n from gf_private.avatar_wallets where user_id=$1',[a])).rows[0].n,0);
});
test('actual store visits suppress the introduction across devices; picker reads do not',async()=>{
 const a=await player(),notice=action=>f.rpc('gf_avatar_store_notice',{p_actor:a,p_action:action});
 await state(a);await f.rpc('gf_avatar_preferences',{p_actor:a});assert.equal((await notice('check')).eligible,true);
 await notice('visit');const first=(await f.db.query('select visited_at from gf_private.avatar_store_notices where user_id=$1',[a])).rows[0].visited_at;
 assert.equal((await notice('check')).visited,true);assert.equal((await notice('claim')).claimed,false);await notice('visit');assert.deepEqual((await f.db.query('select visited_at from gf_private.avatar_store_notices where user_id=$1',[a])).rows[0].visited_at,first);
 assert.equal((await state(a)).wallet.spent,0);assert.equal((await state(a)).owned.length,0);
 await f.db.query('delete from auth.users where id=$1',[a]);assert.equal((await f.db.query('select count(*)::int as n from gf_private.avatar_store_notices where user_id=$1',[a])).rows[0].n,0);
});
test('paused stores, deleting accounts and earlier previews do not get store promotions',async()=>{
 const a=await player(),b=await player(),notice=actor=>f.rpc('gf_avatar_store_notice',{p_actor:actor,p_action:'check'});
 await f.db.exec('update gf_private.avatar_store_settings set purchases_enabled=false');assert.equal((await notice(a)).eligible,false);await f.db.exec('update gf_private.avatar_store_settings set purchases_enabled=true');assert.equal((await notice(a)).eligible,true);
 await quote(a);assert.equal((await notice(a)).visited,true);assert.equal((await notice(a)).eligible,false);
 await f.rpc('gf_avatar_delete_state',{p_actor:b,p_begin:true});assert.equal((await notice(b)).eligible,false);assert.equal((await notice('99999999-0000-4000-8000-000000000001')).eligible,false);
 await assert.rejects(()=>f.rpc('gf_avatar_store_notice',{p_actor:a,p_action:'arbitrary-write'}),/invalid_store_notice/);
});

test('one-of-one gift is private, never a purchase, and retires with the recipient',async()=>{
 const owner=await player(),other=await player(),before=await state(owner);
 const stats=()=>f.rpc('gf_achievement_stats',{p_actor:owner}),originalStats=await stats();
 const grant=id=>f.db.query("insert into gf_private.avatar_gifts(avatar_id,user_id) values('stinky',$1) on conflict(avatar_id) do nothing",[id]);
 for(const role of ['anon','authenticated','service_role']){
  const permissions=role==='service_role'?'insert,update,delete':'select,insert,update,delete';
  assert.equal((await f.db.query("select has_table_privilege($1,'gf_private.avatar_gifts',$2) as allowed",[role,permissions])).rows[0].allowed,false);
 }
 await grant(owner);await grant(owner);await grant(other);
 assert.deepEqual(await state(owner),{...before,gifts:['stinky']});
 assert.deepEqual((await state(other)).gifts,[]);
 assert.deepEqual(await stats(),originalStats);
 assert.equal(av.presets.concat(av.packPresets).some(p=>p.id==='stinky'),false);
 assert.equal(av.render({kind:'preset',id:'stinky',shiny:true}),av.render({kind:'preset',id:'stinky'}));
 for(const pack of ['common','rare','legendary','uncommon']){
  const {rows}=await f.db.query("select gf_private.avatar_store_plan($1,$2,$3) as plan",[other,pack,pack==='uncommon'?'stinky':null]);
  if(pack==='uncommon')assert.equal(rows[0].plan,null);
  else assert.deepEqual(Object.keys(rows[0].plan.weights).sort(),['Common','Legendary','Rare','Uncommon']);
 }
 await assert.rejects(f.db.exec("update gf_private.avatar_catalog set drop_enabled=true where id='stinky'"),/avatar_catalog_tier_check/);
 await assert.rejects(equip(other,'stinky'),/avatar_unowned/);
 await assert.rejects(equip(owner,'stinky',true),/avatar_unowned/);
 await assert.rejects(f.rpc('gf_avatar_preferences',{p_actor:other,p_kind:'preset',p_value:'stinky',p_expected:0}),/avatar_unowned/);
 assert.deepEqual((await equip(owner,'stinky')).avatar,{kind:'preset',id:'stinky'});
 assert.deepEqual((await state(owner)).wallet,before.wallet);
 await f.db.query('delete from auth.users where id=$1',[owner]);
 await grant(other);
 assert.deepEqual((await state(other)).gifts,[]);
});

const spot=(actor,id=null)=>f.rpc('gf_avatar_store_spot',{p_actor:actor,p_claim:id});
const ageSpot=actor=>f.db.query("update gf_private.avatar_wallets set spot_started=now()-interval '16 seconds' where user_id=$1",[actor]);
test('only one account and one active view can receive a timed bonus, with receipt recovery',async()=>{
 const a=await player(65),b=await player(0),q=await quote(a);
 const first=await spot(a),second=await spot(a);
 await assert.rejects(spot(a,first.id),/store_spot_expired/);
 await assert.rejects(spot(a,second.id),/store_spot_early/);
 await ageSpot(a);
 await assert.rejects(spot(b,second.id),/store_spot_expired/);
 const reward=await spot(a,second.id);
 assert.equal(reward.wallet.available,80);
 assert.equal(reward.wallet.bonus,15);
 assert.equal((await spot(a,second.id)).replayed,true);
 assert.equal((await stats(a)).adsWatched,1);
 const purchase=await buy(a,q);
 assert.equal(purchase.wallet.available,0);
 assert.equal(purchase.receipt.availableAfter,0);
 assert.equal(purchase.wallet.earned,65);
 assert.equal(purchase.wallet.level,1);
 assert.equal((await spot(a,second.id)).wallet.available,0);
 assert.equal((await state(b)).wallet.available,0);
});
test('expired and paused views do not pay, completed views have no daily cap',async()=>{
 const a=await player(0),old=await spot(a);
 await f.db.query("update gf_private.avatar_wallets set spot_started=now()-interval '31 minutes' where user_id=$1",[a]);
 await assert.rejects(spot(a,old.id),/store_spot_expired/);
 await f.db.exec('update gf_private.avatar_store_settings set purchases_enabled=false');
 await assert.rejects(spot(a),/store_paused/);
 await f.db.exec('update gf_private.avatar_store_settings set purchases_enabled=true');
 for(let i=0;i<40;i++){
  const v=await spot(a);await ageSpot(a);
  assert.equal((await spot(a,v.id)).wallet.available,(i+1)*15);
 }
 assert.equal((await stats(a)).adsWatched,40);
 assert.equal((await state(a)).wallet.earned,0);
});

test('a pack can add a permanent one-of-one without changing pack contents or charging twice',async()=>{
 const a=await player(),b=await player();
 const q=await quote(a);
 for(const role of ['anon','authenticated']){
  assert.equal((await f.db.query("select has_function_privilege($1,'gf_private.roll_one_of_one()','EXECUTE') as ok",[role])).rows[0].ok,false);
 }
 // Deterministic wins in this test database only. Roll back all changes including the function.
 const rollback=new Error('test complete');
 await assert.rejects(f.db.transaction(async tx=>{
  await tx.exec('create or replace function gf_private.roll_one_of_one() returns boolean language sql as $$select true$$');
  const rpc=async(name,...args)=>(await tx.query('select public.gf_avatar_store_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as v',args)).rows[0].v;
  const open=(actor,id)=>rpc('purchase',actor,id);
  const status=()=>rpc('state',b);
  assert.equal((await status()).oneOfOnesLeft,3);
  await tx.exec('savepoint test_open');
  const first=await open(a,q.id);
  assert.ok(first.receipt.oneOfOne);
  await tx.exec('rollback to savepoint test_open');
  assert.equal((await status()).oneOfOnesLeft,3);
  const win=await open(a,q.id),id=win.receipt.oneOfOne;
  assert.equal(win.receipt.items.length,3);assert.equal(win.wallet.spent,80);
  assert.equal((await status()).oneOfOnesLeft,2);
  assert.deepEqual((await open(a,q.id)).receipt,win.receipt);
  const saved=await rpc('state',a);
  assert.deepEqual(saved.lastReceipt,win.receipt);assert.deepEqual(saved.gifts,[id]);assert.equal(saved.owned.length,3);
  assert.deepEqual((await status()).gifts,[]);
  for(const [actor,shiny] of [[a,true],[b,false]]){
   await tx.exec('savepoint try_equip');
   await assert.rejects(rpc('equip',actor,id,shiny,0),/avatar_unowned/);
   await tx.exec('rollback to savepoint try_equip');
  }
  assert.equal((await rpc('equip',a,id,false,0)).avatar.id,id);
  await tx.query('delete from auth.users where id=$1',[a]);
  assert.equal((await status()).oneOfOnesLeft,2);
  const awards=[id];
  for(const pack of ['uncommon','legendary','common']){
   const preview=await rpc('quote',b,pack,null,5);
   const {receipt}=await open(b,preview.id);
   if(pack==='common')assert.equal(receipt.oneOfOne,undefined);
   else awards.push(receipt.oneOfOne);
  }
  assert.deepEqual(awards.sort(),av.gifts.slice(1).map(p=>p.id).sort());
  assert.equal((await status()).oneOfOnesLeft,0);
  throw rollback;
 }),e=>e===rollback);
});

test('old direct purchases and outdated quotes cannot bypass the new packs',async()=>{
 const a=await player();
 await assert.rejects(quote(a,'uncommon','always-watching'),/store_pack_unavailable/);
 await assert.rejects(quote(a,'common',null,4),/store_catalog_changed/);
 assert.equal((await state(a)).wallet.spent,0);
});

test('mini-game awards are private, verified, spendable once and independent of lifetime XP',async()=>{
 const {play}=require('../lib/social/mini-games');
 const {avatarStoreService}=require('../lib/social/avatar-store');
 const api=avatarStoreService({rpc:async(name,args)=>{
  try{return {data:await f.rpc(name,args)}}catch(error){return {error}}
 }});
 for(const role of ['anon','authenticated']){
  const granted=await f.db.query("select has_function_privilege($1,'public.gf_avatar_mini_game(uuid,text,uuid,jsonb)','EXECUTE') as ok",[role]);
  assert.equal(granted.rows[0].ok,false);
 }
 const a=await player(79),b=await player(0);
 const before=(await state(a)).wallet;
 const start=game=>play(api,a,'avatar-game-start',{game});
 const claim=(part,id=a)=>play(api,id,'avatar-game-claim',part);
 const age=()=>f.db.query("update gf_private.avatar_wallets set mini_session=jsonb_set(mini_session,'{started}',to_jsonb(clock_timestamp()-interval '1 hour')) where user_id=$1",[a]);
 const {id}=await start('fossil-fuel');
 const body={id,from:0,ticks:240,moves:[0,96*512],final:true};
 await assert.rejects(claim(body,b),/Another game/);
 await assert.rejects(claim(body),/ready/);
 for(const extra of [{xp:777},{moves:[512,1]},{moves:[511]},{moves:[0,0]},{moves:[]},{ticks:36001},{ticks:0},{from:100},{actor:b},{final:1}])await assert.rejects(claim({...body,...extra}),/verify/);
 await age();
 const [r1,r2]=await Promise.all([claim(body),claim(body)]);
 assert.equal(r1.receipt.xp,2);assert.equal(r2.receipt.xp,2);
 assert.equal(r2.wallet.available,81);
 assert.equal((await claim(body)).replayed,true);
 assert.equal((await stats(a)).miniRuns,1);
 assert.equal((await stats(a)).adsWatched,0);
 const second=await start('fossil-fuel');
 await age();
 const result=await claim({...body,id:second.id,moves:[0]});
 assert.equal(result.receipt.xp,1);
 assert.deepEqual(result.wallet.gameBests,{'fossil-fuel':2});
 assert.equal(result.wallet.available,82);
 assert.equal(result.wallet.earned,before.earned);
 assert.equal(result.wallet.level,before.level);
 assert.equal((await state(b)).wallet.available,0);
 assert.deepEqual((await state(b)).wallet.gameBests,{});
 const expired=await start('plus-ones');
 const fresh=await start('brickfast');
 await assert.rejects(claim({...body,id:expired.id}),/Another game/);
 await age();
 const part={id:fresh.id,from:0,ticks:100,moves:[150],final:false};
 assert.deepEqual(await claim(part),{tick:100});
 assert.deepEqual(await claim(part),{tick:100});
 assert.equal((await state(a)).wallet.available,82);
 const end=await claim({...part,from:100,ticks:100,moves:[],final:true});
 assert.equal(end.receipt.xp,1);
 assert.equal(end.wallet.available,83);
 assert.equal((await stats(a)).miniRuns,3);
 assert.equal((await stats(b)).miniRuns,0);
 assert.equal((await stats(a)).miniMinutes,0);
 assert.equal((await buy(a,await quote(a))).wallet.available,3);
 const long=await start('plus-ones');
 await age();
 const moves=Array.from({length:80},(_,i)=>120*512*i+90);
 await claim({id:long.id,from:0,ticks:4800,moves:moves.slice(0,40),final:false});
 assert.equal((await stats(a)).miniRuns,3);
 const finish={id:long.id,from:4800,ticks:4800,moves:moves.slice(0,40),final:true};
 await claim(finish);await claim(finish);
 assert.equal((await stats(a)).miniMinutes,1);
 assert.ok((await stats(a)).miniRuns>=4);
 assert.equal((await state(a)).wallet.earned,79);
});

test('v4 upgrade keeps receipts, expires old promises and only restores provable activity',async()=>{
 const a='90000000-0000-4000-8000-000000000001',b='90000000-0000-4000-8000-000000000002';
 let pending,paid;
 const upgraded=await fixture({beforeWildcards:async db=>{
  await db.exec('update gf_private.avatar_store_settings set purchases_enabled=true');
  for(const id of [a,b]){
   await db.query('insert into auth.users(id,email,email_confirmed_at,is_anonymous)values($1,$2,now(),false)',[id,'test@example.invalid']);
   await db.query("insert into public.gf_profiles(user_id,display_name,name_chosen)values($1,'Test',true)",[id]);
   await db.query('insert into gf_private.player_experience(user_id,xp)values($1,1000)',[id]);
   await db.query('insert into gf_private.avatar_wallets(user_id,bonus,last_reward,game_bests) values($1,$2,gen_random_uuid(),$3)',[id,id===a?140:160,id===a?'{}':'{"brickfast":40,"plus-ones":20}']);
  }
  const preview=async()=> (await db.query("select public.gf_avatar_store_quote($1,'rare',null,4) as q",[a])).rows[0].q;
  const old=await preview();
  paid=(await db.query('select public.gf_avatar_store_purchase($1,$2) as p',[a,old.id])).rows[0].p;
  pending=await preview();
 }});
 try{
  const purchase=q=>upgraded.rpc('gf_avatar_store_purchase',{p_actor:a,p_quote:q});
  await assert.rejects(purchase(pending.id),/store_quote_stale/);
  const replay=await purchase(paid.receipt.id);
  assert.ok(replay.replayed);assert.deepEqual(replay.receipt,paid.receipt);
  assert.deepEqual(replay.wallet,paid.wallet);
  const s=await upgraded.rpc('gf_avatar_store_state',{p_actor:a});
  assert.equal(s.owned.length,3);assert.ok(s.owned.every(i=>i.copies===1));
  for(const [id,ads,runs] of [[a,7,0],[b,1,2]]){
   const totals=await upgraded.rpc('gf_achievement_stats',{p_actor:id});
   assert.equal(totals.adsWatched,ads);assert.equal(totals.miniRuns,runs);assert.equal(totals.miniMinutes,0);
  }
 }finally{await upgraded.db.close()}
});
