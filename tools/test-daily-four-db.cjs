// Runs only in disposable PGlite. The fixture clock replaces now() expressions in
// every migration, including the older achievement finalizer. Production SQL
// and hosted databases are never changed.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const db=new PGlite();await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean,banned_until timestamptz,created_at timestamptz default now());create table auth.sessions(id uuid primary key,user_id uuid references auth.users on delete cascade,not_after timestamptz,created_at timestamptz default now());create function auth.uid()returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema public,auth to anon,authenticated,service_role;grant execute on function auth.uid() to public;`);
 for(const f of fs.readdirSync(path.join(root,'supabase/migrations')).filter(f=>f.endsWith('.sql')).sort()){
  const raw=fs.readFileSync(path.join(root,'supabase/migrations',f),'utf8');await db.exec(raw.replaceAll("(now() at time zone 'America/Los_Angeles')::date","date '2026-12-14'"));
 }
 const ids=['10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002'];
 for(const [i,id]of ids.entries()){await db.query('insert into auth.users(id,email,email_confirmed_at,is_anonymous)values($1,$2,now(),false)',[id,`fixture${i}@example.invalid`]);await db.query('insert into public.gf_profiles(user_id,display_name,name_chosen,world_visible)values($1,$2,true,true)',[id,'Fixture '+i]);}
 const kinds=['country','pop','history','nature','nfl','mlb'];
 for(const date of ['2026-12-13','2026-12-14'])for(const game of kinds.filter(g=>date==='2026-12-14'||!['history','nature'].includes(g))){await db.query("select public.gf_publish_release($1)",[JSON.stringify({id:game+':'+date,game,date,edition:'fixture-'+game,hash:'a'.repeat(64),payload:{}})]);}
 const rpc=async(actor,date,games=null)=>(await db.query('select public.gf_daily_selection($1,$2,$3) as v',[actor,date,games])).rows[0].v;
 const legacy=await rpc(ids[0],'2026-12-13');assert.equal(legacy.legacy,true);assert.deepEqual(legacy.games,['country','pop','nfl','mlb']);
 assert.equal((await rpc(ids[0],'2026-12-14')).locked,false);
 for(const bad of [['country','country','nfl','mlb'],['country','pop','nfl'],['country','pop','nfl','bad']])await assert.rejects(()=>rpc(ids[0],'2026-12-14',bad),/invalid_selection/);
 await assert.rejects(()=>rpc(ids[0],'2026-12-15',kinds.slice(0,4)),/invalid_selection_date/);
 const picks=['country','pop','history','nature'],locked=await rpc(ids[0],'2026-12-14',picks);assert.equal(locked.locked,true);assert.deepEqual([...locked.games].sort(),[...picks].sort());
 assert.equal((await rpc(ids[0],'2026-12-14',[...picks].reverse())).conflict,false);
 const competing=await Promise.all([rpc(ids[0],'2026-12-14',['country','pop','nfl','mlb']),rpc(ids[0],'2026-12-14',['history','nature','nfl','mlb'])]);for(const p of competing){assert.equal(p.conflict,true);assert.deepEqual(p.games,locked.games);}
 assert.equal((await rpc(ids[1],'2026-12-14')).locked,false);await assert.rejects(()=>db.query("select public.gf_social($1,'result',$2)",[ids[1],JSON.stringify({release:'country:2026-12-14',roundPoints:[2,2,2,4,5],hash:'d'.repeat(64),transcript:{}})]),/selection_required/);await rpc(ids[1],'2026-12-14',['country','pop','nfl','mlb']);
 const result=async(actor,game,score)=>{const full=score===15,roundPoints=full?[2,2,2,4,5]:[1,2,2,4,5];return(await db.query("select public.gf_social($1,'result',$2) as v",[actor,JSON.stringify({release:game+':2026-12-14',roundPoints,hash:actor===ids[0]?'b'.repeat(64):'c'.repeat(64),transcript:{fixture:true}})])).rows[0].v;};
 for(const game of kinds){const one=await result(ids[0],game,15);assert.equal(one.competitive,picks.includes(game));assert.equal(one.forFun,!picks.includes(game));await result(ids[1],game,14);}
 assert.equal((await result(ids[0],'history',15)).status,'existing');
 const stored=(await db.query('select competitive from public.gf_results where user_id=$1 order by release_id',[ids[0]])).rows;assert.equal(stored.filter(r=>r.competitive).length,4);
 // Even the service-role insert/update trigger derives eligibility; caller flags cannot change it.
 await assert.rejects(()=>db.query("update public.gf_results set competitive=true where user_id=$1 and release_id='mlb:2026-12-14'",[ids[0]]),/result_immutable/);assert.equal((await db.query("select competitive from public.gf_results where user_id=$1 and release_id='mlb:2026-12-14'",[ids[0]])).rows[0].competitive,false);
 await assert.rejects(()=>db.query("update public.gf_results set competitive=false where user_id=$1 and release_id='history:2026-12-14'",[ids[0]]),/result_immutable/);assert.equal((await db.query("select competitive from public.gf_results where user_id=$1 and release_id='history:2026-12-14'",[ids[0]])).rows[0].competitive,true);
 const world=(await db.query("select public.gf_world_leaderboard($1,'2026-12-14','all') as v",[ids[0]])).rows[0].v;assert.equal(world.possible,60);assert.equal(world.available,4);assert.deepEqual(world.rows.map(r=>r.points),[60,56]);assert.deepEqual(world.rows.map(r=>r.played),[4,4]);
 const specific=(await db.query("select public.gf_world_leaderboard($1,'2026-12-14','history') as v",[ids[0]])).rows[0].v;assert.equal(specific.possible,15);assert.equal(specific.rows.length,1);
 const history=(await db.query("select public.gf_social($1,'history_page','{}') as v",[ids[0]])).rows[0].v;assert.equal(history.length,6);assert.equal(history.filter(x=>x.forFun).length,2);
 const stats=(await db.query('select public.gf_achievement_stats($1) as v',[ids[0]])).rows[0].v;assert.equal(stats.completedGames,6);assert.equal(stats.perfectGames,6);assert.equal(stats.totalPoints,90);assert.equal(stats.fullDays,1);assert.equal(stats.cleanSweeps,1);assert.equal(stats.extraGames,2);assert.equal(stats.allGamesDays,1);
 assert.equal((await db.query("select finalized from gf_private.achievement_days where day='2026-12-14'")).rows[0].finalized,false,'The fixture day must remain open; finalization uses the same pinned Pacific date as scoring');
 const placements=(await db.query('select points,played from gf_private.achievement_entries where user_id=$1',[ids[0]])).rows[0];assert.deepEqual(placements,{points:60,played:4});assert.equal((await db.query("select available from gf_private.achievement_days where day='2026-12-14'")).rows[0].available,4);
 // No direct browser role gets table or function access, even with a claimed user id.
 for(const role of ['anon','authenticated']){assert.equal((await db.query("select has_table_privilege($1,'gf_private.daily_selections','INSERT') as ok",[role])).rows[0].ok,false);assert.equal((await db.query("select has_function_privilege($1,'public.gf_daily_selection(uuid,date,text[])','EXECUTE') as ok",[role])).rows[0].ok,false);}
 // All six personal results survive; only four are offered to Friends aggregate scoring.
 await db.query('insert into public.gf_friendships(user_low,user_high)values($1,$2)',ids);
 const raw=(await db.query("select public.gf_social($1,'leaderboard','{\"start\":\"2026-12-14\",\"end\":\"2026-12-14\",\"game\":\"all\"}') as v",[ids[0]])).rows[0].v;
 const built=require('../lib/leaderboard').build({...raw,start:'2026-12-14',end:'2026-12-14'});assert.equal(built.possible,60);assert.equal(built.available,4);assert.deepEqual(built.rows.map(r=>r.points),[60,56]);
 await db.query('delete from auth.users where id=any($1::uuid[])',[ids]);assert.equal((await db.query('select count(*)::int as n from gf_private.daily_selections')).rows[0].n,0);
 // Late calendar expansion preserves accepted original-game results.
 await db.query('insert into auth.users(id,email,email_confirmed_at,is_anonymous)values($1,$2,now(),false)',[ids[0],'late-fixture@example.invalid']);await db.query("insert into public.gf_profiles(user_id,display_name,name_chosen,world_visible)values($1,'Late fixture',true,true)",[ids[0]]);
 await db.exec("update public.gf_daily_releases set published=false where release_date='2026-12-14' and game_id in ('history','nature')");
 const implicit=await rpc(ids[0],'2026-12-14');assert.equal(implicit.implicit,true);await result(ids[0],'country',15);
 await db.exec("update public.gf_daily_releases set published=true where release_date='2026-12-14' and game_id in ('history','nature')");
 const adopted=await rpc(ids[0],'2026-12-14');assert.equal(adopted.locked,true);assert.deepEqual(adopted.games,['country','mlb','nfl','pop']);assert.equal((await result(ids[0],'history',15)).forFun,true);
 await db.query('delete from auth.users where id=$1',[ids[0]]);
 await db.close();console.log('PASS: launch-clock migration replay, legacy day, lock/retry/converging conflicts, availability, six saved games/four counted, forced eligibility,60-point Global/Friends caps, private history/XP, selected-four achievements and direct-browser denial. No hosted writes.');
})().catch(e=>{console.error(e);process.exitCode=1});
