begin;
-- Synthetic identities exist only inside this transaction; no email is sent.
insert into auth.users(id,email,email_confirmed_at,is_anonymous) values
 ('10000000-0000-4000-8000-000000000001','a@example.invalid',now(),false),
 ('10000000-0000-4000-8000-000000000002','b@example.invalid',now(),false),
 ('10000000-0000-4000-8000-000000000003','c@example.invalid',now(),false);
set local role service_role;
select public.gf_social('10000000-0000-4000-8000-000000000001','profile','{"displayName":"A"}');
select public.gf_social('10000000-0000-4000-8000-000000000002','profile','{"displayName":"B"}');
select public.gf_social('10000000-0000-4000-8000-000000000003','profile','{"displayName":"C"}');
do $$begin
 if (select count(*) from public.gf_profiles)<>3 then raise exception 'profile setup failed';end if;
end$$;
select public.gf_social('10000000-0000-4000-8000-000000000001','invite_create',jsonb_build_object('hash',repeat('a',64)));
select public.gf_social('10000000-0000-4000-8000-000000000002','invite_accept',jsonb_build_object('hash',repeat('a',64)));
select public.gf_social('10000000-0000-4000-8000-000000000002','invite_accept',jsonb_build_object('hash',repeat('a',64)));
do $$begin
 if (select count(*) from public.gf_friendships)<>1 then raise exception 'duplicate acceptance';end if;
 begin
  perform public.gf_social('10000000-0000-4000-8000-000000000003','invite_accept',jsonb_build_object('hash',repeat('a',64)));
  raise exception 'single use failed';
 exception when raise_exception then if sqlerrm<>'invite_unavailable' then raise;end if;end;
end$$;
insert into public.gf_daily_releases(id,game_id,release_date,edition,content_hash,scoring_version,published)
 values('test:today','country',(now() at time zone 'America/Los_Angeles')::date,'TEST',repeat('d',64),2,true);
select public.gf_social('10000000-0000-4000-8000-000000000001','result',jsonb_build_object('release','test:today','roundPoints','[0,0,0,0,0]'::jsonb,'hash',repeat('c',64),'transcript','{}'::jsonb));
select public.gf_social('10000000-0000-4000-8000-000000000001','result',jsonb_build_object('release','test:today','roundPoints','[0,0,0,0,0]'::jsonb,'hash',repeat('c',64),'transcript','{}'::jsonb));
do $$declare board jsonb;begin
 board:=public.gf_social('10000000-0000-4000-8000-000000000002','leaderboard',jsonb_build_object('start',(now() at time zone 'America/Los_Angeles')::date,'end',(now() at time zone 'America/Los_Angeles')::date));
 if jsonb_array_length(board->'people')<>2 or jsonb_array_length(board->'results')<>1 then raise exception 'friend scope';end if;
 begin
  perform public.gf_social('10000000-0000-4000-8000-000000000001','result',jsonb_build_object('release','test:today','roundPoints','[2,2,2,4,5]'::jsonb,'hash',repeat('b',64),'transcript','{}'::jsonb));
  raise exception 'overwrite accepted';
 exception when raise_exception then if sqlerrm<>'result_conflict' then raise;end if;end;
end$$;
select public.gf_social('10000000-0000-4000-8000-000000000002','block','{"id":"10000000-0000-4000-8000-000000000001"}');
do $$declare board jsonb;begin
 board:=public.gf_social('10000000-0000-4000-8000-000000000002','leaderboard',jsonb_build_object('start',(now() at time zone 'America/Los_Angeles')::date,'end',(now() at time zone 'America/Los_Angeles')::date));
 if jsonb_array_length(board->'people')<>1 or jsonb_array_length(board->'results')<>0 then raise exception 'blocked scope';end if;
end$$;
reset role;
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
do $$begin
 if (select count(*) from public.gf_profiles)<>1 then raise exception 'RLS profile leak';end if;
 if exists(select 1 from public.gf_results) then raise exception 'RLS result leak';end if;
 begin
  perform public.gf_social('10000000-0000-4000-8000-000000000001','profile','{}');
  raise exception 'client RPC allowed';
 exception when insufficient_privilege then null;end;
 begin
  insert into public.gf_friendships values('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003',now());
  raise exception 'client friendship write allowed';
 exception when insufficient_privilege then null;end;
 begin
  perform * from gf_private.invites;
  raise exception 'private invitation exposed';
 exception when insufficient_privilege then null;end;
end$$;
reset role;
set local role anon;
do $$begin
 begin perform * from public.gf_profiles;raise exception 'anonymous read allowed';exception when insufficient_privilege then null;end;
 begin perform public.gf_social('10000000-0000-4000-8000-000000000001','profile','{}');raise exception 'anonymous RPC allowed';exception when insufficient_privilege then null;end;
end$$;
reset role;
rollback;
select 'PASS: profile, friend privacy, single use, idempotent score, immutable score, block, RLS, denied client writes, denied anonymous access; fixtures rolled back' as result;
