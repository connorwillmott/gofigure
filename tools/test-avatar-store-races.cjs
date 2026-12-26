/* Optional real-PostgreSQL race checks. Only a new, explicitly named local DB. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
async function run({Client,config}){
 const admin=new Client(config);await admin.connect();const clients=[];
 try{
  assert.equal((await admin.query("select count(*)::int as n from pg_tables where schemaname in ('public','gf_private')")).rows[0].n,0,'Use a fresh, empty test database.');
  await admin.query(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean,banned_until timestamptz,created_at timestamptz default now());create table auth.sessions(id uuid primary key,user_id uuid references auth.users on delete cascade,not_after timestamptz,created_at timestamptz default now());create function auth.uid()returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema public,auth to anon,authenticated,service_role;`);
  for(const file of fs.readdirSync(path.join(__dirname,'../supabase/migrations')).filter(f=>f.endsWith('.sql')).sort())await admin.query(fs.readFileSync(path.join(__dirname,'../supabase/migrations',file),'utf8'));
  await admin.query('update gf_private.avatar_store_settings set purchases_enabled=true');
  await admin.query('create or replace function gf_private.roll_one_of_one() returns boolean language sql as $$select false$$');
  for(let i=0;i<2;i++){const c=new Client(config);await c.connect();await c.query('set role service_role');clients.push(c);}
  const [one,two]=clients,rpc=async(c,name,args)=>(await c.query('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+')as value',args)).rows[0].value;
  const player=async(xp=1080)=>{const id=randomUUID();await admin.query('insert into auth.users(id,email,email_confirmed_at,is_anonymous)values($1,$2,now(),false)',[id,'race@example.invalid']);await admin.query("insert into public.gf_profiles(user_id,display_name,name_chosen)values($1,'Local race test',true)",[id]);await admin.query('insert into gf_private.player_experience(user_id,xp)values($1,$2)',[id,xp]);return id;};
  const quote=(c,id,pack='common',version=5)=>rpc(c,'gf_avatar_store_quote',[id,pack,null,version]),buy=(c,id,q)=>rpc(c,'gf_avatar_store_purchase',[id,q.id]),state=id=>rpc(one,'gf_avatar_store_state',[id]);
  const lockWait=async(c)=>{const pid=(await c.query('select pg_backend_pid() as pid')).rows[0].pid;return pid;};
  async function blocked(pid){for(let i=0;i<100;i++){const row=(await admin.query('select wait_event_type from pg_stat_activity where pid=$1',[pid])).rows[0];if(row?.wait_event_type==='Lock')return;await new Promise(r=>setTimeout(r,20));}throw Error('Expected a real independent connection to wait on a PostgreSQL lock.');}
  let cases=0;
  async function check(name,fn){await fn();cases++;console.log('PASS',name);}
  await check('same quote on two connections yields one receipt and one debit',async()=>{const a=await player(),q=await quote(one,a);const result=await Promise.all([buy(one,a,q),buy(two,a,q)]);assert.deepEqual(result[0].receipt,result[1].receipt);assert.equal(result.filter(r=>r.replayed).length,1);const s=await state(a);assert.equal(s.wallet.spent,80);assert.equal(s.owned.length,3);});
  await check('different pack quotes cannot overspend a shared balance',async()=>{const a=await player(220),common=await quote(one,a),rare=await quote(two,a,'rare');const r=await Promise.allSettled([buy(one,a,common),buy(two,a,rare)]);assert.equal(r.filter(x=>x.status==='fulfilled').length,1);assert.match(r.find(x=>x.status==='rejected').reason.message,/store_quote_stale/);const s=await state(a);assert.ok(s.wallet.spent===80||s.wallet.spent===200);assert.ok(s.wallet.available>=0);assert.equal(s.owned.length,3);});
  await check('simultaneous equips enforce the same avatar version',async()=>{const a=await player(),r=await Promise.allSettled([rpc(one,'gf_avatar_store_equip',[a,'good-egg',false,0]),rpc(two,'gf_avatar_store_equip',[a,'lucky-duck',false,0])]);assert.equal(r.filter(x=>x.status==='fulfilled').length,1);assert.match(r.find(x=>x.status==='rejected').reason.message,/avatar_conflict/);assert.equal((await state(a)).avatarVersion,1);});
  await check('a pause committed while a purchase waits prevents spending',async()=>{const a=await player(),q=await quote(one,a),pid=await lockWait(two);await admin.query('begin');await admin.query('select * from gf_private.avatar_store_settings where id for update');const pending=buy(two,a,q).then(v=>({value:v}),e=>({error:e}));await blocked(pid);await admin.query('update gf_private.avatar_store_settings set purchases_enabled=false');await admin.query('commit');assert.match((await pending).error.message,/store_paused/);assert.equal((await state(a)).wallet.spent,0);await admin.query('update gf_private.avatar_store_settings set purchases_enabled=true');});
  await check('a concurrent catalog release invalidates the old preview atomically',async()=>{const a=await player(),q=await quote(one,a),pid=await lockWait(two);await admin.query('begin');await admin.query("update gf_private.avatar_catalog set title=title where id='good-egg'");const pending=buy(two,a,q).then(v=>({value:v}),e=>({error:e}));await blocked(pid);await admin.query('commit');assert.match((await pending).error.message,/store_quote_stale/);assert.equal((await state(a)).wallet.spent,0);});
  await check('deletion locks beat an opening already waiting on the profile',async()=>{const version=(await admin.query('select catalog_version from gf_private.avatar_store_settings')).rows[0].catalog_version,a=await player(),q=await quote(one,a,'common',version),pid=await lockWait(two);await admin.query('begin');await rpc(admin,'gf_avatar_delete_state',[a,true]);const pending=buy(two,a,q).then(v=>({value:v}),e=>({error:e}));await blocked(pid);await admin.query('commit');assert.match((await pending).error.message,/avatar_locked/);assert.equal((await state(a)).wallet.spent,0);});
  await check('two devices claim at most one store announcement',async()=>{const a=await player(),r=await Promise.all([rpc(one,'gf_avatar_store_notice',[a,'claim']),rpc(two,'gf_avatar_store_notice',[a,'claim'])]);assert.equal(r.filter(x=>x.claimed).length,1);assert.equal((await state(a)).wallet.spent,0);});
  await check('competing shiny openings award exactly one first-ever badge and roll back failed claims',async()=>{
   await admin.query("delete from gf_private.unique_achievement_claims where achievement='first-glimmer';create function gf_private.force_race_shiny()returns trigger language plpgsql as $$begin new.shiny:=true;return new;end$$;create trigger force_race_shiny before insert on gf_private.avatar_inventory for each row execute function gf_private.force_race_shiny();");
   try{
    const version=(await admin.query('select catalog_version from gf_private.avatar_store_settings')).rows[0].catalog_version,a=await player(),b=await player();
    const qa=await quote(one,a,'rare',version),qb=await quote(two,b,'rare',version),pid=await lockWait(two);
    await one.query('begin');await buy(one,a,qa);
    const pending=buy(two,b,qb).then(v=>({value:v}),e=>({error:e}));await blocked(pid);
    await one.query('rollback');const confirmed=await pending;assert.ok(confirmed.value);assert.equal(confirmed.error,undefined);
    const claims=(await admin.query("select user_id from gf_private.unique_achievement_claims where achievement='first-glimmer'")).rows;assert.deepEqual(claims,[{user_id:b}]);
    await buy(one,a,qa);
    assert.equal((await rpc(one,'gf_achievement_stats',[a])).firstShinyAvatar,0);assert.equal((await rpc(two,'gf_achievement_stats',[b])).firstShinyAvatar,1);
    assert.equal((await rpc(one,'gf_achievement_stats',[a])).shinyAvatars,3);assert.equal((await rpc(two,'gf_achievement_stats',[b])).shinyAvatars,3);
    assert.equal((await state(a)).wallet.spent,200);assert.equal((await state(b)).wallet.spent,200);
   }finally{await one.query('rollback');await admin.query('drop trigger force_race_shiny on gf_private.avatar_inventory;drop function gf_private.force_race_shiny()');}
  });
  await check('two buyers cannot take the same copy; cancel races settle once',async()=>{
   await admin.query('update gf_private.avatar_store_settings set market_enabled=true');
   const a=await player(),b=await player(),c=await player();
   const version=(await state(a)).catalogVersion;
   const pull=await buy(one,a,await quote(one,a,'common',version)),trade=(client,user,intent)=>rpc(client,'gf_market_trade',[user,randomUUID(),intent]);
   const [first,second]=pull.receipt.items;
   await admin.query('update gf_private.avatar_inventory set shiny=false where user_id=$1',[a]);
   await admin.query('update gf_private.avatar_purchases set items=$1 where user_id=$2',[JSON.stringify(pull.receipt.items.map(i=>({...i,shiny:false}))),a]);
   async function list(item){
    const {wallet,avatarVersion}=await state(a);
    await trade(one,a,{action:'list',quantity:1,price:77,id:item.id,version:avatarVersion,revision:wallet.revision});
    return (await rpc(one,'gf_market_state',[a])).listings.find(x=>!x.sold).key;
   }
   const listing=await list(first);
   const race=await Promise.allSettled([trade(one,b,{action:'buy',listing}),trade(two,c,{action:'buy',listing})]);
   assert.equal(race.filter(r=>r.status==='fulfilled').length,1);
   assert.match(race.find(r=>r.status==='rejected').reason.message,/market_unavailable/);
   assert.equal((await state(a)).wallet.available,1077);
   assert.equal((await state(b)).wallet.available+(await state(c)).wallet.available,2083);
   const next=await list(second);
   const cancel=await Promise.allSettled([trade(one,a,{action:'cancel',listing:next}),trade(two,b,{action:'buy',listing:next})]);
   assert.equal(cancel.filter(r=>r.status==='fulfilled').length,1);
   const all=[await state(a),await state(b),await state(c)];
   assert.equal(all.reduce((n,s)=>n+s.wallet.available,0),3160);
   assert.equal(all.flatMap(s=>s.owned).length,3);
  });
  await check('two winners race for the final one-of-one without losing their normal pack',async()=>{
   const version=(await admin.query('select catalog_version from gf_private.avatar_store_settings')).rows[0].catalog_version;
   await admin.query('create or replace function gf_private.roll_one_of_one() returns boolean language sql as $$select true$$');
   for(const pack of ['rare','legendary']){
    const id=await player();
    assert.ok((await buy(one,id,await quote(one,id,pack,version))).receipt.oneOfOne);
   }
   const a=await player(),b=await player(),qa=await quote(one,a,'common',version),qb=await quote(two,b,'common',version);
   assert.equal((await state(a)).oneOfOnesLeft,1);
   const pid=await lockWait(two);
   await one.query('begin');
   try{
    const winner=await buy(one,a,qa);
    const pending=buy(two,b,qb).then(v=>({value:v}),e=>({error:e}));
    await blocked(pid);await one.query('commit');
    const other=await pending;assert.ifError(other.error);
    assert.ok(winner.receipt.oneOfOne);assert.equal(other.value.receipt.oneOfOne,undefined);
    assert.equal(winner.receipt.items.length,3);assert.equal(other.value.receipt.items.length,3);
    assert.deepEqual((await buy(one,a,qa)).receipt,winner.receipt);
    assert.equal((await state(a)).oneOfOnesLeft,0);
    assert.equal((await state(b)).wallet.spent,80);
   }finally{await one.query('rollback');}
  });
  console.log(`PASS ${cases} real PostgreSQL multi-connection scenarios; all data local.`);return cases;
 }finally{for(const c of clients)await c.end();await admin.end();}
}
module.exports={run};
if(require.main===module){const url=new URL(process.env.GOFIGURE_TEST_PG_URL||'http://invalid');assert.ok(['127.0.0.1','localhost'].includes(url.hostname)&&url.pathname==='/gofigure_avatar_store_test','Only the explicitly named local test database is allowed.');const {Client}=require(process.env.GOFIGURE_TEST_PG_DRIVER||'pg');run({Client,config:{connectionString:url.href}}).catch(e=>{console.error(e);process.exitCode=1;});}
