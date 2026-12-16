const test=require('node:test'),assert=require('node:assert/strict');
const {createHandler}=require('../api/social');
const id='10000000-0000-4000-8000-000000000001';
function setup(){const calls=[];let authError=false;const backend=()=>({user:async()=>{if(authError)throw Object.assign(Error('bad auth'),{status:401});return {id};},call:async(actor,action,data)=>{calls.push({actor,action,data});if(action==='leaderboard')return {people:[{id,name:'You'}],releases:[],results:[]};return {};},publish:async()=>{},achievementActivity:async(actor,kind,release,round)=>{calls.push({actor,action:'achievement-activity',data:{kind,release,round}});return {recorded:true};},worldLeaderboard:async(actor,date,game)=>{calls.push({actor,action:'world-leaderboard',data:{date,game}});return {rows:[],possible:60};},setupProfile:async(actor,name,enabled)=>{calls.push({actor,action:'profile-setup',data:{name,enabled}});return {name,globalVisible:enabled};},worldPreference:async(actor,enabled)=>{calls.push({actor,action:'world-preference',data:{enabled}});return {enabled};}});return {calls,setAuthError:()=>authError=true,run:async(method,action,body,headers={})=>{let output;const res={setHeader(){},end(s){output=JSON.parse(s);}};await createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true',SOCIAL_ALLOWED_ORIGINS:'http://localhost:4190'},backend,now:()=>new Date('2026-12-07T20:00:00Z'),catalog:()=>{throw Error('not scheduled');}})({method,url:'/api/social?action='+action,body,headers:{authorization:'Bearer token',...headers}},res);return {status:res.statusCode,output};}};}
test('server rejects missing auth, foreign origin, wrong methods and arbitrary identities',async()=>{const s=setup();assert.equal((await s.run('GET','profile',null,{authorization:''})).status,401);assert.equal((await s.run('GET','profile',null,{origin:'https://evil.example'})).status,403);assert.equal((await s.run('PUT','profile',{})).status,405);assert.equal((await s.run('PATCH','profile',{displayName:'You',user_id:'stranger'})).status,200);assert.equal(s.calls[0].actor,id);assert.deepEqual(s.calls[0].data,{displayName:'You'});});
test('all games today is the default; unknown filters and large bodies fail',async()=>{const s=setup();assert.equal((await s.run('GET','leaderboard')).status,200);assert.deepEqual(s.calls[0].data,{start:'2026-12-07',end:'2026-12-07',game:'all'});assert.equal((await s.run('GET','leaderboard&game=wrong')).status,400);assert.equal((await s.run('POST','invites','x'.repeat(17000))).status,413);});
test('invitations use random reusable tokens, invalid tokens never reach database',async()=>{const s=setup();const r=await s.run('POST','invites',{});assert.equal(r.output.token.length,43);assert.match(s.calls[0].data.hash,/^[a-f0-9]{64}$/);assert.equal((await s.run('POST','invite-accept',{token:'short'})).status,400);assert.equal(s.calls.length,1);});
test('verified identity is mandatory even when bearer header exists',async()=>{const s=setup();s.setAuthError();assert.equal((await s.run('GET','profile')).status,401);assert.equal(s.calls.length,0);});

test('World scores are public but opt-in changes require a verified account',async()=>{const s=setup();assert.equal((await s.run('GET','world-leaderboard',null,{authorization:''})).status,200);assert.deepEqual(s.calls[0],{actor:null,action:'world-leaderboard',data:{date:'2026-12-07',game:'all'}});assert.equal((await s.run('PATCH','world-preference',{enabled:true},{authorization:''})).status,401);assert.equal((await s.run('PATCH','world-preference',{enabled:'true'})).status,400);assert.equal((await s.run('PATCH','world-preference',{enabled:true,user_id:'stranger'})).status,200);assert.equal(s.calls.at(-1).actor,id);assert.deepEqual(s.calls.at(-1).data,{enabled:true});});
test('World validates filters and supplied sessions instead of silently treating them as guests',async()=>{const s=setup();assert.equal((await s.run('GET','world-leaderboard&game=wrong')).status,400);assert.equal((await s.run('GET','world-leaderboard',null,{origin:'https://evil.example'})).status,403);s.setAuthError();assert.equal((await s.run('GET','world-leaderboard')).status,401);assert.equal(s.calls.length,0);});

test('signup saves the explicit Global checkbox for the verified user only',async()=>{const s=setup();for(const choice of [true,false]){assert.equal((await s.run('PATCH','profile',{displayName:'New player',worldVisible:choice,user_id:'stranger'})).status,200);assert.deepEqual(s.calls.at(-1),{actor:id,action:'profile-setup',data:{name:'New player',enabled:choice}});}assert.equal((await s.run('PATCH','profile',{displayName:'Player',worldVisible:'yes'})).status,400);});

test('achievement requests use the verified owner; guests, writes and invalid sessions are denied',async()=>{let actor;const headers={};const backend=()=>({user:async()=>({id}),publish:async()=>{},achievementNotices:async()=>[],achievements:async owner=>{actor=owner;return {wins:2};}});const run=async(method,authorization)=>{let output;const res={setHeader:(k,v)=>headers[k]=v,end:s=>output=JSON.parse(s)};await createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend,catalog:()=>{throw Error('not scheduled');}})({method,url:'/api/social?action=achievements&user_id=stranger',headers:{authorization},body:{user_id:'stranger'}},res);return {status:res.statusCode,output};};assert.equal((await run('GET','')).status,401);assert.equal(actor,undefined);assert.equal((await run('GET','Bearer fixture')).status,200);assert.equal(actor,id);assert.equal(headers['Cache-Control'],'private, no-store');assert.equal((await run('POST','Bearer fixture')).status,404);});

test('only the server can grant achievements; acknowledgments cannot change another account',async()=>{const calls=[];const backend=()=>({user:async()=>({id}),publish:async()=>{},achievements:async()=>({bestStreak:3}),achievementNotices:async(...args)=>{calls.push(args);return ['getting-going'];}});const run=async(method,action,body)=>{let output;const res={setHeader(){},end:s=>output=JSON.parse(s)};await createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend,catalog:()=>{throw Error('not scheduled');}})({method,url:'/api/social?action='+action,headers:{authorization:'Bearer fixture'},body},res);return res.statusCode;};assert.equal(await run('GET','achievements',{earned:['century-club'],user_id:'other'}),200);assert.deepEqual(calls[0],[id,['back-again','getting-going'],[]]);assert.equal(await run('PATCH','achievement-notices',{ids:['getting-going'],earned:['century-club'],user_id:'other'}),200);assert.deepEqual(calls[1],[id,[],['getting-going']]);assert.equal(await run('PATCH','achievement-notices',{ids:['fake-award']}),400);assert.equal(await run('PATCH','achievement-notices',{ids:Array(129).fill('getting-going')}),400);});

test('private activity validates action, period and round and always uses the verified actor',async()=>{
 const s=setup();
 assert.equal((await s.run('POST','achievement-activity',{kind:'leaderboard-check',user_id:'someone-else'})).status,200);
 assert.equal(s.calls.at(-1).actor,id);assert.equal(s.calls.at(-1).data.release,null);
 assert.equal((await s.run('POST','achievement-activity',{kind:'answer-review',game:'nfl',date:'2026-12-07',round:4,user_id:'someone-else'})).status,200);
 assert.deepEqual(s.calls.at(-1),{actor:id,action:'achievement-activity',data:{kind:'answer-review',release:'nfl:2026-12-07',round:4}});
 const validCalls=s.calls.length;
 for(const patch of [{kind:'fake'},{kind:'leaderboard-check',game:'nfl'},{kind:'score-revisit',game:'nfl',date:'2026-12-08'},{kind:'score-revisit',game:'nfl',date:'2026-02-30'},{kind:'answer-review',game:'nfl',date:'2026-12-07',round:5},{kind:'answer-review',game:'nfl',date:'2026-12-07',round:'0'}])assert.equal((await s.run('POST','achievement-activity',patch)).status,400);
 assert.equal((await s.run('POST','achievement-activity',{kind:'leaderboard-check'},{authorization:''})).status,401);
 assert.equal(s.calls.length,validCalls);
});

test('authenticated review identifies the exact server release without accepting a caller-supplied account or date',async()=>{
 const calls=[],day='2026-12-14',releaseId='country:'+day,snapshot={id:releaseId,game:'country',date:day,edition:'RF-reviewed',hash:'frozen-hash'};
 const backend=()=>({user:async()=>({id}),call:async(actor,action,data)=>{calls.push({actor,action,data});return {points:0,roundPoints:[0,0,0,0,0],transcript:{version:2,rounds:[]},acceptedAt:day+'T20:00:00Z'};},snapshot:async key=>{calls.push({snapshot:key});return snapshot;}});
 const handler=createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend,now:()=>new Date(day+'T20:00:00Z')});
 async function run(authorization){let body;const res={setHeader(){},end:x=>body=JSON.parse(x)};await handler({method:'GET',url:'/api/social?action=review&game=country&date=2099-01-01&user_id=stranger',headers:{authorization},body:{user_id:'stranger'}},res);return{status:res.statusCode,body};}
 assert.equal((await run('')).status,401);assert.equal(calls.length,0);const result=await run('Bearer fixture');assert.equal(result.status,200);assert.deepEqual(calls[0],{actor:id,action:'review',data:{release:releaseId}});assert.equal(result.body.releaseId,releaseId);assert.equal(result.body.game,'country');assert.equal(result.body.date,day);assert.equal(result.body.edition,'RF-reviewed');assert.equal(result.body.points,0);assert.equal(result.body.contentHash,'frozen-hash');assert.equal('user_id'in result.body,false);
 snapshot.date='2026-12-15';assert.equal((await run('Bearer fixture')).body.edition,null);
});

test('Global Yesterday is a bounded Pacific-day read and never republishes past games',async()=>{
 for(const [instant,expected]of [['2027-01-01T07:30:00Z','2026-12-30'],['2027-01-01T08:30:00Z','2026-12-31'],['2026-03-09T07:30:00Z','2026-03-08'],['2026-11-02T08:30:00Z','2026-11-01']]){
  const calls=[];let publishes=0;const backend=()=>({publish:async()=>publishes++,worldLeaderboard:async(actor,date,game)=>{calls.push({actor,date,game});return {rows:[]};}});
  const handler=createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend,now:()=>new Date(instant),catalog:()=>({})});
  const run=async day=>{let result;const res={setHeader(){},end:s=>result=JSON.parse(s)};await handler({method:'GET',url:'/api/social?action=world-leaderboard&day='+day,headers:{}},res);return res.statusCode;};
  assert.equal(await run('yesterday'),200);assert.deepEqual(calls[0],{actor:null,date:expected,game:'all'});assert.equal(publishes,0);
  assert.equal(await run('tomorrow'),400);assert.equal(await run('2026-01-01'),400);assert.equal(calls.length,1);
 }
});

test('Friends Last 7 days still resolves published calendars across the whole week',async()=>{
 const published=[];let data;const backend=()=>({user:async()=>({id}),publish:async r=>published.push(r),call:async(actor,action,query)=>{data=query;return {people:[],releases:[],results:[]};}});
 const handler=createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend,now:()=>new Date('2026-12-16T20:00:00Z'),catalog:(game,date)=>({game,date})});
 const res={setHeader(){},end(){}};await handler({method:'GET',url:'/api/social?action=leaderboard&period=week&game=nfl',headers:{authorization:'Bearer fixture'}},res);
 assert.equal(res.statusCode,200);assert.deepEqual(data,{start:'2026-12-10',end:'2026-12-16',game:'nfl'});assert.deepEqual(published.map(r=>r.date),['2026-12-10','2026-12-11','2026-12-12','2026-12-13','2026-12-14','2026-12-15','2026-12-16']);assert.ok(published.every(r=>r.game==='nfl'));
});

test('Global exposes exactly seven previous Pacific days and never republishes any historical release',async()=>{
 const calls=[];let publishes=0;const backend=()=>({publish:async()=>publishes++,worldLeaderboard:async(actor,date,game)=>{calls.push({actor,date,game});return {rows:[]};}});
 const handler=createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend,now:()=>new Date('2027-01-03T08:30:00Z'),catalog:()=>({})});
 const run=async day=>{const res={setHeader(){},end(){}};await handler({method:'GET',url:'/api/social?action=world-leaderboard&game=nfl&day='+day,headers:{}},res);return res.statusCode;};
 for(let n=1;n<=7;n++){assert.equal(await run(String(n)),200);assert.equal(calls.at(-1).date,new Date(Date.parse('2027-01-03T12:00:00Z')-n*86400000).toISOString().slice(0,10));assert.equal(calls.at(-1).game,'nfl');}
 assert.equal(publishes,0);for(const bad of ['8','-1','1.5','07','tomorrow'])assert.equal(await run(bad),400);assert.equal(calls.length,7);
});
