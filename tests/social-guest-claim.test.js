const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),{webcrypto}=require('node:crypto');
const {scopedStorage}=require('../src/social/storage'),text=require('../dist/text'),games=require('../dist/games');
const code=fs.readFileSync(require.resolve('../src/social/client'),'utf8'),selectionCode=fs.readFileSync(require.resolve('../dist/daily-selection'),'utf8');
const choices=['country','pop','history','nature'];
function completed(){return {scoringVersion:2,index:5,historyEligible:true,rounds:[0,1,2].map(()=>({score:2,guesses:[],choiceAttempts:['yes'],outcome:'Correct'})).concat([{score:4,guesses:[],submittedOrder:[0,1,2,3],outcome:'Correct'},{score:1,guesses:[text.normalize('Canada')],socialGuesses:[0],outcome:'Gave up'}])};}
async function setup({definitions=['country','pop'],remote=null,requests=async()=>null,cachedOwner='A'}={}){
 const raw=new Map(),calls=[];let session={user:{id:cachedOwner},access_token:'fixture-'+cachedOwner},date='2026-12-14',winner=remote;
 const storage={getItem:k=>raw.get(k)||null,setItem:(k,v)=>raw.set(k,String(v)),removeItem:k=>raw.delete(k),key:i=>[...raw.keys()][i]??null,get length(){return raw.size}};
 const payload={revision:1,questions:Array.from({length:5},()=>({rows:[['🇨🇦','Canada','10']],options:['yes','no'],answer:'yes'}))};
 const catalogue=definitions.map(id=>({id,date,edition:id+'-fixture',storageKey:'go-figure-'+(id==='country'?'country':id)+'-v1-fixture',status:'available',payload}));
 for(const game of catalogue)raw.set(game.storageKey,JSON.stringify(completed()));
 raw.set('gofigure-daily-four-v1:'+date,JSON.stringify({date,games:choices,locked:true}));raw.set('gf-claim-finished','1');
 const sdk={auth:{getSession:async()=>({data:{session}}),onAuthStateChange(){},signInWithOtp:async args=>{calls.push({emailRequest:args});return{};},verifyOtp:async()=>{session={user:{id:'B'},access_token:'fixture-B'};return{data:session};}}};
 const context={require:n=>n==='./storage'?{scopedStorage}:n==='./google-auth'?require('../src/social/google-auth'):{createClient:()=>sdk},localStorage:storage,sessionStorage:storage,GoFigureSocialConfig:{enabled:true,url:'https://example.invalid',publishableKey:'fixture'},GoFigureText:text,GoFigureGames:{pacificDate:()=>date,loadDailyGames:async()=>catalogue,progress:games.progress},GoFigureHistory:{},crypto:webcrypto,TextEncoder,AbortSignal,URL,URLSearchParams,Date,console,setTimeout:(fn,ms)=>setTimeout(fn,ms).unref(),document:{querySelectorAll:()=>[]},addEventListener(){},location:{reload(){}}};
 context.fetch=async(url,options={})=>{
  const action=new URL('https://fixture.invalid'+url).searchParams.get('action'),body=options.body?JSON.parse(options.body):null;const call={action,body,options};calls.push(call);
  const custom=await requests(call,context);if(custom)return custom;
  let value={};if(action==='daily-selection'){if(options.method==='POST'&&!winner)winner={date,games:body.games,locked:true};value=winner||{date,games:[],locked:false};}
  if(action==='results')value={status:'accepted',points:11,competitive:winner?.games.includes(body.game),forFun:!winner?.games.includes(body.game)};
  if(['history','imports'].includes(action))value=[];
  return {ok:true,status:200,json:async()=>value};
 };
 context.window=context;vm.runInNewContext(code,context);await context.GoFigureSocial.ready;vm.runInNewContext(selectionCode,context);
 return {api:context.GoFigureSocial,raw,calls,context,catalogue,setDay:d=>date=d};
}
const response=(status,body)=>({ok:status<400,status,json:async()=>body});
test('new account inherits guest four; completed games independently save and repeat idempotently',async()=>{
 const seen=new Set();const f=await setup({requests:async c=>{if(c.action==='results'){const existing=seen.has(c.body.game);seen.add(c.body.game);return response(200,{status:existing?'existing':'accepted',points:11,competitive:true,forFun:false});}}});
 let result=await f.api.claimToday();assert.equal(result.saved,2);assert.equal(result.status,'saved');assert.deepEqual([...result.selection.games],choices);assert.equal(f.raw.has('gf-claim-finished'),false);
 result=await f.api.claimToday();assert.equal(result.saved,2);assert.ok(result.results.every(x=>x.status==='existing'));assert.equal(seen.size,2);
});
test('network failure does not skip a valid later game; online retry uses account-scoped pending transcript',async()=>{
 let offline=true;const f=await setup({requests:async c=>{if(c.action==='results'&&c.body.game==='country'&&offline)throw Error('offline');}});
 const result=await f.api.claimToday();assert.equal(result.saved,1);assert.equal(result.pending,1);assert.equal(result.status,'partial');assert.equal(f.raw.get('gf-claim-finished'),'1');assert.ok(f.raw.has('gf-account:A:social-pending:country:2026-12-14'));assert.ok(!f.raw.has('gf-account:A:social-pending:pop:2026-12-14'));
 offline=false;await f.api.retry();assert.ok(!f.raw.has('gf-account:A:social-pending:country:2026-12-14'));
});
test('409 keeps an earlier score only after authenticated review proves it exists; hash-only conflicts stay visible',async()=>{
 const f=await setup({requests:async c=>{if(c.action==='results')return response(409,{error:'Game version changed. Please reload.'});if(c.action==='review')return response(200,c.options&&f?.calls.filter(x=>x.action==='review').length===1?{releaseId:'country:2026-12-14',game:'country',date:'2026-12-14',edition:'country-fixture',points:7,transcript:{version:2,rounds:[{},{},{},{},{}]}}:null);}});
 const result=await f.api.claimToday();assert.equal(result.kept,1);assert.equal(result.conflicts,1);assert.equal(result.results[0].status,'existing_score');assert.equal(result.results[0].points,7);assert.equal(result.results[1].status,'conflict');assert.equal(f.calls.filter(x=>x.action==='results').length,2);assert.equal(f.raw.get('gf-claim-finished'),'1');
});
test('unsupported old transcript never reports success and does not block supported next game',async()=>{
 const f=await setup();const state=completed();delete state.rounds[0].choiceAttempts;f.raw.set(f.catalogue[0].storageKey,JSON.stringify(state));
 const result=await f.api.claimToday();assert.equal(result.unsupported,1);assert.equal(result.saved,1);assert.equal(result.status,'partial');assert.equal(f.calls.filter(x=>x.action==='results').length,1);
});
test('an existing different daily four wins, and extra guest games remain for fun',async()=>{
 const remote={date:'2026-12-14',games:['country','pop','nfl','mlb'],locked:true};const f=await setup({definitions:['country','nature'],remote});const result=await f.api.claimToday();
 assert.equal(result.selectionChanged,true);assert.deepEqual([...result.selection.games],remote.games);assert.equal(result.results.find(x=>x.game==='nature').forFun,true);assert.equal(result.results.find(x=>x.game==='nature').competitive,false);assert.equal(f.calls.filter(x=>x.action==='daily-selection'&&x.options.method==='POST').length,0);
});
test('account switch during an upload cannot continue saving guest games or synchronize the new account',async()=>{
 let release;const gate=new Promise(r=>release=r);let started;const sent=new Promise(r=>started=r);const f=await setup({requests:async c=>{if(c.action==='results'){started();await gate;}}});const claiming=f.api.claimToday();await sent;await f.api.verifyCode('fixture@example.invalid','123456');release();await assert.rejects(claiming,/Account changed/);assert.equal(f.calls.filter(x=>x.action==='results').length,1);assert.equal(f.calls.filter(x=>x.action==='history').length,0);assert.ok(!f.raw.has('gf-account:B:social-pending:country:2026-12-14'));
});
test('another account cannot claim guest games already reserved by the first account',async()=>{
 const f=await setup({cachedOwner:'B',remote:{date:'2026-12-14',games:choices,locked:true}});for(const game of f.catalogue)f.raw.set('gf-guest-claim:'+game.id+':2026-12-14','A');const result=await f.api.claimToday();assert.equal(result.status,'empty');assert.equal(result.skipped,2);assert.equal(f.calls.filter(x=>x.action==='results').length,0);
});
test('Pacific midnight stops remaining uploads and an old explicit save intent never claims the new day',async()=>{
 const f=await setup({requests:async c=>{if(c.action==='results')f.setDay('2026-12-15');}});const result=await f.api.claimToday();assert.equal(result.status,'day_changed');assert.equal(f.calls.filter(x=>x.action==='results').length,1);const before=f.calls.length;const old=await f.api.claimToday({date:'2026-12-14'});assert.equal(old.status,'day_changed');assert.equal(f.calls.length,before);
});
test('concurrent claim clicks share one job and history-sync errors are not reported as fully saved',async()=>{
 let release;const gate=new Promise(r=>release=r);let reached;const reachedHistory=new Promise(r=>reached=r);const f=await setup({requests:async c=>{if(c.action==='history'){reached();await gate;throw Error('offline');}}});const a=f.api.claimToday(),b=f.api.claimToday();await reachedHistory;release();const results=await Promise.all([a,b]);assert.equal(f.calls.filter(x=>x.action==='results').length,2);assert.equal(results[0].saved,2);assert.equal(results[0].syncPending,true);assert.equal(results[0].status,'partial');assert.equal(f.raw.get('gf-claim-finished'),'1');
});
test('strict game/home return allowlist and original day travel in email fragment without tokens in a query',async()=>{
 const f=await setup();for(const path of ['/','/world/','/nfl','/history/','/nature/'])assert.ok(f.api.safeReturnTo(path));for(const path of ['https://evil.example/','//evil.example','/world/?x=1','/world/#token','/world/../profile/','/\\evil.example','javascript:alert(1)','/%2F%2Fevil'])assert.equal(f.api.safeReturnTo(path),null);
 await f.api.requestCode('fixture@example.invalid',{returnTo:'/world/',date:'2026-12-14'});const url=new URL(f.calls.find(x=>x.emailRequest).emailRequest.options.emailRedirectTo),hash=new URLSearchParams(url.hash.slice(1));assert.equal(url.pathname,'/auth/confirm/');assert.equal(url.search,'');assert.equal(hash.get('returnTo'),'/world/');assert.equal(hash.get('date'),'2026-12-14');
 await f.api.requestCode('fixture@example.invalid',{returnTo:'//evil.example',date:'2026-02-30'});assert.ok(!f.calls.filter(x=>x.emailRequest).at(-1).emailRequest.options.emailRedirectTo.includes('returnTo'));
});
test('missing game metadata and changed day during metadata loading never clear a save intent as empty success',async()=>{
 const f=await setup();delete f.context.GoFigureGames;await assert.rejects(f.api.claimToday(),/Could not check/);assert.equal(f.raw.get('gf-claim-finished'),'1');
 const g=await setup({remote:{date:'2026-12-14',games:choices,locked:true}});let loads=0;g.context.GoFigureGames.loadDailyGames=async()=>{loads++;if(loads===1)g.setDay('2026-12-15');return g.catalogue;};const result=await g.api.claimToday();assert.equal(result.status,'day_changed');assert.equal(g.calls.filter(x=>x.action==='results').length,0);
});
test('zero-point earlier scores are preserved, rather than mistaken for no saved result',async()=>{
 const f=await setup({definitions:['country'],requests:async c=>c.action==='results'?response(409,{error:'Your first score is already saved.'}):c.action==='review'?response(200,{releaseId:'country:2026-12-14',game:'country',date:'2026-12-14',edition:'country-fixture',points:0,transcript:{version:2,rounds:[{},{},{},{},{}]}}):null});const result=await f.api.claimToday();assert.equal(result.kept,1);assert.equal(result.results[0].points,0);assert.equal(result.conflicts,0);
});
test('magic-link context scrubs credentials first and permits only explicit local return destinations',async()=>{
 const script=fs.readFileSync(require.resolve('../dist/auth/confirm/context.js'),'utf8');
 const read=hash=>{const saved=new Map(),replaced=[];const c={URLSearchParams,Date,location:{hash,pathname:'/auth/confirm/'},history:{replaceState:(...x)=>replaced.push(x)},sessionStorage:{setItem:(k,v)=>saved.set(k,v)}};c.window=c;vm.runInNewContext(script,c);return{context:c.GoFigureEmailLinkContext,saved,replaced};};
 let value=read('#'+new URLSearchParams({token_hash:'x'.repeat(32),returnTo:'/nature/',date:'2026-12-14',flow:'email',invite:'i'.repeat(43)}));assert.equal(value.context.returnTo,'/nature/');assert.equal(value.context.date,'2026-12-14');assert.equal(value.replaced[0][2],'/auth/confirm/');assert.equal(value.saved.get('gf-invite'),'i'.repeat(43));
 for(const returnTo of ['//evil.example','https://www.playgofigure.com/world/','/world/?token=secret','/world/#secret','/world/../profile/'])assert.equal(read('#'+new URLSearchParams({returnTo,token_hash:'x'.repeat(32),date:'2026-12-14'})).context.returnTo,null);
 assert.equal(read('#'+new URLSearchParams({returnTo:'/world/',date:'2026-02-30'})).context.date,null);assert.equal(read('#'+new URLSearchParams({returnTo:'/world/',flow:'friend-request',request:'10000000-0000-4000-8000-000000000001'})).context.returnTo,null);
});
test('verified magic links return through the save report; ordinary and friend links still go to Friends',async()=>{
 const script=fs.readFileSync(require.resolve('../dist/auth/confirm/confirm.js'),'utf8');
 async function run(context){let destination,verified=0;const c={GoFigureEmailLinkContext:context,GoFigureSocial:{ready:Promise.resolve(),verifyEmailLink:async()=>verified++,safeReturnTo:path=>['/','/world/','/nature/'].includes(path)?path:null},document:{querySelector:()=>({})},location:{replace:path=>destination=path},URLSearchParams};c.window=c;await vm.runInNewContext(script,c);return{destination,verified};}
 let value=await run({tokenHash:'fixture',returnTo:'/nature/',date:'2026-12-14'});const url=new URL(value.destination,'https://fixture.invalid');assert.equal(value.verified,1);assert.equal(url.pathname,'/friends/');assert.equal(url.searchParams.get('auth'),'save');assert.equal(url.searchParams.get('returnTo'),'/nature/');assert.equal(url.searchParams.get('date'),'2026-12-14');assert.ok(!value.destination.includes('fixture'));
 assert.equal((await run({tokenHash:'fixture'})).destination,'/friends/');assert.equal((await run({tokenHash:'fixture',returnTo:'//evil.example'})).destination,'/friends/');
});
test('fresh sign-in with no guest completions syncs account history without requiring or locking four games',async()=>{
 const row={id:'nfl:2026-12-14',game:'nfl',date:'2026-12-14',edition:'NFL-cloud',points:9,acceptedAt:'2026-12-14T20:00:00Z'};
 const f=await setup({definitions:[],requests:async c=>c.action==='history'?response(200,[row]):null});f.raw.delete('gofigure-daily-four-v1:2026-12-14');const result=await f.api.claimToday();assert.equal(result.status,'empty');assert.equal(result.saved,0);assert.equal(f.calls.filter(x=>x.action==='daily-selection').length,0);assert.equal(f.calls.filter(x=>x.action==='results').length,0);assert.equal(f.api.results[row.id].score,9);assert.ok(f.raw.has('gf-account:A:go-figure-history-v1'));assert.equal(f.raw.get('gf-account:A:gofigure-daily-four-v1:2026-12-14'),undefined);assert.equal(f.raw.has('gf-claim-finished'),false);
});
test('only unsupported legacy completions report unsupported without forcing a new game selection',async()=>{
 const f=await setup({definitions:['country']});const state=completed();state.scoringVersion=1;f.raw.set(f.catalogue[0].storageKey,JSON.stringify(state));f.raw.delete('gofigure-daily-four-v1:2026-12-14');const result=await f.api.claimToday();assert.equal(result.unsupported,1);assert.equal(f.calls.filter(x=>x.action==='daily-selection').length,0);assert.equal(result.status,'partial');
});
test('a current client day cannot treat server-midnight, other-game, other-edition or unidentified reviews as its first saved score',async()=>{
 const valid={releaseId:'country:2026-12-14',game:'country',date:'2026-12-14',edition:'country-fixture',points:7,transcript:{version:2,rounds:[{},{},{},{},{}]}};
 for(const wrong of [{date:'2026-12-15',releaseId:'country:2026-12-15'},{game:'pop'},{edition:'country-different'},{releaseId:'pop:2026-12-14'},{edition:null},{releaseId:undefined}]){
  const f=await setup({definitions:['country'],requests:async c=>c.action==='results'?response(409,{error:'Your first score is already saved.'}):c.action==='review'?response(200,{...valid,...wrong}):null});const result=await f.api.claimToday();assert.equal(result.kept,0,JSON.stringify(wrong));assert.equal(result.conflicts,1);assert.equal(result.status,'partial');
 }
});

test('giving up an untouched board is a valid zero-score transcript, while missing real guesses remain unsupported',async()=>{
 const f=await setup(),s=completed();s.rounds[4]={score:0,guesses:[],outcome:'Gave up'};const transcript=f.api.transcript(s);assert.equal(transcript.rounds[4].gaveUp,true);assert.deepEqual([...transcript.rounds[4].guesses],[]);s.rounds[4].guesses=['canada'];assert.equal(f.api.transcript(s),null);
});
