const {PGlite}=require('@electric-sql/pglite');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean,banned_until timestamptz,created_at timestamptz default now());
 create table auth.sessions(id uuid primary key,user_id uuid references auth.users on delete cascade,not_after timestamptz,created_at timestamptz default now());
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema public,auth to anon,authenticated,service_role;
 grant execute on function auth.uid() to public;`);
 const root=path.resolve(__dirname,'..');
 for(const file of fs.readdirSync(path.join(root,'supabase/migrations')).filter(x=>x.endsWith('.sql')).sort()){
  const referralMigration=file.endsWith('_referral_and_activity_achievements.sql');
  const publicVisibilityMigration=file.endsWith('_public_earned_achievements.sql');
  if(publicVisibilityMigration)await db.exec("insert into auth.users(id,email,email_confirmed_at,is_anonymous) values('89000000-0000-4000-8000-000000000001','visibility-fixture@example.invalid',now(),false);insert into public.gf_profiles(user_id,display_name,name_chosen,share_achievements) values('89000000-0000-4000-8000-000000000001','Visibility fixture',true,false);");
  if(referralMigration)await db.exec(`
   insert into auth.users(id,email,email_confirmed_at,is_anonymous,created_at)
   select ('81000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'legacy'||n||'@example.invalid',now()-interval '1 hour',false,
    now()-case when n=3 then interval '1 hour' else interval '10 days' end from generate_series(1,4)n;
   insert into public.gf_profiles(user_id,display_name) select id,'Historical fixture' from auth.users;
   insert into gf_private.invites(token_hash,inviter,created_at,expires_at) values
    (repeat('9',64),'81000000-0000-4000-8000-000000000001',now()-interval '2 hours',now()+interval '1 day'),
    (repeat('8',64),'81000000-0000-4000-8000-000000000002',now()-interval '2 hours',now()+interval '1 day');
   insert into gf_private.invite_redemptions(token_hash,user_id,redeemed_at) values
    (repeat('8',64),'81000000-0000-4000-8000-000000000003',now()-interval '10 minutes'),
    (repeat('9',64),'81000000-0000-4000-8000-000000000003',now()-interval '20 minutes'),
    (repeat('9',64),'81000000-0000-4000-8000-000000000004',now()-interval '20 minutes');
  `);
  await db.exec(fs.readFileSync(path.join(root,'supabase/migrations',file),'utf8'));
  if(publicVisibilityMigration){
   assert.equal((await db.query("select share_achievements from public.gf_profiles where user_id='89000000-0000-4000-8000-000000000001'")).rows[0].share_achievements,true);
   await db.exec("insert into auth.users(id,email,email_confirmed_at,is_anonymous) values('89000000-0000-4000-8000-000000000002','new-visibility-fixture@example.invalid',now(),false);insert into public.gf_profiles(user_id,display_name,name_chosen) values('89000000-0000-4000-8000-000000000002','New fixture',true);");
   assert.equal((await db.query("select share_achievements from public.gf_profiles where user_id='89000000-0000-4000-8000-000000000002'")).rows[0].share_achievements,true);
   await db.exec("select public.gf_players('89000000-0000-4000-8000-000000000002','settings','{\"sharing\":false}');select public.gf_social('89000000-0000-4000-8000-000000000002','profile');");
   assert.equal((await db.query("select share_achievements from public.gf_profiles where user_id='89000000-0000-4000-8000-000000000002'")).rows[0].share_achievements,false);
   await db.exec("delete from auth.users where id::text like '89000000-%'");
   console.log('PASS: local public-badge migration updates existing defaults, new profiles share earned badges, and an explicit opt-out remains off');
  }
  if(referralMigration){
   const credited=(await db.query('select referred,inviter from gf_private.referrals')).rows;
   assert.deepEqual(credited,[{referred:'81000000-0000-4000-8000-000000000003',inviter:'81000000-0000-4000-8000-000000000001'}]);
   await db.exec("delete from auth.users where id::text like '81000000-%'");
   console.log('PASS: real migration backfills first qualifying historical inviter once and excludes pre-existing accounts');
  }
 }
 const result=await db.exec(fs.readFileSync(path.join(root,'supabase/tests/friends.sql'),'utf8'));console.log(result.at(-1).rows);
 assert.equal((await db.query('select count(*)::integer as n from auth.users')).rows[0].n,0);
 await db.exec(`begin;
 insert into auth.users values('10000000-0000-4000-8000-000000000001','fixture@example.invalid',now(),false,null);
 insert into auth.sessions(id,user_id,not_after) values('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',null);
 set local role service_role;
 do $$begin
 if not public.gf_session_active('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001') then raise exception 'valid session denied';end if;
 if public.gf_session_active('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001') then raise exception 'wrong owner accepted';end if;
 for i in 1..120 loop if not public.gf_rate_limit('10000000-0000-4000-8000-000000000001') then raise exception 'early limit';end if;end loop;
 if public.gf_rate_limit('10000000-0000-4000-8000-000000000001') then raise exception 'rate limit missing';end if;
 end$$;
 reset role;delete from auth.sessions;
 set local role service_role;
 do $$begin if public.gf_session_active('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001') then raise exception 'revoked session accepted';end if;end$$;
 reset role;rollback;`);
 const exposed=(await db.query("select count(*)::integer as n from pg_proc p join pg_namespace n on p.pronamespace=n.oid where n.nspname in ('public','gf_private') and p.proname like 'gf_%' and has_function_privilege('anon',p.oid,'EXECUTE')")).rows[0].n;assert.equal(exposed,0);

 await db.exec(`begin;
 insert into auth.users values('10000000-0000-4000-8000-000000000001','a@example.invalid',now(),false,null),('10000000-0000-4000-8000-000000000002','b@example.invalid',now(),false,null);
 set local role service_role;
 select public.gf_social('10000000-0000-4000-8000-000000000001','profile');
 select public.gf_social('10000000-0000-4000-8000-000000000002','profile');
 select public.gf_social('10000000-0000-4000-8000-000000000001','invite_create',jsonb_build_object('hash',repeat('f',64)));
 do $$begin
 begin perform public.gf_social('10000000-0000-4000-8000-000000000001','invite_accept',jsonb_build_object('hash',repeat('f',64)));raise exception 'self accepted';exception when raise_exception then if sqlerrm<>'self_invite' then raise;end if;end;
 end$$;
 update gf_private.invites set revoked_at=now() where token_hash=repeat('f',64);
 do $$begin
 begin perform public.gf_social('10000000-0000-4000-8000-000000000002','invite_accept',jsonb_build_object('hash',repeat('f',64)));raise exception 'revoked accepted';exception when raise_exception then if sqlerrm<>'invite_unavailable' then raise;end if;end;
 end$$;
 select public.gf_social('10000000-0000-4000-8000-000000000001','import','{"records":[{"game":"country","edition":"RF-001","score":12}]}');
 select public.gf_social('10000000-0000-4000-8000-000000000001','import','{"records":[{"game":"country","edition":"RF-001","score":12}]}');
 do $$begin
 if (select count(*) from gf_private.personal_imports)<>1 or exists(select 1 from public.gf_results) then raise exception 'imports changed competition';end if;
 end$$;
 reset role;
 delete from auth.users where id='10000000-0000-4000-8000-000000000001';
 do $$begin if exists(select 1 from gf_private.personal_imports) or exists(select 1 from gf_private.invites) then raise exception 'deletion cascade';end if;end$$;
 rollback;`);
 const achievements=await db.exec(fs.readFileSync(path.join(root,'supabase/tests/achievements.sql'),'utf8'));console.log(achievements.at(-1).rows);
 const signup=await db.exec(fs.readFileSync(path.join(root,'supabase/tests/global-signup.sql'),'utf8'));console.log(signup.at(-1).rows);
 const world=await db.exec(fs.readFileSync(path.join(root,'supabase/tests/world-leaderboard.sql'),'utf8'));console.log(world.at(-1).rows);
 const reusable=await db.exec(fs.readFileSync(path.join(root,'supabase/tests/friends-reusable.sql'),'utf8'));console.log(reusable.at(-1).rows);
 const referralActivity=await db.exec(fs.readFileSync(path.join(root,'supabase/tests/referral-activity.sql'),'utf8'));console.log(referralActivity.at(-1).rows);
 const firstDay=await db.exec(fs.readFileSync(path.join(root,'supabase/tests/first-day-achievements.sql'),'utf8'));console.log(firstDay.at(-1).rows);
 const network=await db.exec(fs.readFileSync(path.join(root,'supabase/tests/player-network.sql'),'utf8'));console.log(network.at(-1).rows);
 await require('./test-player-lookups.cjs')(db);
 console.log('PASS: self/revoked invitations, private idempotent imports, no competitive backfill, deletion cascade');
 await db.close();console.log('PASS: clean migration replay, privacy transaction, no fixtures retained, active/wrong/revoked sessions, persistent rate limit, no anonymous RPC grants');
})().catch(error=>{console.error(error);process.exitCode=1;});
