begin;
insert into auth.users(id,email,email_confirmed_at,is_anonymous,created_at)
select ('71000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'test'||n||'@example.invalid',
 case when n=6 then null else now() end,n=5,now()-case when n in (1,2,4) then interval '10 days' else interval '30 minutes' end
from generate_series(1,19) n;
insert into public.gf_profiles(user_id,display_name,name_chosen)
select id,'Test player',true from auth.users;
set local role service_role;
insert into gf_private.invites(token_hash,inviter,created_at,expires_at) values
 (repeat('a',64),'71000000-0000-4000-8000-000000000001',now()-interval '1 hour',now()+interval '1 day'),
 (repeat('b',64),'71000000-0000-4000-8000-000000000002',now()-interval '1 hour',now()+interval '1 day'),
 (repeat('c',64),'71000000-0000-4000-8000-000000000001',now()-interval '1 hour',now()+interval '1 day');
select public.gf_social('71000000-0000-4000-8000-000000000003','invite_preview',jsonb_build_object('hash',repeat('a',64)));
do $$begin
 if exists(select 1 from gf_private.referrals) then raise exception 'Preview credited a referral';end if;
end$$;
select public.gf_social('71000000-0000-4000-8000-000000000003','invite_accept',jsonb_build_object('hash',repeat('a',64)));
select public.gf_social('71000000-0000-4000-8000-000000000003','invite_accept',jsonb_build_object('hash',repeat('a',64)));
select public.gf_social('71000000-0000-4000-8000-000000000003','invite_accept',jsonb_build_object('hash',repeat('c',64)));
select public.gf_social('71000000-0000-4000-8000-000000000003','invite_accept',jsonb_build_object('hash',repeat('b',64)));
do $$begin
 if (public.gf_achievement_stats('71000000-0000-4000-8000-000000000001')->>'referrals')::int<>1
 or (public.gf_achievement_stats('71000000-0000-4000-8000-000000000002')->>'referrals')::int<>0 then raise exception 'Duplicate or multi-inviter credit';end if;
end$$;
-- Old accounts, anonymous/unconfirmed users and self referrals do not count.
select public.gf_social('71000000-0000-4000-8000-000000000004','invite_accept',jsonb_build_object('hash',repeat('a',64)));
select public.gf_social('71000000-0000-4000-8000-000000000005','invite_accept',jsonb_build_object('hash',repeat('a',64)));
select public.gf_social('71000000-0000-4000-8000-000000000006','invite_accept',jsonb_build_object('hash',repeat('a',64)));
do $$begin
 if (select count(*) from gf_private.referrals)<>1 then raise exception 'Non-signups credited';end if;
 for n in 10..19 loop
  perform public.gf_social(('71000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'invite_accept',jsonb_build_object('hash',repeat('a',64)));
 end loop;
 if (public.gf_achievement_stats('71000000-0000-4000-8000-000000000001')->>'referrals')::int<>11 then raise exception 'Distinct referrals lost';end if;
end$$;
select public.gf_social('71000000-0000-4000-8000-000000000001','friend_remove','{"id":"71000000-0000-4000-8000-000000000003"}');
do $$begin
 if (select count(*) from gf_private.referrals)<>11 then raise exception 'Removing friend removed earned credit';end if;
end$$;

insert into public.gf_daily_releases(id,game_id,release_date,edition,content_hash,scoring_version,maximum,published)
values('nfl:activity-test','nfl',(now() at time zone 'America/Los_Angeles')::date,'NFL-ACTIVITY',repeat('d',64),2,15,true);
insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash,accepted_at)
values('71000000-0000-4000-8000-000000000001','nfl:activity-test',8,array[2,2,0,2,2],repeat('e',64),now()-interval '1 hour');
do $$begin
 begin
  perform public.gf_achievement_activity('71000000-0000-4000-8000-000000000002','score-revisit','nfl:activity-test');
  raise exception 'Other account score accepted';
 exception when raise_exception then if sqlerrm<>'result_required' then raise;end if;end;
 begin
  perform public.gf_achievement_activity('71000000-0000-4000-8000-000000000001','answer-review','nfl:activity-test',5);
  raise exception 'Invalid round accepted';
 exception when raise_exception then if sqlerrm<>'invalid_activity' then raise;end if;end;
 if public.gf_achievement_activity('71000000-0000-4000-8000-000000000001','score-revisit','nfl:activity-test')->>'recorded'<>'true' then raise exception 'First revisit lost';end if;
 if public.gf_achievement_activity('71000000-0000-4000-8000-000000000001','score-revisit','nfl:activity-test')->>'recorded'<>'false' then raise exception 'Rapid reload counted';end if;
end$$;
update gf_private.achievement_activity set last_seen=now()-interval '6 minutes';
select public.gf_achievement_activity('71000000-0000-4000-8000-000000000001','score-revisit','nfl:activity-test');
do $$begin
 if (public.gf_achievement_stats('71000000-0000-4000-8000-000000000001')->>'scoreRevisits')::int<>2 then raise exception 'Revisit threshold wrong';end if;
 for n in 1..5 loop
  perform public.gf_achievement_activity('71000000-0000-4000-8000-000000000001','leaderboard-check');
  perform public.gf_achievement_activity('71000000-0000-4000-8000-000000000001','leaderboard-check');
  if (select visits from gf_private.achievement_activity where kind='leaderboard-check')<>n then raise exception 'Leaderboard dedup wrong';end if;
  update gf_private.achievement_activity set last_seen=now()-interval '31 seconds' where kind='leaderboard-check';
 end loop;
 for n in 0..3 loop
  perform public.gf_achievement_activity('71000000-0000-4000-8000-000000000001','answer-review','nfl:activity-test',n);
  perform public.gf_achievement_activity('71000000-0000-4000-8000-000000000001','answer-review','nfl:activity-test',n);
 end loop;
 if (public.gf_achievement_stats('71000000-0000-4000-8000-000000000001')->>'answerInspections')::int<>0 then raise exception 'Partial review awarded';end if;
 perform public.gf_achievement_activity('71000000-0000-4000-8000-000000000001','answer-review','nfl:activity-test',4);
 if (public.gf_achievement_stats('71000000-0000-4000-8000-000000000001')->>'answerInspections')::int<>1 then raise exception 'Full review missed';end if;
 if (public.gf_achievement_stats('71000000-0000-4000-8000-000000000002')->>'leaderboardChecks')::int<>0 then raise exception 'Stats leaked';end if;
 if exists(select 1 from public.gf_results where points<>8) then raise exception 'Activity changed points';end if;
end$$;
reset role;
do $$begin
 if has_function_privilege('anon','public.gf_achievement_activity(uuid,text,text,integer)','execute')
 or has_function_privilege('authenticated','gf_private.new_referral(uuid,timestamptz,timestamptz)','execute')
 or has_table_privilege('authenticated','gf_private.referrals','select') then raise exception 'Browser privilege leak';end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='gf_private' and c.relname in ('referrals','achievement_activity') and not c.relrowsecurity) then raise exception 'Missing RLS';end if;
end$$;
delete from auth.users where id='71000000-0000-4000-8000-000000000001';
do $$begin
 if exists(select 1 from gf_private.referrals) or exists(select 1 from gf_private.achievement_activity) then raise exception 'Deletion retained personal activity';end if;
end$$;
rollback;
select 'PASS: distinct new-account referral credit, original inviter, private capped activity, cooldowns, complete reviews, no score changes, RLS and deletion' as result;
