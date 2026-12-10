begin;
insert into auth.users(id,email,email_confirmed_at,is_anonymous) values
 ('72000000-0000-4000-8000-000000000001','starter@example.invalid',now(),false),
 ('72000000-0000-4000-8000-000000000002','other@example.invalid',now(),false);
insert into public.gf_profiles(user_id,display_name) select id,'Starter fixture' from auth.users;
set local role service_role;
do $$declare s jsonb;begin
 s:=public.gf_achievement_stats('72000000-0000-4000-8000-000000000001');
 if (s->>'completedGames')::int<>0 or (s->>'gamesTried')::int<>0 then raise exception 'Empty account awarded starter credit';end if;
end$$;
insert into public.gf_daily_releases(id,game_id,release_date,edition,content_hash,scoring_version,maximum,published) values
 ('nfl:starter-yesterday','nfl',(now() at time zone 'America/Los_Angeles')::date-1,'NFL-STARTER-1',repeat('a',64),2,15,true),
 ('nfl:starter-today','nfl',(now() at time zone 'America/Los_Angeles')::date,'NFL-STARTER-2',repeat('b',64),2,15,true),
 ('mlb:starter-today','mlb',(now() at time zone 'America/Los_Angeles')::date,'MLB-STARTER',repeat('c',64),2,15,true),
 ('pop:starter-unpublished','pop',(now() at time zone 'America/Los_Angeles')::date,'POP-STARTER',repeat('d',64),2,15,false);
insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash) values
 ('72000000-0000-4000-8000-000000000001','nfl:starter-yesterday',0,array[0,0,0,0,0],repeat('e',64));
do $$declare s jsonb;begin
 s:=public.gf_achievement_stats('72000000-0000-4000-8000-000000000001');
 if (s->>'completedGames')::int<>1 or (s->>'gamesTried')::int<>1 then raise exception 'Completed zero not counted';end if;
end$$;
insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash) values
 ('72000000-0000-4000-8000-000000000001','nfl:starter-today',2,array[2,0,0,0,0],repeat('e',64));
do $$declare s jsonb;begin
 s:=public.gf_achievement_stats('72000000-0000-4000-8000-000000000001');
 if (s->>'completedGames')::int<>2 or (s->>'gamesTried')::int<>1 or (s->>'bestStreak')::int<>2 then raise exception 'Two-day repeat mistaken for two categories';end if;
end$$;
insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash) values
 ('72000000-0000-4000-8000-000000000001','mlb:starter-today',0,array[0,0,0,0,0],repeat('e',64)),
 ('72000000-0000-4000-8000-000000000001','pop:starter-unpublished',15,array[2,2,2,4,5],repeat('e',64));
do $$declare s jsonb;begin
 s:=public.gf_achievement_stats('72000000-0000-4000-8000-000000000001');
 if (s->>'completedGames')::int<>3 or (s->>'gamesTried')::int<>2 then raise exception 'Category breadth or unpublished exclusion failed';end if;
 s:=public.gf_achievement_stats('72000000-0000-4000-8000-000000000002');
 if (s->>'completedGames')::int<>0 or (s->>'gamesTried')::int<>0 then raise exception 'Another account received credit';end if;
end$$;
reset role;
rollback;
select 'PASS: starter counters include completed zeroes, distinguish games from categories, count consecutive days, exclude unpublished results and isolate accounts' as result;
