// Run from each checkout. All authentication, requests and accounts are local fixtures.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const {setTimeout:delay} = require('node:timers/promises');
const vm = require('node:vm');
const {fixture} = require(resolve('tools/avatar-store-fixture.cjs'));
const {createHandler} = require(resolve('api/social.js'));
const actor = '10000000-0000-4000-8000-000000000001';

async function seed(db,days) {
  await db.exec(`insert into auth.users(id,email,email_confirmed_at,is_anonymous)
    values ('${actor}','fixture@example.invalid',now(),false);
    insert into public.gf_profiles(user_id,display_name,name_chosen)
      values ('${actor}','Fixture',true);
    insert into public.gf_daily_releases(id,game_id,release_date,edition,content_hash,scoring_version,maximum,published)
      select g||':'||d,g,d,g||d,repeat('a',64),2,15,true
      from (select date '2026-01-01'-i d from generate_series(1,${days})i) days
      cross join unnest(array['country','pop','nfl','mlb']) g;
    insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash,accepted_at)
      select '${actor}',id,10,array[2,2,1,3,2],repeat('b',64),release_date+interval '20 hours'
      from public.gf_daily_releases;
    analyze public.gf_results; analyze public.gf_daily_releases;`);
}

async function client(fetch) {
  const store=new Map();
  const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),
    get length(){return store.size;},key:i=>[...store.keys()][i]??null};
  const session={user:{id:actor},access_token:'fixture'};
  const sdk={auth:{getSession:async()=>({data:{session}}),onAuthStateChange(){}}};
  const context={require:name=>name==='@supabase/supabase-js'?{createClient:()=>sdk}:require(resolve('src/social',name)),
    localStorage:storage,sessionStorage:storage,GoFigureHistory:{},fetch,
    GoFigureSocialConfig:{enabled:true,url:'https://example.invalid',publishableKey:'fixture'},
    AbortSignal, URLSearchParams,setTimeout:(fn,ms)=>setTimeout(fn,ms).unref(),
    document:{querySelectorAll:()=>[]},addEventListener(){}};
  context.window=context;
  vm.runInNewContext(readFileSync('src/social/client.js','utf8'),context);
  await context.GoFigureSocial.ready;
  return context.GoFigureSocial;
}

async function measure({rpc},size,lag,kbps=0) {
  const backend=()=>({
    user:async()=>({id:actor}),
    call:(id,action,data={})=>rpc('gf_social',{p_actor:id,p_action:action,p_data:data}),
    historySync:(id,cursor)=>rpc('gf_history_sync',{p_actor:id,p_data:cursor})
  });
  const handler=createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend});
  let requests,maxBytes,payload;
  const api=await client(async (url,options)=>{
    if(lag)await delay(lag);
    let body;
    const res={setHeader(){},end:value=>{body=value;}};
    await handler({url,headers:{authorization:options.headers.Authorization},method:'GET'},res);
    assert.equal(res.statusCode,200,body);
    if(url.includes('action=history'))requests++;
    const bytes=Buffer.byteLength(body);
    maxBytes=Math.max(maxBytes,bytes);payload+=bytes;
    // Approximate a fixed link speed using the actual uncompressed UTF-8 body.
    if(kbps)await delay(bytes*8/kbps);
    return {ok:true,json:async()=>JSON.parse(body)};
  });
  const samples=[];
  for(let i=0;i<=3;i++){
    requests=0;maxBytes=0;payload=0;
    const start=performance.now();
    await api.syncHistory();
    if(i)samples.push(+(performance.now()-start).toFixed(2));
    assert.equal(Object.keys(api.results).length,size);
  }
  console.log(JSON.stringify({size,lag,kbps,requests,maxBytes,payload,samples,medianMs:samples.sort((a,b)=>a-b)[1]}));
}

(async()=>{
  for(const size of [20,100,2400,9600]){
    const f=await fixture();
    try{
      await seed(f.db,size/4);
      for(const lag of [0,50])await measure(f,size,lag);
      if(size===100||size===2400)await measure(f,size,50,1000);
    }finally{await f.db.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
