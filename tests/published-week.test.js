const test = require('node:test');
const assert = require('node:assert/strict');
const {createHandler} = require('../api/social');
const {service} = require('../lib/social/service');
const {definitions} = require('../dist/games');
const {fixture} = require('../tools/avatar-store-fixture.cjs');

const end='2027-01-07', hash='a'.repeat(64);
const catalog=(game,date)=>({id:game+':'+date,game,date,edition:'fixture',hash,payload:{questions:[]}});
const week=Array.from({length:7},(_,i)=>definitions.map(({id})=>catalog(id,'2027-01-0'+(i+1)))).flat();
const published=week.map(({id,hash})=>({id,hash}));

test('only service callers can read the seven-day list of published snapshot hashes',async()=>{
  const {db,rpc}=await fixture();
  try{
    const {rows:[acl]}=await db.query(`select prosecdef,provolatile,proconfig,
      has_function_privilege('anon',oid,'execute') as anon,
      has_function_privilege('authenticated',oid,'execute') as authenticated,
      has_function_privilege('service_role',oid,'execute') as service
      from pg_proc where oid='public.gf_published_week(date)'::regprocedure`);
    assert.deepEqual(acl,{prosecdef:false,provolatile:'s',proconfig:['search_path=""'],
      anon:false,authenticated:false,service:true});
    const read=async()=>db.transaction(async tx=>{
      await tx.exec('set local role service_role');
      return (await tx.query('select * from public.gf_published_week($1) order by id',[end])).rows;
    });
    const publish=r=>rpc('gf_publish_release',{p_data:r});
    await publish(catalog('pop','2026-12-31'));
    await publish(catalog('mlb','2027-01-08'));
    for(const r of week.slice(1))await publish(r);
    await db.query('update public.gf_daily_releases set published=false where id=$1',[week[1].id]);
    await db.query(`insert into public.gf_daily_releases(id,game_id,release_date,edition,content_hash,scoring_version,maximum,published)
      values($1,$2,$3,'fixture',$4,2,15,true)`,[week[0].id,week[0].game,week[0].date,hash]);
    const sorted=items=>items.slice().sort((a,b)=>a.id.localeCompare(b.id));
    assert.deepEqual(await read(),sorted(published.slice(2)));
    await publish(week[0]);
    assert.deepEqual(await read(),sorted([published[0],...published.slice(2)]));
    await assert.rejects(publish({...week[0],hash:'b'.repeat(64)}),/release_conflict/);
  }finally{await db.close();}
});

let projectNumber=0;
function setup(t,reply=()=>Response.json(published),write){
  const calls={reads:[],writes:[],scores:0};
  let project='project'+(++projectNumber),date=end,fail;
  t.mock.method(global,'fetch',async(url,init)=>{
    const data=JSON.parse(init.body);
    if(url.endsWith('/gf_published_week')){
      calls.reads.push(data);
      return reply(init.signal);
    }
    assert(url.endsWith('/gf_publish_release'));
    calls.writes.push(data.p_data.id);
    if(write)return write(data.p_data);
    if(data.p_data.id===fail)return Response.json({message:'release_conflict'},{status:400});
    return new Response(null,{status:204});
  });
  const handler=createHandler({catalog,now:()=>new Date(date+'T20:00Z'),env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend:()=>{
    const api=service({SUPABASE_URL:'https://'+project+'.invalid',SUPABASE_SECRET_KEY:'fixture',SUPABASE_PUBLISHABLE_KEY:'fixture'});
    return {primeWeek:api.primeWeek,primeToday:api.primeToday,publish:api.publish,
      async worldLeaderboard(actor,day){return {date:day,rows:[],count:++calls.scores};},
      async dailySelection(actor,day){return {date:day,locked:false};},user:async()=>({id:'viewer'}),
      async call(){calls.scores++;return {people:[{id:'viewer',name:'Fixture'}],releases:[],results:[]};}};
  }});
  return {calls,fail:id=>fail=id,roll:()=>date='2027-01-08',switchProject:()=>project='project'+(++projectNumber),
    async request(filter='period=week',action='leaderboard'){
      const res={setHeader(){},end(body){this.body=JSON.parse(body)}};
      await handler({method:'GET',url:'/api/social?action='+action+'&'+filter,headers:{authorization:'Bearer fixture'}},res);
      return res;
    }};
}

test('daily and weekly checks remain independent, with fresh scores per request',async t=>{
  const f=setup(t);
  await f.request('period=week&game=nfl');
  assert.equal(f.calls.reads.length,0);
  assert.equal(f.calls.writes.length,7);
  await f.request('period=today');
  assert.deepEqual(f.calls.reads,[{p_end:end}]);
  const first=await f.request();
  assert.equal(first.statusCode,200);
  assert.deepEqual((await f.request()).body,first.body);
  assert.deepEqual(f.calls.reads,[{p_end:end},{p_end:end}]);
  f.switchProject();
  await f.request();
  f.roll();
  await f.request();
  assert.deepEqual(f.calls.reads,[{p_end:end},{p_end:end},{p_end:end},{p_end:'2027-01-08'}]);
  assert.deepEqual(f.calls.writes.slice(7),definitions.map(g=>g.id+':2027-01-08'));
  assert.equal(f.calls.scores,6);
});

test('Global, Friends and game selection share a single cold check without sharing player results',async t=>{
  const f=setup(t);
  const responses=await Promise.all([f.request('','world-leaderboard'),f.request('period=today'),f.request('','daily-selection')]);
  assert.deepEqual(responses.map(r=>r.statusCode),[200,200,200]);
  assert.equal(f.calls.scores,2);
  assert.equal((await f.request('','world-leaderboard')).body.count,3);
  assert.deepEqual(f.calls.reads,[{p_end:end}]);
  assert.deepEqual(f.calls.writes,[]);
  f.switchProject();
  await f.request('day=yesterday','world-leaderboard');
  assert.equal(f.calls.reads.length,1);
  await f.request('game=nfl','world-leaderboard');
  assert.deepEqual(f.calls.writes,['nfl:'+end]);
  assert.equal(f.calls.reads.length,1);
});

test('a mismatched Global snapshot still fails closed, then retries missing releases in order',async t=>{
  const today=published.slice(-definitions.length);
  const f=setup(t,()=>Response.json([{...today[0],hash:'b'.repeat(64)},...today.slice(2)]));
  f.fail(today[0].id);
  assert.equal((await f.request('','world-leaderboard')).statusCode,409);
  assert.equal(f.calls.scores,0);
  f.fail(null);
  assert.equal((await f.request('','world-leaderboard')).statusCode,200);
  assert.deepEqual(f.calls.writes,[today[0].id,today[0].id,today[1].id]);
});

test('missing snapshots and different hashes use ordinary writes, conflicts stop scoring and retry',async t=>{
  const f=setup(t,()=>Response.json([{...published[1],hash:'b'.repeat(64)},...published.slice(2)]));
  f.fail(week[1].id);
  assert.equal((await f.request()).statusCode,409);
  assert.equal(f.calls.scores,0);
  f.fail(null);
  assert.equal((await f.request()).statusCode,200);
  assert.deepEqual(f.calls.writes,[week[0].id,week[1].id,week[1].id]);
  assert.equal(f.calls.scores,1);
});

for(const [name,reply] of [
  ['old schema',()=>Response.json({message:'not installed'},{status:404})],
  ['dropped request',()=>{throw Error('connection reset')}],
  ['missing week',()=>Response.json([])],
  ['duplicate',()=>Response.json([published[0],published[0]])],
  ['invalid hash',()=>Response.json([published[0],{...published[1],hash:'short'}])],
  ['outside range',()=>Response.json([published[0],{id:'nfl:2027-01-08',hash}])]
])test(name+' falls back to ordered publication and keeps the next request warm',async t=>{
  const f=setup(t,reply);
  assert.equal((await f.request()).statusCode,200);
  assert.equal((await f.request()).statusCode,200);
  assert.equal(f.calls.reads.length,1);
  assert.deepEqual(f.calls.writes,week.map(r=>r.id));
  assert.equal(f.calls.scores,2);
});

test('simultaneous week reads share the pending check, then fetch separate scores',async t=>{
  let finish;
  const response=new Promise(resolve=>{finish=resolve;});
  const f=setup(t,()=>response);
  const requests=[f.request(),f.request()];
  await new Promise(resolve=>setImmediate(resolve));
  finish(Response.json(published));
  const results=await Promise.all(requests);
  assert(results.every(r=>r.statusCode===200));
  assert.equal(f.calls.reads.length,1);
  assert.equal(f.calls.writes.length,0);
  assert.equal(f.calls.scores,2);
});


test('a stalled preflight is aborted promptly and does not suppress publication',async t=>{
  let aborted=false;
  const f=setup(t,signal=>new Promise((resolve,reject)=>{
    signal.addEventListener('abort',()=>{aborted=true;reject(signal.reason);},{once:true});
    // Keep the test process alive until the unref'd AbortSignal timer fires.
    const guard=setTimeout(()=>reject(Error('preflight did not abort')),2000);
    signal.addEventListener('abort',()=>clearTimeout(guard),{once:true});
  }));
  const result=await f.request();
  assert.equal(aborted,true);
  assert.equal(result.statusCode,200);
  assert.deepEqual(f.calls.writes,week.map(r=>r.id));
  assert.equal(f.calls.scores,1);
});

test('a failed week cannot preapprove unvisited releases across a restore',async t=>{
  const {db,rpc}=await fixture();
  try{
    const publish=r=>rpc('gf_publish_release',{p_data:r});
    const change=(r,value)=>db.query('update public.gf_daily_releases set content_hash=$1 where id=$2',[value,r.id]);
    for(const r of week)await publish(r);
    const first=week[0],last=week.at(-1),other='b'.repeat(64);
    await change(first,other);
    const f=setup(t,async()=>{
      const rows=await db.transaction(async tx=>{
        await tx.exec('set local role service_role');
        return (await tx.query('select * from public.gf_published_week($1)',[end])).rows;
      });
      return Response.json(rows);
    },async r=>{
      try{await publish(r);return new Response(null,{status:204});}
      catch(e){return Response.json({message:e.message},{status:400});}
    });
    const failures=await Promise.all([f.request(),f.request(),f.request()]);
    assert.deepEqual(failures.map(r=>r.statusCode),[409,409,409]);
    assert.equal(f.calls.scores,0);
    assert.equal(f.calls.reads.length,1);

    // The retry must catch a different conflict on a release the first
    // requests never reached, even though its old hash was in the preflight.
    await change(first,hash);
    await change(last,other);
    assert.equal((await f.request()).statusCode,409);
    assert.equal(f.calls.writes.at(-1),last.id);
    assert.equal(f.calls.scores,0);
    await change(last,hash);
    await db.query('delete from gf_private.release_snapshots where release_id=$1',[last.id]);
    assert.equal((await f.request()).statusCode,200);
    assert.equal(f.calls.scores,1);
    assert.deepEqual((await rpc('gf_release_snapshot',{p_id:last.id})).payload,last.payload);
  }finally{await db.close();}
});
