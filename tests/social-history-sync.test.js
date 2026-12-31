const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');const {scopedStorage}=require('../src/social/storage'),history=require('../dist/history');
async function setup(fetch){const events=[];const raw=new Map(),storage={getItem:k=>raw.get(k)||null,setItem:(k,v)=>raw.set(k,v),removeItem:k=>raw.delete(k),key:i=>[...raw.keys()][i]??null,get length(){return raw.size;}};let session={user:{id:'a',is_anonymous:false},access_token:'fixture-a'};const sdk={auth:{getSession:async()=>({data:{session}}),onAuthStateChange(){},verifyOtp:async()=>{session={user:{id:'b'},access_token:'fixture-b'};return {data:session};}}};const context={require:name=>name==='./storage'?{scopedStorage}:name==='./google-auth'?require('../src/social/google-auth'):{createClient:()=>sdk},localStorage:storage,sessionStorage:storage,GoFigureSocialConfig:{enabled:true,url:'https://example.invalid',publishableKey:'fixture'},GoFigureHistory:history,fetch,AbortSignal,URLSearchParams,setTimeout:(fn,ms)=>setTimeout(fn,ms).unref(),document:{querySelectorAll:()=>[]},addEventListener(){}};context.GoFigureAnalytics={track:(name,properties)=>events.push({name,properties})};context.window=context;vm.runInNewContext(fs.readFileSync(require.resolve('../src/social/client'),'utf8'),context);await context.GoFigureSocial.ready;return {api:context.GoFigureSocial,raw,events};}
const response=value=>({ok:true,json:async()=>value});
test('accepted history is published before imports, and simultaneous syncs share the request',async()=>{let importsReady,releaseImports,historyCalls=0,importCalls=0;const gate=new Promise(r=>releaseImports=r),importsStarted=new Promise(r=>importsReady=r);const row={id:'nfl:2026-12-08',game:'nfl',edition:'NFL-001',date:'2026-12-08',points:0,acceptedAt:'2026-12-08T20:00:00Z'};const {api,raw}=await setup(async url=>{const action=new URL('http://local'+url).searchParams.get('action');if(action==='history'){historyCalls++;return response([row]);}if(action==='imports'){importCalls++;importsReady();await gate;return response([]);}return response({});});const first=api.syncHistory(),second=api.syncHistory();await importsStarted;assert.equal(historyCalls,1);assert.equal(importCalls,1);assert.equal(api.results[row.id].score,0);assert.equal(JSON.parse(raw.get('gf-account:a:go-figure-history-v1')).records[row.id].score,0);releaseImports();await Promise.all([first,second]);});
test('an account change during sync cannot publish the prior account history',async()=>{let release,requested;const gate=new Promise(r=>release=r),started=new Promise(r=>requested=r);const {api,raw}=await setup(async url=>{const action=new URL('http://local'+url).searchParams.get('action');if(action==='history'){requested();await gate;return response([{id:'nfl:2026-12-08',game:'nfl',edition:'NFL-001',date:'2026-12-08',points:15,acceptedAt:'2026-12-08T20:00:00Z'}]);}return response({});});const syncing=api.syncHistory();await started;await api.verifyCode('fixture@example.invalid','123456');release();await assert.rejects(syncing,/Account changed/);assert.equal(api.user.id,'b');assert.equal(Object.keys(api.results).length,0);assert.equal(raw.has('gf-account:b:go-figure-history-v1'),false);assert.equal(raw.has('gf-account:a:go-figure-history-v1'),false);});

test('failed history retry emits bounded failure and recovery data without private error text',async()=>{
 let failed=true;const {api,events}=await setup(async url=>{if(new URL('http://local'+url).searchParams.get('action')==='history'&&failed)throw TypeError('private email or server token');return response([]);});
 await assert.rejects(api.syncHistory());failed=false;await api.syncHistory();assert.deepEqual(events.map(e=>e.name),['service_request_failed','service_request_retried','service_request_recovered']);assert.equal(events[0].properties.operation,'account_history');assert.equal(events[0].properties.reason,'network');assert.equal(events[2].properties.retries,1);assert.doesNotMatch(JSON.stringify(events),/private email|server token|fixture-a|example.invalid/);
});
test('Global day is passed explicitly, while existing callers default to Today',async()=>{const calls=[];const {api}=await setup(async url=>{calls.push(new URL('http://local'+url));return response({rows:[]});});await api.worldLeaderboard('nfl','yesterday');await api.worldLeaderboard();assert.equal(calls[0].searchParams.get('day'),'yesterday');assert.equal(calls[0].searchParams.get('game'),'nfl');assert.equal(calls[1].searchParams.get('day'),'today');});

test('score sync retries retain only bounded operation data, with permanent rejections excluded from recovery',async()=>{
 let status=503;const {api,events}=await setup(async()=>({ok:status===200,status,json:async()=>({error:'private server response'})}));
 const data={game:'nfl',email:'private@example.invalid',transcript:{secret:'never send'}};
 await assert.rejects(api.api('results',{method:'POST',data}));status=200;await api.api('results',{method:'POST',data});
 assert.deepEqual(events.map(e=>e.name),['service_request_failed','service_request_retried','service_request_recovered']);assert.equal(events[0].properties.operation,'score_sync');assert.equal(events[0].properties.game_id,'nfl');assert.doesNotMatch(JSON.stringify(events),/private|secret|transcript|never send/);
 events.length=0;status=409;await assert.rejects(api.api('results',{method:'POST',data}));status=200;await api.api('results',{method:'POST',data});assert.deepEqual(events.map(e=>e.name),['service_request_failed']);assert.equal(events[0].properties.retryable,false);
});
test('switching from a failed Yesterday board to Today is not reported as recovery of Yesterday',async()=>{
 let fail=true;const {api,events}=await setup(async()=>{if(fail)throw TypeError('private');return response({rows:[]});});
 await assert.rejects(api.worldLeaderboard('all','yesterday'));fail=false;await api.worldLeaderboard('all','today');assert.equal(events.length,1);await api.worldLeaderboard('all','yesterday');assert.equal(events.at(-1).name,'service_request_recovered');assert.equal(events.at(-1).properties.day,'yesterday');
});

test('retry snapshots only this account’s pending scores and keeps dropped submissions', async () => {
 const sent=[];
 let disconnected=true;
 const {api,raw}=await setup(async (url,options)=>{
  const {game}=JSON.parse(options.body);
  sent.push(game);
  if(disconnected && game==='pop')throw TypeError('offline');
  return response({status:'saved'});
 });
 await api.retry();
 const key=(owner,game)=>'gf-account:'+owner+':social-pending:'+game+':2026-12-23';
 for(const [owner,game] of [['a','nfl'],['a','pop'],['a','mlb'],['b','nature']]){
  raw.set(key(owner,game),JSON.stringify({owner,game,date:'2026-12-23'}));
 }
 await api.retry();
 assert.deepEqual(sent,['nfl','pop','mlb']);
 assert.equal(raw.has(key('a','pop')),true);
 disconnected=false;
 await api.retry();
 assert.deepEqual(sent,['nfl','pop','mlb','pop']);
 assert.deepEqual([...raw.keys()],[key('b','nature')]);
});
