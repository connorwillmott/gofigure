// Run in each checkout using its local handler and isolated PGlite migrations.
// Synthetic auth, prepublished release, no avatar service. Delay only the 11 player RPCs.
const {resolve}=require('node:path');
const assert=require('node:assert/strict');
const {setTimeout:delay}=require('node:timers/promises');
const {fixture}=require(resolve('tools/avatar-store-fixture.cjs'));
const {createHandler}=require(resolve('api/social.js'));
const actor='10000000-0000-4000-8000-000000000001';
(async()=>{
 const {db,rpc}=await fixture();
 await db.exec(`insert into auth.users(id,email,email_confirmed_at,is_anonymous)
   select ('10000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,
    'fixture'||i||'@example.invalid',now(),false from generate_series(1,10000)i;
 insert into public.gf_profiles(user_id,player_id,display_name,name_chosen,world_visible)
  select id,('20'||substring(id::text from 3))::uuid,'Player',true,true from auth.users;
 insert into public.gf_friendships(user_low,user_high) select '${actor}',id from auth.users where id>'${actor}' order by id limit 200;
 insert into public.gf_daily_releases(id,game_id,release_date,edition,content_hash,scoring_version,maximum,published)
 values('country-day','country',(now() at time zone 'America/Los_Angeles')::date,'test',repeat('a',64),2,15,true);
 insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash)
 select id,'country-day',10,array[2,2,1,3,2],repeat('b',64) from auth.users order by id limit 201;
 insert into gf_private.player_experience(user_id,xp) select id,1000+right(id::text,6)::integer from auth.users;
 analyze gf_private.player_experience; analyze public.gf_profiles;`);
 let canonical;
 async function load(latency,drop){
   let batch=0,output;
   const backend=()=>({user:async()=>({id:actor}),call:(id,action,data)=>rpc('gf_social',{p_actor:id,p_action:action,p_data:data}),
     players:async(id,action,data)=>{
       if(latency)await delay(latency);
       if(action==='summaries'&&++batch===drop)throw Error('disconnected');
       return rpc('gf_players',{p_actor:id,p_action:action,p_data:data});
     }});
   const handler=createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend,catalog:()=>{throw Error('pre-seeded')}});
   const res={setHeader(){},end:body=>{output=JSON.parse(body)}};
   const start=performance.now();
   await handler({method:'GET',url:'/api/social?action=leaderboard',headers:{authorization:'Bearer fixture'}},res);
   const elapsed=performance.now()-start;
   assert.equal(res.statusCode,200); assert.equal(output.rows.length,201);
   assert.equal(batch,drop||10);
   for(const [i,row] of output.rows.entries()){
     assert.equal(row.rank,1);assert.equal(row.points,10);assert.equal(row.playerId,'20'+row.id.slice(2));
     assert.equal(row.experience?.xp,drop?undefined:1001+i);
   }
   if(!drop){canonical??=output;assert.deepEqual(output,canonical);}
   return +elapsed.toFixed(2);
 }
 await load(0);
 for(const latency of [0,100]){
   const samples=[];
   for(let i=0;i<3;i++)samples.push(await load(latency));
   console.log(latency,'ms added per player RPC',samples.sort((a,b)=>a-b),'median',samples[1]);
 }
 console.log('dropped batch 3, intact scores',await load(0,3),'retry with all XP',await load(0));
 await db.close();
})().catch(e=>{console.error(e);process.exitCode=1});
