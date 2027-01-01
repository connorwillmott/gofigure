// From the checkout being measured, run this file with Node. The script's
// own migrations run in disposable Postgres. Only the transport and identity
// are simulated. The server, SDK, releases, ranking and avatar rules are real.
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {setTimeout:delay}=require('node:timers/promises');
const {fixture}=require('./avatar-store-fixture.cjs');
const {createHandler}=require(resolve('api/social'));
const {release}=require(resolve('lib/social/catalog'));
const {definitions}=require(resolve('dist/games'));
const servicePath=require.resolve(resolve('lib/social/service'));
const date='2026-12-31',origin='https://fixture.invalid';
const url='/api/social?action=world-leaderboard&game=all&day=today';
// Six publish delays follow the spacing in one slow trace. The first call
// timed out in production, so its completion time is a scenario, not observed.
const slow={first:650,write:[510,201,251,270,166,220],rank:199,avatar:128};
const player=i=>'90000000-0000-4000-8000-'+String(i).padStart(12,'0');

async function database(){
  const {db,rpc,player:add}=await fixture();
  // Freeze the seven-day boundary in this isolated replay.
  const {rows:[{src}]}=await db.query("select pg_get_functiondef('public.gf_world_leaderboard(uuid,date,text)'::regprocedure) src");
  await db.exec(src.replace("(now() at time zone 'America/Los_Angeles')::date","date '"+date+"'"));
  for(const game of definitions)await rpc('gf_publish_release',{p_data:release(game.id,date)});
  for(let i=0;i<20;i++){
    const id=await add(player(i),125);
    await db.query('update public.gf_profiles set display_name=$1,world_visible=true where user_id=$2',['Global '+i,id]);
    await db.query("insert into gf_private.daily_selections(user_id,play_date,games) values($1,$2,$3)",[id,date,['country','pop','nfl','mlb']]);
    for(const game of ['country','pop','nfl','mlb']){
      const n=5-Math.floor(i/4);
      await db.query("insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash,competitive)values($1,$2,$3,$4,repeat('b',64),true)",[id,game+':'+date,6+n,[2,2,2,0,n]]);
    }
  }
  return {db,rpc};
}

async function request({db,rpc},scenario,handlerFactory=createHandler,mod=servicePath){
  delete require.cache[mod];
  const {service}=require(mod);
  const api=service({SUPABASE_URL:origin,SUPABASE_SECRET_KEY:'fixture',SUPABASE_PUBLISHABLE_KEY:'fixture'});
  const calls=[];
  let writes=0,failure,warming=scenario.warm;
  const original=global.fetch;
  global.fetch=async(url,init)=>{
    const name=String(url).split('/').pop();
    calls.push(name);
    const latency=warming?1:calls.length===1?scenario.first:
      name==='gf_global_board_snapshot'?(scenario.recovery??scenario.rank):
      name==='gf_publish_release'?scenario.write[writes++]:
      name==='gf_players'?scenario.xp:name==='gf_player_avatars'?scenario.avatar:scenario.rank;
    await delay(latency,undefined,{signal:init.signal});
    try{
      const args=JSON.parse(init.body);
      if(name==='gf_published_week')return Response.json((await db.query('select * from public.gf_published_week($1)',[date])).rows);
      assert(['gf_global_board_snapshot','gf_publish_release','gf_world_leaderboard','gf_player_avatars','gf_players'].includes(name));
      const data=await rpc(name,args);
      return name==='gf_publish_release'?new Response(null,{status:204}):Response.json(data);
    }catch(error){failure=error;throw error;}
  };
  try{
    const handler=handlerFactory({now:()=>new Date(date+'T20:00Z'),env:{GOFIGURE_SOCIAL_ENABLED:'true'},
      backend:()=>({...api,user:async()=>({id:player(0)})})});
    const res={setHeader(k,v){if(k==='Server-Timing')this.header=v;},end(body){this.body=JSON.parse(body)}};
    if(scenario.warm){
      await handler({method:'GET',url,headers:{}},res);
      assert.equal(res.statusCode,200);
      calls.length=0;
      warming=false;
    }
    const start=performance.now();
    await handler({method:'GET',url,headers:scenario.xp?{authorization:'Bearer fixture'}:{}},res);
    const ms=Math.round(performance.now()-start);
    if(failure)throw failure;
    assert.equal(res.statusCode,200);
    assert.equal(res.body.rows.length,20);
    assert(res.body.rows.every(r=>r.avatar.kind==='initials'&&r.experience.xp===125));
    return {ms,body:res.body,calls,header:res.header};
  }finally{global.fetch=original;}
}

async function main(){
  const data=await database();
  try{
    // --spikes recreates the warm publication state of the slow live GET.
    // Its first call was canceled. Model both a hung read and a late reply.
    // Recovery delays are scenarios, not measurements of an unmade request.
    const spike={...slow,warm:true,first:5000,rank:1652,avatar:536};
    const spikes=process.argv.includes('--spikes');
    const cases=spikes?{
      normal:{...spike,first:131},
      normalRecovery:{...spike,recovery:131},
      latePrimary:{...spike,first:1652,recovery:1652},
      slowRecovery:{...spike,recovery:1652},
      bothStalled:{...spike,recovery:5000,rank:131,avatar:74}
    }:{
      healthy:{...slow,first:30,rank:30,avatar:30},
      slow,
      signedIn:{...slow,first:150,rank:150,avatar:150,xp:150},
      stalledFirstCall:{...slow,first:5000}
    };
    let reference;
    for(const [name,scenario] of Object.entries(cases)){
      const times=[];
      let calls,header;
      for(let i=0;i<(spikes||name==='stalledFirstCall'?1:5);i++){
        const run=await request(data,scenario);
        if(spikes){
          reference??=run.body;
          assert.deepEqual(run.body,reference);
          header=run.header;
        }
        if(calls)assert.deepEqual(run.calls,calls);
        calls=run.calls;
        times.push(run.ms);
      }
      const medianMs=times.slice().sort((a,b)=>a-b)[Math.floor(times.length/2)];
      console.log(JSON.stringify({name,medianMs,times,calls,header}));
    }
  }finally{await data.db.close();}
}
module.exports={database,request,slow};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
