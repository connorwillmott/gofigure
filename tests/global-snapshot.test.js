const test=require('node:test');
const assert=require('node:assert/strict');
const {createHandler}=require('../api/social');
const servicePath=require.resolve('../lib/social/service');
const {release}=require('../lib/social/catalog');
const {definitions}=require('../dist/games');

const date='2026-12-31',viewer='10000000-0000-4000-8000-000000000001';
const expected=Object.fromEntries(definitions.map(({id})=>[id+':'+date,release(id,date).hash]));
const hashes=Object.entries(expected).map(([id,hash])=>({id,hash}));
const rows=[{playerId:'a',rank:1},{playerId:'b',rank:2}];
let project=0;
function setup(t,reply){
 // Each test has a fresh worker. Requests within one test share its limits.
 delete require.cache[servicePath];
 const {service}=require(servicePath);
 const calls=[];
 const env={GOFIGURE_SOCIAL_ENABLED:'true',SUPABASE_URL:'https://board'+(++project)+'.invalid',
   SUPABASE_SECRET_KEY:'fixture',SUPABASE_PUBLISHABLE_KEY:'fixture'};
 t.mock.method(global,'fetch',async(url,init)=>{
  const name=String(url).split('/').pop(),args=JSON.parse(init.body);
  calls.push({name,args});
  return reply(name,args,init.signal);
 });
 const handler=createHandler({env,now:()=>new Date(date+'T12:00Z'),
  backend:()=>({...service(env),user:async()=>({id:viewer})})});
 return {calls,async read(query='',signedIn=false){
  const headers={};
  const res={headers,setHeader:(k,v)=>headers[k]=v,end(body){this.body=JSON.parse(body);}};
  await handler({method:'GET',url:'/api/social?action=world-leaderboard'+query,headers:signedIn?{authorization:'Bearer fixture'}:{}},res);
  return res;
 }};
}

test('Global combines verified releases, fresh ranks and pictures without exposing storage paths',async t=>{
 let count=0;
 const {read,calls}=setup(t,name=>{
  if(name==='gf_global_board_snapshot')return Response.json({board:{rows,totalPlayers:++count},
   pictures:{a:{kind:'preset',id:'lucky-duck'},b:{kind:'photo',path:'secret/unsigned.jpg'}}});
  if(name==='gf_players')return Response.json([{playerId:'b',cachedXp:301},{playerId:'a',cachedXp:90}]);
  return Response.json({message:'signing unavailable'},{status:400});
 });
 const guest=await read();
 assert.equal(guest.statusCode,200);
 assert.deepEqual(calls[0].args,{p_actor:null,p_date:date,p_game:'all',p_expected:expected});
 assert.equal(guest.body.rows[0].avatar.id,'lucky-duck');
 assert.deepEqual(guest.body.rows[1].avatar,{kind:'initials'});
 assert.match(guest.headers['Cache-Control'],/^public,/);
 assert.match(guest.headers['Server-Timing'],/^setup;dur=[\d.]+, snapshot;dur=[\d.]+, standard;dur=[\d.]+, profiles;dur=[\d.]+$/);
 const member=await read('&game=nfl',true);
 assert.equal(member.body.totalPlayers,2);
 assert.deepEqual(member.body.rows.map(r=>r.experience.xp),[90,301]);
 assert.equal(member.headers['Cache-Control'],'private, no-store');
 const snapshots=calls.filter(c=>c.name==='gf_global_board_snapshot');
 assert.deepEqual(snapshots[1].args,{p_actor:viewer,p_date:date,p_game:'nfl',p_expected:{['nfl:'+date]:expected['nfl:'+date]}});
 assert.doesNotMatch(JSON.stringify([guest.body,member.body]),/secret|unsigned|pictures|p_expected/);
 assert(!calls.some(c=>c.name==='gf_player_avatars'||c.name==='gf_publish_release'));
});

test('a changed snapshot after a successful load must recheck the game before showing scores',async t=>{
 let restored=false;
 const {read,calls}=setup(t,name=>{
  if(name==='gf_global_board_snapshot')return Response.json(restored?null:{board:{rows},pictures:{}});
  if(name==='gf_published_week')return Response.json(hashes.slice(1));
  return Response.json({message:'release_conflict'},{status:400});
 });
 assert.equal((await read()).statusCode,200);
 restored=true;
 assert.equal((await read()).statusCode,409);
 assert.deepEqual(calls.map(c=>c.name),['gf_global_board_snapshot','gf_global_board_snapshot','gf_published_week','gf_publish_release']);
 assert.equal(calls.at(-1).args.p_data.id,hashes[0].id);
});

test('old schemas still read rankings and prior days skip publication and the new RPC',async t=>{
 const {read,calls}=setup(t,name=>{
  if(name==='gf_global_board_snapshot')return Response.json({message:'not installed'},{status:404});
  if(name==='gf_published_week')return Response.json(hashes);
  if(name==='gf_world_leaderboard')return Response.json({rows});
  return Response.json({});
 });
 for(const query of ['','&day=7'])assert.equal((await read(query)).body.rows.length,2);
 assert.deepEqual(calls.map(c=>c.name),['gf_global_board_snapshot','gf_published_week','gf_world_leaderboard','gf_player_avatars','gf_world_leaderboard','gf_player_avatars']);
});

test('XP and avatars start together and fail independently on the standard path',async()=>{
 for(const fail of ['avatars','xp']){
  const started=[];
  let finish;
  const gate=new Promise(resolve=>finish=resolve);
  const api={user:async()=>({id:viewer}),worldLeaderboard:async()=>({rows}),
   async players(){started.push('xp');await gate;if(fail==='xp')throw Error();return [{playerId:'b',cachedXp:175}];},
   async avatars(){started.push('avatars');await gate;if(fail==='avatars')throw Error();return {a:{kind:'preset',id:'good-egg'}};}};
  const handler=createHandler({env:{GOFIGURE_SOCIAL_ENABLED:'true'},backend:()=>api});
  const res={setHeader(){},end(body){this.body=JSON.parse(body);}};
  const done=handler({method:'GET',url:'/api/social?action=world-leaderboard&day=1',headers:{authorization:'Bearer fixture'}},res);
  await new Promise(resolve=>setImmediate(resolve));
  finish();
  assert.deepEqual(started,['xp','avatars']);
  await done;
  assert.equal(res.body.rows[0].avatar?.id,fail==='xp'?'good-egg':undefined);
  assert.equal(res.body.rows[1].experience?.xp,fail==='avatars'?175:undefined);
 }
});

const flush=()=>new Promise(resolve=>setImmediate(resolve));
function hold(signal){
 return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
}
const snapshot=()=>Response.json({board:{rows},pictures:{}});
function clock(t){
 t.mock.timers.enable({apis:['setTimeout']});
 return async ms=>{await flush();t.mock.timers.tick(ms);await flush();};
}

test('one slow read gets an identical backup, aborts the loser and respects the worker cooldown',async t=>{
 const tick=clock(t),signals=[];
 const {read,calls}=setup(t,(name,args,signal)=>{
  if(name==='gf_players')return Response.json([]);
  if(name==='gf_world_leaderboard')return Response.json({rows});
  if(name==='gf_player_avatars')return Response.json({});
  signals.push(signal);
  if(signals.length===2)return snapshot();
  return hold(signal);
 });
 const member=read('&game=nfl',true);
 await tick(849);
 assert.equal(calls.length,1);
 await tick(1);
 const res=await member;
 assert.equal(res.statusCode,200);
 assert.equal(res.headers['Cache-Control'],'private, no-store');
 assert.match(res.headers['Server-Timing'],/snapshot_path;desc="backup"/);
 assert.equal(signals[0].aborted,true);
 assert.deepEqual(calls[0],calls[1]);
 assert.equal(calls[1].args.p_actor,viewer);
 assert.equal(calls[1].args.p_game,'nfl');
 assert.deepEqual(calls.map(c=>c.name),['gf_global_board_snapshot','gf_global_board_snapshot','gf_players']);
 const next=read('&game=nfl');
 await tick(850);
 assert.equal(calls.length,4);
 assert.equal(calls[3].args.p_actor,null);
 // The verified warm fallback still starts at 1.5s.
 await tick(650);
 assert.equal(calls[4].name,'gf_world_leaderboard');
 assert.equal(calls[4].args.p_actor,null);
 assert.equal((await next).statusCode,200);
 assert.equal(signals[2].aborted,true);
});

test('a late snapshot wins after 1.5 seconds and cancels the slower ranking request',async t=>{
 const tick=clock(t),primary=Promise.withResolvers();
 let warm=true,standardSignal;
 const {read,calls}=setup(t,(name,args,signal)=>{
  if(warm)return snapshot();
  if(name==='gf_world_leaderboard'){standardSignal=signal;return hold(signal);}
  if(!primary.started){primary.started=true;return primary.promise;}
  return Response.json({message:'transient'},{status:503});
 });
 await read();
 warm=false;
 const waiting=read();
 await tick(850);
 await tick(650);
 assert.equal(standardSignal.aborted,false);
 primary.resolve(snapshot());
 const res=await waiting;
 assert.equal(res.statusCode,200);
 assert.match(res.headers['Server-Timing'],/snapshot_path;desc="primary"/);
 assert(standardSignal.aborted);
 assert.equal(calls.length,4);
});

test('a cold stall starts verification on time and never races a publication or scores past a conflict',async t=>{
 const tick=clock(t),signals=[];
 const {read,calls}=setup(t,(name,args,signal)=>{
  if(name==='gf_global_board_snapshot'){signals.push(signal);return hold(signal);}
  if(name==='gf_published_week')return Response.json(hashes.slice(1));
  return Response.json({message:'release_conflict'},{status:409});
 });
 const waiting=read();
 await tick(850);
 await tick(649);
 assert.equal(calls.length,2);
 await tick(1);
 assert.equal((await waiting).statusCode,409);
 assert(signals.every(s=>s.aborted));
 assert.deepEqual(calls.map(c=>c.name),['gf_global_board_snapshot','gf_global_board_snapshot','gf_published_week','gf_publish_release']);
});

test('a backup reporting a missing release invalidates warmed hashes before accepting a board',async t=>{
 const tick=clock(t);
 let count=0;
 const {read,calls}=setup(t,(name,args,signal)=>{
  if(name==='gf_global_board_snapshot'){
   count++;
   if(count===1)return snapshot();
   if(count===2)return hold(signal);
   return Response.json(null);
  }
  if(name==='gf_published_week')return Response.json(hashes.slice(1));
  return Response.json({message:'release_conflict'},{status:409});
 });
 await read();
 const waiting=read();
 await tick(850);
 assert.equal((await waiting).statusCode,409);
 assert.deepEqual(calls.slice(-2).map(c=>c.name),['gf_published_week','gf_publish_release']);
});

test('failed warm reads return a single 503 without retrying the standard path',async t=>{
 const tick=clock(t),failed=Promise.withResolvers();
 let warm=true;
 const {read,calls}=setup(t,(name,args,signal)=>{
  if(warm)return snapshot();
  if(name==='gf_world_leaderboard')return Response.json({message:'down'},{status:503});
  return failed.promise.then(()=>Response.json({message:'down'},{status:503}));
 });
 await read();
 warm=false;
 const waiting=read();
 await tick(850);
 await tick(650);
 failed.resolve();
 assert.equal((await waiting).statusCode,503);
 assert.equal(calls.filter(c=>c.name==='gf_world_leaderboard').length,1);
});
