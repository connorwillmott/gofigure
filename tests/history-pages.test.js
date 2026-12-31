const test=require('node:test');
const assert=require('node:assert/strict');
const {createHandler}=require('../api/social');
const {fixture}=require('../tools/avatar-store-fixture.cjs');
const actor='10000000-0000-4000-8000-000000000001';
const other='10000000-0000-4000-8000-000000000002';

const fs=require('node:fs'),path=require('node:path');
const migration=name=>fs.readFileSync(path.join(__dirname,'../supabase/migrations',name+'.sql'),'utf8');
const prior=migration('20261214044423_daily_four_selection');
const update=migration('20270101000000_account_history_sync');
const definition=sql=>sql.match(/create or replace function public\.gf_social\([\s\S]*?end;\$\$;/)[0];

test('the existing social function changes only its fixed history limit',()=>{
 const original=definition(prior);
 const expected=original.replace('order by r.accepted_at desc,r.release_id desc limit 100',
   "order by r.accepted_at desc,r.release_id desc limit case when p_data->'sync'='true'::jsonb then 2000 else 100 end");
 assert.notEqual(original,expected);
 assert.equal(definition(update),expected);
});

test('opt-in RPC matches legacy history, including tied cursors, while keeping users isolated',async()=>{
 const {db,rpc}=await fixture();
 try{
  await db.exec(`insert into auth.users(id,email,email_confirmed_at,is_anonymous)
    values ('${actor}','a@example.invalid',now(),false),('${other}','b@example.invalid',now(),false);
   insert into public.gf_profiles(user_id,display_name,name_chosen) select id,'Fixture',true from auth.users;
   insert into public.gf_daily_releases(id,game_id,release_date,edition,content_hash,scoring_version,maximum,published)
    select 'nfl:'||d,'nfl',d,'NFL-'||i,repeat('a',64),2,15,i<>209
    from (select i,date '2026-01-01'-i d from generate_series(1,2013)i) days;
   insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash,accepted_at)
    select '${actor}',id,0,array[0,0,0,0,0],repeat('b',64),'2026-01-01 20:00:00.123456Z' from public.gf_daily_releases;
   insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash,accepted_at)
    select '${other}',id,10,array[2,2,1,3,2],repeat('b',64),'2026-01-01 20:00:00.123456Z' from public.gf_daily_releases limit 150;`);
  const page=(id,data={})=>rpc('gf_social',{p_actor:id,p_action:'history_page',p_data:data});
  const batch=(id,data={})=>page(id,{...data,sync:true});
  const cursor=r=>({before:r.acceptedAt,beforeId:r.id});
  for(const [id,size] of [[actor,2013],[other,150]]){
   const legacy=[];
   for(let i=0;i<size;i+=100){
    const rows=await rpc('gf_social',{p_actor:id,p_action:'history_page',p_data:i?cursor(legacy.at(-1)):{}});
    assert.equal(rows.length,Math.min(100,size-i));
    legacy.push(...rows);
   }
   for(const sync of [false,null,1,2000,'true',{},[true]]){
    assert.deepEqual(await page(id,{sync,limit:99999}),legacy.slice(0,100));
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
   const {rows}=await db.query("select has_function_privilege($1,'public.gf_social(uuid,text,jsonb)','execute') allowed",[role]);
   assert.equal(rows[0].allowed,role==='service_role');
  }
  // Model a future rule hiding only an older row. A first-page comparison
  // alone would miss it, so both paths must use the identical predicate.
  const filtered=sql=>definition(sql).replace('where r.user_id=p_actor and (p_data',
    'where r.user_id=p_actor and d.published and (p_data');
  const original=await batch(actor);
  await db.exec(filtered(update));
  const changed=await batch(actor);
  const hidden=original[208].id;
  assert.deepEqual(changed.slice(0,100),original.slice(0,100));
  assert.ok(!changed.some(r=>r.id===hidden));
  assert.deepEqual(changed.slice(200,300),await page(actor,cursor(original[199])));

  // Refuse migration over a changed installed definition or unexpected ACL.
  await db.exec(filtered(prior));
  await assert.rejects(db.exec(update),/Unexpected gf_social definition/);
  assert.deepEqual(await page(actor,cursor(original[199])),changed.slice(200,300));
  await db.exec(definition(prior).replace('America/Los_Angeles','UTC'));
  await assert.rejects(db.exec(update),/Unexpected gf_social definition/);
  await db.exec(definition(prior));
  assert.deepEqual(await batch(actor),original.slice(0,100)); // Previous DB ignores the flag.
  await db.exec('grant execute on function public.gf_social(uuid,text,jsonb) to anon');
  await assert.rejects(db.exec(update),/Unexpected gf_social definition/);
  await db.exec('revoke execute on function public.gf_social(uuid,text,jsonb) from anon');
  await db.exec(update);
  assert.deepEqual(await batch(actor),original);
 }finally{await db.close();}
});

test('history API keeps legacy pages, verifies identity, and caps opt-in responses by bytes',async()=>{
 const legacy=Array.from({length:100},(_,i)=>({id:'legacy-'+i,competitive:true}));
 const all=Array.from({length:2000},(_,i)=>({id:'entry-'+i,game:'nfl',edition:'🌏'.repeat(100),
  points:2,date:'2026-01-01',acceptedAt:'2026-01-01T20:00:00Z',competitive:true,forFun:false}));
 let available=true,calls=0,stored=legacy;
 const handler=createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend:()=>({
  user:async()=>({id:actor}),
  call:async(id,action,cursor)=>{
   assert.equal(action,'history_page');
   assert.equal(id,actor);
   if(!cursor.sync)return legacy;
   calls++;
   assert.equal(cursor.sync,true);
   assert.ok(!('user_id' in cursor));
   if(!available)return stored;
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
 assert.deepEqual((await get('sync=true')).result,legacy);
 assert.equal(calls,0);
 available=false;
 assert.deepEqual((await get('sync=1')).result,legacy);
 stored=legacy.map(item=>({...item,edition:'☃'.repeat(900)}));
 const clipped=(await get('sync=1')).result;
 assert.equal(clipped.more,true);
 assert.ok(clipped.rows.length>0&&clipped.rows.length<100);
 stored=[{id:'oversize',edition:'☃'.repeat(100000)}];
 assert.equal((await get('sync=1')).status,503);
 stored=null;
 assert.equal((await get('sync=1')).status,503);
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

test('only the explicit GET history opt-in forwards the larger page flag',async()=>{
 const calls=[];
 const handler=createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend:()=>({
  user:async()=>({id:actor}),
  call:async(id,action,data)=>{calls.push({id,action,data});return [];}
 })});
 for(const [action,method] of [['profile','GET'],['imports','GET'],['history','POST'],['history','GET']]){
  const res={setHeader(){},end(){}};
  await handler({method,url:'/api/social?action='+action+'&sync=1&limit=10000&user_id='+other,
    body:{sync:true},headers:{authorization:'Bearer fixture'}},res);
 }
 assert.deepEqual(calls,[
  {id:actor,action:'profile',data:{}},
  {id:actor,action:'imports',data:undefined},
  {id:actor,action:'history_page',data:{sync:true}}
 ]);
});
