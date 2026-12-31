const test=require('node:test');
const assert=require('node:assert/strict');
const {createHandler}=require('../api/social');
const {fixture}=require('../tools/avatar-store-fixture.cjs');
const actor='10000000-0000-4000-8000-000000000001';
const other='10000000-0000-4000-8000-000000000002';

test('opt-in RPC matches legacy history, including tied cursors, while keeping users isolated',async()=>{
 const {db,rpc}=await fixture();
 try{
  await db.exec(`insert into auth.users(id,email,email_confirmed_at,is_anonymous)
    values ('${actor}','a@example.invalid',now(),false),('${other}','b@example.invalid',now(),false);
   insert into public.gf_profiles(user_id,display_name,name_chosen) select id,'Fixture',true from auth.users;
   insert into public.gf_daily_releases(id,game_id,release_date,edition,content_hash,scoring_version,maximum,published)
    select 'nfl:'||d,'nfl',d,'NFL-'||i,repeat('a',64),2,15,i%2=0
    from (select i,date '2026-01-01'-i d from generate_series(1,2013)i) days;
   insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash,accepted_at)
    select '${actor}',id,0,array[0,0,0,0,0],repeat('b',64),'2026-01-01 20:00:00.123456Z' from public.gf_daily_releases;
   insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash,accepted_at)
    select '${other}',id,10,array[2,2,1,3,2],repeat('b',64),'2026-01-01 20:00:00.123456Z' from public.gf_daily_releases limit 150;`);
  const batch=(id,data={})=>rpc('gf_history_sync',{p_actor:id,p_data:data});
  const cursor=r=>({before:r.acceptedAt,beforeId:r.id});
  for(const [id,size] of [[actor,2013],[other,150]]){
   const legacy=[];
   for(let i=0;i<size;i+=100){
    const rows=await rpc('gf_social',{p_actor:id,p_action:'history_page',p_data:i?cursor(legacy.at(-1)):{}});
    assert.equal(rows.length,Math.min(100,size-i));
    legacy.push(...rows);
   }
   const first=await batch(id,{limit:99999,user_id:other});
   assert.equal(first.length,Math.min(2000,size));
   assert.deepEqual([...first,...await batch(id,cursor(first.at(-1)))],legacy);
   assert.equal(new Set(legacy.map(r=>r.id)).size,size);
   assert.ok(legacy.every(r=>r.points===(id===actor?0:10)));
  }
  await assert.rejects(batch(null),/not_authenticated/);
  await assert.rejects(batch('10000000-0000-4000-8000-000000000003'),/profile_required/);
  for(const role of ['anon','authenticated','service_role']){
   const {rows}=await db.query("select has_function_privilege($1,'public.gf_history_sync(uuid,jsonb)','execute') allowed",[role]);
   assert.equal(rows[0].allowed,role==='service_role');
  }
  // Simulate a missing response and a changed first page in this disposable DB.
  for(const body of ["null::jsonb","'{}'::jsonb","(select jsonb_agg(i) from generate_series(1,100)i)"]){
   await db.exec(`create or replace function public.gf_social(p_actor uuid,p_action text,p_data jsonb default '{}')
     returns jsonb language sql security invoker set search_path='' as $$select ${body}$$;`);
   await assert.rejects(batch(actor),/invalid_history_page/);
  }
 }finally{await db.close();}
});

test('history API keeps legacy pages, verifies identity, and caps opt-in responses by bytes',async()=>{
 const legacy=[{id:'legacy',competitive:true}];
 const all=Array.from({length:2000},(_,i)=>({id:'entry-'+i,game:'nfl',edition:'🌏'.repeat(100),
  points:2,date:'2026-01-01',acceptedAt:'2026-01-01T20:00:00Z',competitive:true,forFun:false}));
 let available=true,calls=0;
 const handler=createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend:()=>({
  user:async()=>({id:actor}),
  call:async(id,action)=>{assert.equal(id,actor);assert.equal(action,'history_page');return legacy;},
  historySync:async(id,cursor)=>{
   calls++;
   assert.equal(id,actor);
   if(!available)return null;
   return all.slice(cursor.before?all.findIndex(r=>r.id===cursor.beforeId)+1:0);
  }
 })});
 async function get(query,auth='Bearer local'){
  let result;
  const res={setHeader(){},end(data){assert.ok(Buffer.byteLength(data)<=256*1024);result=JSON.parse(data);}};
  await handler({method:'GET',url:'/api/social?action=history&'+query,headers:{authorization:auth}},res);
  return {status:res.statusCode,result};
 }
 assert.equal((await get('sync=1','')).status,401);
 assert.equal((await get('sync=1&before=bad')).status,400);
 assert.deepEqual((await get('limit=999999')).result,legacy);
 assert.equal(calls,0);
 available=false;
 assert.deepEqual((await get('sync=1')).result,legacy);
 available=true;
 const seen=[];
 let more=true;
 while(more&&seen.length<all.length){
  const last=seen.at(-1);
  const cursor=last?new URLSearchParams({before:last.acceptedAt,beforeId:last.id}):'';
  const {status,result}=await get('sync=1&user_id='+other+'&'+cursor);
  assert.equal(status,200);assert.ok(result.rows.length);
  more=result.more;seen.push(...result.rows);
 }
 assert.equal(more,false);
 assert.deepEqual(seen,all.map(({competitive,forFun,...row})=>row));
});

test('only a missing sync RPC falls back to the old API during a staged database rollout',async()=>{
 const source=require('node:fs').readFileSync(require.resolve('../lib/social/service'),'utf8');
 let error;
 const client={storage:{from:()=>({})},rpc:async(name,args)=>{
  assert.equal(name,'gf_history_sync');
  assert.equal(args.p_actor,actor);
  return {error};
 }};
 const context={module:{},require:name=>name==='@supabase/supabase-js'?{createClient:()=>client}:require('../lib/social/'+name)};
 require('node:vm').runInNewContext(source,context);
 const backend=context.module.exports.service({
  SUPABASE_URL:'https://example.invalid',SUPABASE_SECRET_KEY:'fixture',SUPABASE_PUBLISHABLE_KEY:'fixture'
 });
 error={code:'PGRST202'};
 assert.equal(await backend.historySync(actor,{}),null);
 error={message:'profile_required'};
 await assert.rejects(backend.historySync(actor,{}),{status:400});
 error=null; // Unexpected missing data is not the schema-cache fallback.
 await assert.rejects(backend.historySync(actor,{}),{status:503});
 error={message:'invalid_history_page'};
 await assert.rejects(backend.historySync(actor,{}),{status:503});
});
