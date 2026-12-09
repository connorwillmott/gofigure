begin;
insert into auth.users(id,email,email_confirmed_at,is_anonymous)
select ('30000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'achievement'||i||'@example.invalid',now(),false from generate_series(1,6) i;
insert into public.gf_profiles(user_id,display_name,name_chosen,world_visible)
select id,'Fixture '||right(id::text,1),true,true from auth.users where id::text like '30000000-%';
set local role service_role;
-- Seven distinct Pacific dates, all four games; a real 15/15 and a 14/15.
insert into public.gf_daily_releases(id,game_id,release_date,edition,content_hash,scoring_version,maximum,published)
select g||':'||((now() at time zone 'America/Los_Angeles')::date-i),g,(now() at time zone 'America/Los_Angeles')::date-i,'fixture',repeat('a',64),2,15,true
from generate_series(0,6) i cross join unnest(array['country','pop','nfl','mlb']) g;
insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash)
select '30000000-0000-4000-8000-000000000001',id,case when game_id='country' then 15 else 14 end,
case when game_id='country' then array[2,2,2,4,5] else array[2,2,2,4,4] end,repeat('a',64) from public.gf_daily_releases where edition='fixture';
-- Undated/private imports must not manufacture any badge.
select public.gf_social('30000000-0000-4000-8000-000000000002','import','{"records":[{"game":"country","edition":"RF-001","score":15}]}');
-- Only fixture competition days; previous eligible flags do not depend on today's profiles.
insert into gf_private.achievement_days(day,available)
select (now() at time zone 'America/Los_Angeles')::date-i,4 from generate_series(1,4) i;
insert into gf_private.achievement_entries(day,user_id,points,played)
select d.day,p.user_id,case when p.user_id::text like '%000001' then case when d.day=(now() at time zone 'America/Los_Angeles')::date-2 then 10 else 60 end
when p.user_id::text like '%000002' then case when d.day=(now() at time zone 'America/Los_Angeles')::date-1 then 59 when d.day=(now() at time zone 'America/Los_Angeles')::date-3 then 60 else 50 end else 40 end,4
from gf_private.achievement_days d cross join public.gf_profiles p where d.day<(now() at time zone 'America/Los_Angeles')::date and p.user_id::text like '30000000-%';
do $$declare s jsonb;begin
 s:=public.gf_achievement_stats('30000000-0000-4000-8000-000000000001');
 if (s->>'currentStreak')::int<>7 or (s->>'bestStreak')::int<>7 or (s->>'perfectGames')::int<>7 or (s->>'fullDays')::int<>7 or (s->>'cleanSweeps')::int<>0 then raise exception 'personal stats %',s;end if;
 if (s->>'wins')::int<>3 or (s->>'lastPlaces')::int<>1 or (s->>'photoFinishes')::int<>1 or (s->>'winStreak')::int<>2 or (s->>'comebacks')::int<>1 then raise exception 'competition stats %',s;end if;
 if (public.gf_achievement_stats('30000000-0000-4000-8000-000000000002')->>'perfectGames')::int<>0 then raise exception 'import earned badge';end if;
 if exists(select 1 from gf_private.achievement_placements where day=(now() at time zone 'America/Los_Angeles')::date) then raise exception 'today finalized too early';end if;
end$$;
-- Opting out tomorrow cannot rewrite already finalized private awards.
update public.gf_profiles set world_visible=false where user_id='30000000-0000-4000-8000-000000000001';
do $$begin
 if (public.gf_achievement_stats('30000000-0000-4000-8000-000000000001')->>'wins')::int<>3 then raise exception 'past ranks changed';end if;
 if exists(select 1 from gf_private.achievement_entries where day=(now() at time zone 'America/Los_Angeles')::date and user_id='30000000-0000-4000-8000-000000000001') then raise exception 'opt out not respected';end if;
end$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000002',true);
do $$begin
 begin perform public.gf_achievement_stats('30000000-0000-4000-8000-000000000001');raise exception 'client accessed achievements';exception when insufficient_privilege then null;end;
 begin perform * from gf_private.achievement_placements;raise exception 'client read placements';exception when insufficient_privilege then null;end;
 begin insert into gf_private.achievement_entries values(current_date,'30000000-0000-4000-8000-000000000002',999,4);raise exception 'client wrote achievement';exception when insufficient_privilege then null;end;
end$$;
reset role;
delete from auth.users where id='30000000-0000-4000-8000-000000000001';
do $$begin if exists(select 1 from gf_private.achievement_placements where user_id='30000000-0000-4000-8000-000000000001') then raise exception 'deleted user awards retained';end if;end$$;
rollback;
select 'PASS: private achievements, verified scores, deduped streaks, imports excluded, final Pacific ranks, ties, margin, comeback, opt-out, service-only access and deletion' as result;

begin;
insert into auth.users(id,email,email_confirmed_at,is_anonymous)
select ('30000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'edge'||i||'@example.invalid',now(),false from generate_series(1,6) i;
insert into public.gf_profiles(user_id,display_name,name_chosen,world_visible)
select id,'Fixture',true,true from auth.users where id::text like '30000000-%';
set local role service_role;
insert into public.gf_daily_releases(id,game_id,release_date,edition,content_hash,scoring_version,maximum,published)
select g||':'||(now() at time zone 'America/Los_Angeles')::date,g,(now() at time zone 'America/Los_Angeles')::date,'edge',repeat('b',64),2,15,true from unnest(array['country','pop','nfl','mlb']) g;
insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash)
select '30000000-0000-4000-8000-000000000001',id,15,array[2,2,2,4,5],repeat('b',64) from public.gf_daily_releases where edition='edge';
insert into gf_private.achievement_days(day,available)
select (now() at time zone 'America/Los_Angeles')::date-i,4 from generate_series(1,4) i;
insert into gf_private.achievement_entries(day,user_id,points,played)
select d.day,p.user_id,case when d.day=(now() at time zone 'America/Los_Angeles')::date-1 then 60
when p.user_id::text like '%000001' then 50
when p.user_id::text like '%000002' then 60
when d.day=(now() at time zone 'America/Los_Angeles')::date-3 and p.user_id::text like '%000003' then 55 else 40 end,4
from gf_private.achievement_days d cross join public.gf_profiles p where d.day<(now() at time zone 'America/Los_Angeles')::date and p.user_id::text like '30000000-%'
and (d.day<>(now() at time zone 'America/Los_Angeles')::date-2 or right(p.user_id::text,1)::int<=4);
do $$declare s jsonb;begin
 s:=public.gf_achievement_stats('30000000-0000-4000-8000-000000000001');
 if (s->>'cleanSweeps')::int<>1 or (s->>'perfectGames')::int<>4 or (s->>'fullDays')::int<>1 then raise exception 'clean sweep %',s;end if;
 if (s->>'wins')::int<>1 or (s->>'lastPlaces')::int<>0 or (s->>'silver')::int<>1 or (s->>'bronze')::int<>1 or (s->>'photoFinishes')::int<>0 then raise exception 'ties/population/podium %',s;end if;
end$$;
reset role;
rollback;
select 'PASS: clean sweep, current day excluded from competition, small fields excluded, tied first never last, exact silver/bronze and no false photo finish' as result;

begin;
insert into auth.users(id,email,email_confirmed_at,is_anonymous) values('30000000-0000-4000-8000-000000000001','notice1@example.invalid',now(),false),('30000000-0000-4000-8000-000000000002','notice2@example.invalid',now(),false);
insert into public.gf_profiles(user_id,display_name) select id,'Fixture' from auth.users where id::text like '30000000-%';
set local role service_role;
do $$declare a uuid:='30000000-0000-4000-8000-000000000001';b uuid:='30000000-0000-4000-8000-000000000002';begin
 if public.gf_achievement_notices(a,array['getting-going'],array[]::text[])<>'["getting-going"]'::jsonb then raise exception 'missing notice';end if;
 perform public.gf_achievement_notices(a,array['getting-going'],array[]::text[]);
 if (select count(*) from gf_private.achievement_awards where user_id=a)<>1 then raise exception 'duplicate award';end if;
 if public.gf_achievement_notices(b)<>'[]'::jsonb then raise exception 'other user notices leaked';end if;
 perform public.gf_achievement_notices(b,array[]::text[],array['getting-going']);
 if public.gf_achievement_notices(a)<>'["getting-going"]'::jsonb then raise exception 'other user acknowledged award';end if;
 perform public.gf_achievement_notices(a,array[]::text[],array['getting-going']);
 if public.gf_achievement_notices(a,array['getting-going'],array[]::text[])<>'[]'::jsonb then raise exception 'acknowledged award reappeared';end if;
end$$;
reset role;set local role authenticated;
do $$begin
 begin perform public.gf_achievement_notices('30000000-0000-4000-8000-000000000001');raise exception 'browser read notices';exception when insufficient_privilege then null;end;
 begin perform * from gf_private.achievement_awards;raise exception 'browser read awards';exception when insufficient_privilege then null;end;
end$$;
reset role;delete from auth.users where id='30000000-0000-4000-8000-000000000001';
do $$begin if exists(select 1 from gf_private.achievement_awards) then raise exception 'deleted user notices retained';end if;end$$;
rollback;
select 'PASS: private persistent notices, idempotent earned awards, owner-only acknowledgment, no cross-device repeats after acknowledgment, no client grants and cascade deletion' as result;

-- Funny badges must come from an actor's accepted dated results, not imports.
begin;
insert into auth.users(id,email,email_confirmed_at,is_anonymous)
select ('40000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'funny'||i||'@example.invalid',now(),false from generate_series(1,6) i;
insert into public.gf_profiles(user_id,display_name) select id,'Fixture' from auth.users where id::text like '40000000-%';
set local role service_role;
insert into public.gf_daily_releases(id,game_id,release_date,edition,content_hash,scoring_version,maximum,published)
select g||':'||((now() at time zone 'America/Los_Angeles')::date-i),g,(now() at time zone 'America/Los_Angeles')::date-i,'funny-fixture',repeat('c',64),2,15,true
from generate_series(0,2) i cross join unnest(array['country','pop','nfl','mlb']) g;
-- Day 0: seven points with a perfect final board, but too few late points for Late Bloomer.
insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash)
select '40000000-0000-4000-8000-000000000001',id,7,array[2,0,0,0,5],repeat('c',64) from public.gf_daily_releases where edition='funny-fixture' and release_date=(now() at time zone 'America/Los_Angeles')::date;
-- A seven-point late rally, an early peak, and opposite ends on distinct World days.
insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash) values
('40000000-0000-4000-8000-000000000001','country:'||((now() at time zone 'America/Los_Angeles')::date-1),9,array[2,0,0,2,5],repeat('c',64)),
('40000000-0000-4000-8000-000000000001','pop:'||((now() at time zone 'America/Los_Angeles')::date-1),6,array[2,2,2,0,0],repeat('c',64)),
('40000000-0000-4000-8000-000000000002','country:'||((now() at time zone 'America/Los_Angeles')::date-1),0,array[0,0,0,0,0],repeat('c',64)),
('40000000-0000-4000-8000-000000000002','country:'||((now() at time zone 'America/Los_Angeles')::date-2),15,array[2,2,2,4,5],repeat('c',64)),
-- Near misses: 3 early points / only 6 late; early full marks but one later point.
('40000000-0000-4000-8000-000000000003','country:'||((now() at time zone 'America/Los_Angeles')::date-1),10,array[2,1,0,2,5],repeat('c',64)),
('40000000-0000-4000-8000-000000000003','pop:'||((now() at time zone 'America/Los_Angeles')::date-1),6,array[0,0,0,2,4],repeat('c',64)),
('40000000-0000-4000-8000-000000000003','nfl:'||((now() at time zone 'America/Los_Angeles')::date-1),7,array[2,2,2,1,0],repeat('c',64)),
-- Different games don't qualify as opposite ends of the same game.
('40000000-0000-4000-8000-000000000004','country:'||((now() at time zone 'America/Los_Angeles')::date-1),0,array[0,0,0,0,0],repeat('c',64)),
('40000000-0000-4000-8000-000000000004','pop:'||((now() at time zone 'America/Los_Angeles')::date-2),15,array[2,2,2,4,5],repeat('c',64)),
-- One average game cannot qualify as an average full day.
('40000000-0000-4000-8000-000000000005','country:'||((now() at time zone 'America/Los_Angeles')::date-1),8,array[1,1,1,1,4],repeat('c',64));
select public.gf_social('40000000-0000-4000-8000-000000000006','import','{"records":[{"game":"country","edition":"RF-001","score":15}]}');
do $$declare s jsonb;begin
 s:=public.gf_achievement_stats('40000000-0000-4000-8000-000000000001');
 if (s->>'lateBloomers')::int<>1 or (s->>'earlyPeaks')::int<>1 or (s->>'bookends')::int<>4 or (s->>'averageDays')::int<>1 or (s->>'perfectBoards')::int<>5 or (s->>'allOrNothing')::int<>0 then raise exception 'funny badge rules %',s;end if;
 if (public.gf_achievement_stats('40000000-0000-4000-8000-000000000002')->>'allOrNothing')::int<>1 then raise exception 'same game opposite days missed';end if;
 s:=public.gf_achievement_stats('40000000-0000-4000-8000-000000000003');
 if (s->>'lateBloomers')::int<>0 or (s->>'earlyPeaks')::int<>0 or (s->>'bookends')::int<>0 then raise exception 'near miss earned funny badge %',s;end if;
 if (public.gf_achievement_stats('40000000-0000-4000-8000-000000000004')->>'allOrNothing')::int<>0 then raise exception 'mixed games earned extremes';end if;
 if (public.gf_achievement_stats('40000000-0000-4000-8000-000000000005')->>'averageDays')::int<>0 then raise exception 'partial day earned badge';end if;
 s:=public.gf_achievement_stats('40000000-0000-4000-8000-000000000006');
 if (s->>'perfectBoards')::int<>0 or (s->>'allOrNothing')::int<>0 or (s->>'averageDays')::int<>0 then raise exception 'private import manufactured awards';end if;
end$$;
reset role;
rollback;
select 'PASS: six funny badge rules, exact round boundaries, same-game extremes, complete-day requirement, other accounts and imports excluded' as result;
