const test=require('node:test');
const assert=require('node:assert/strict');
const {createHandler}=require('../api/social');
const {service}=require('../lib/social/service');
const {release}=require('../lib/social/catalog');
const {definitions}=require('../dist/games');

const date='2026-12-31',viewer='10000000-0000-4000-8000-000000000001';
const expected=Object.fromEntries(definitions.map(({id})=>[id+':'+date,release(id,date).hash]));
const hashes=Object.entries(expected).map(([id,hash])=>({id,hash}));
const rows=[{playerId:'a',rank:1},{playerId:'b',rank:2}];
let project=0;
function setup(t,reply){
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
