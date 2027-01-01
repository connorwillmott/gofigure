// Disposable PostgreSQL replay. Never connects to the hosted project.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean,banned_until timestamptz,created_at timestamptz default now());create table auth.sessions(id uuid primary key,user_id uuid references auth.users on delete cascade,not_after timestamptz,created_at timestamptz default now());create function auth.uid()returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema public,auth to anon,authenticated,service_role;`);
const root=path.resolve(__dirname,'..'),today='2026-12-16',yesterday='2026-12-15',a='90000000-0000-4000-8000-000000000001',b='90000000-0000-4000-8000-000000000002';
for(const f of fs.readdirSync(path.join(root,'supabase/migrations')).filter(f=>f.endsWith('.sql')).sort())await db.exec(fs.readFileSync(path.join(root,'supabase/migrations',f),'utf8').replaceAll("(now() at time zone 'America/Los_Angeles')::date","date '2026-12-16'"));
for(const [id,name]of [[a,'Alex'],[b,'Sam']]){await db.query('insert into auth.users(id,email,email_confirmed_at,is_anonymous)values($1,$2,now(),false)',[id,id+'@example.invalid']);await db.query('insert into public.gf_profiles(user_id,display_name,name_chosen,world_visible)values($1,$2,true,true)',[id,name]);}
for(const date of [today,yesterday])for(const game of ['country','pop','history','nature','nfl','mlb'])await db.query("insert into public.gf_daily_releases(id,game_id,release_date,edition,content_hash,scoring_version,published)values($1,$2,$3,'fixture',repeat('a',64),2,true)",[game+':'+date,game,date]);
for(const actor of [a,b])for(const date of [today,yesterday])await db.query('insert into gf_private.daily_selections(user_id,play_date,games)values($1,$2,$3)',[actor,date,['country','pop','nfl','mlb']]);
const result=async(actor,game,date,points,competitive=true)=>{const parts=[0,0,0,0,0];for(let i=4;i>=0;i--){parts[i]=Math.min([2,2,2,4,5][i],points);points-=parts[i];}await db.query("insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash,competitive)values($1,$2,$3,$4,repeat('b',64),$5)",[actor,game+':'+date,parts.reduce((s,n)=>s+n,0),parts,competitive]);};
await result(a,'nfl',yesterday,12);await result(a,'country',yesterday,0);await result(a,'nature',yesterday,15,false);await result(b,'nfl',yesterday,12);await result(a,'nfl',today,5);
const board=async(actor,date,game='all')=>(await db.query('select public.gf_world_leaderboard($1,$2,$3) as v',[actor,date,game])).rows[0].v;
const expected=Object.fromEntries(['country','pop','history','nature','nfl','mlb'].map(game=>[game+':'+today,'a'.repeat(64)]));
const snapshot=async(actor,hashes=expected,game='all')=>db.transaction(async tx=>{
 await tx.exec('set local role service_role');
 return (await tx.query('select public.gf_global_board_snapshot($1,$2,$3,$4) as v',[actor,today,game,JSON.stringify(hashes)])).rows[0].v;
});
assert.equal(await snapshot(null),null,'no snapshots yet');
await db.exec("insert into gf_private.release_snapshots(release_id,payload) select id,'{}' from public.gf_daily_releases");
assert.equal(await snapshot(a,{...expected,['pop:'+today]:'b'.repeat(64)}),null);
assert.equal(await snapshot(null,{}),null);
await db.query('update public.gf_daily_releases set published=false where id=$1',['pop:'+today]);
assert.equal(await snapshot(a),null);
await db.query('update public.gf_daily_releases set published=true where id=$1',['pop:'+today]);
for(const viewer of [null,a,b]){
 const result=await snapshot(viewer);
 assert.deepEqual(result.board,await board(viewer,today));
 assert.deepEqual(result.pictures,{[result.board.rows[0].playerId]:{kind:'initials'}});
 assert.deepEqual((await snapshot(viewer,{['nfl:'+today]:'a'.repeat(64)},'nfl')).board,await board(viewer,today,'nfl'));
}
for(const role of ['anon','authenticated','service_role']){
 const {rows:[acl]}=await db.query("select prosecdef,provolatile,proconfig,has_function_privilege($1,oid,'execute') as ok from pg_proc where oid='public.gf_global_board_snapshot(uuid,date,text,jsonb)'::regprocedure",[role]);
 assert.deepEqual(acl,{prosecdef:false,provolatile:'s',proconfig:['search_path=""'],ok:role==='service_role'});
}
let past=await board(a,yesterday);assert.equal(past.start,yesterday);assert.equal(past.available,4);assert.equal(past.possible,60);assert.equal(past.rows.find(r=>r.isYou).points,12);assert.deepEqual(past.rows.map(r=>r.rank),[1,1]);assert.deepEqual(past.rows.find(r=>r.isYou).games,[{game:'country',points:0,played:1,possible:15},{game:'nfl',points:12,played:1,possible:15}]);assert.equal((await board(a,today)).rows[0].points,5);assert.equal((await board(a,yesterday,'nfl')).possible,15);
for(let n=2;n<=7;n++){const date=new Date(Date.parse(today+'T12:00:00Z')-n*86400000).toISOString().slice(0,10),data=await board(a,date);assert.equal(data.start,date);assert.equal(data.rows.length,0);}
for(const date of ['2026-12-08','2026-12-17'])await assert.rejects(board(a,date),/invalid_filter/);
await db.query('update public.gf_profiles set world_visible=false where user_id=$1',[b]);assert.equal((await board(null,yesterday)).rows.length,1);await db.query('update public.gf_profiles set world_visible=true where user_id=$1',[b]);await db.query('insert into public.gf_blocks(blocker,blocked)values($1,$2)',[a,b]);assert.equal((await board(a,yesterday)).rows.length,1);assert.equal((await board(null,yesterday)).rows.length,2);
for(const role of ['anon','authenticated'])assert.equal((await db.query("select has_function_privilege($1,'public.gf_world_leaderboard(uuid,date,text)','EXECUTE') as ok",[role])).rows[0].ok,false);
assert.equal((await db.query("select prosecdef from pg_proc where oid='public.gf_world_leaderboard(uuid,date,text)'::regprocedure")).rows[0].prosecdef,false);
await result(b,'pop',today,14);
assert.deepEqual((await snapshot(a)).board,await board(a,today));
assert.equal(Object.keys((await snapshot(a)).pictures).length,1);
assert.equal(Object.keys((await snapshot(null)).pictures).length,2);
await db.query('update public.gf_profiles set world_visible=false where user_id=$1',[a]);
assert.deepEqual((await snapshot(null)).board,await board(null,today));
assert.deepEqual((await snapshot(a)).board.rows,[]);
assert.equal((await snapshot(a)).pictures,null);
assert.doesNotMatch(JSON.stringify(past),/example.invalid|user_id|transcript|access_token/);await db.close();console.log('PASS: Today + seven prior days, ties, selected-game totals, competitive-only breakdowns, zero scores, date bounds, opt-outs, blocks and service-only invoker security');
})().catch(e=>{console.error(e);process.exitCode=1;});
