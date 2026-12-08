const {PGlite}=require('@electric-sql/pglite');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean,banned_until timestamptz);
 create table auth.sessions(id uuid primary key,user_id uuid references auth.users on delete cascade,not_after timestamptz,created_at timestamptz default now());
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema public,auth to anon,authenticated,service_role;
 grant execute on function auth.uid() to public;`);
 const root=path.resolve(__dirname,'..');
 for(const file of fs.readdirSync(path.join(root,'supabase/migrations')).filter(x=>x.endsWith('.sql')).sort())await db.exec(fs.readFileSync(path.join(root,'supabase/migrations',file),'utf8'));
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
 console.log('PASS: self/revoked invitations, private idempotent imports, no competitive backfill, deletion cascade');
 await db.close();console.log('PASS: clean migration replay, privacy transaction, no fixtures retained, active/wrong/revoked sessions, persistent rate limit, no anonymous RPC grants');
})().catch(error=>{console.error(error);process.exitCode=1;});
