-- Additive read-only leaderboard details and transcript-derived hidden awards.
-- No scores, selections, privacy defaults, tables or RLS policies are changed.

-- Derive these hidden counters only from server-accepted answers and the frozen
-- release snapshot. Neither imports nor browser-provided achievement flags count.
create function gf_private.round_achievement_counts(p_actor uuid) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare item record; board jsonb; puzzle jsonb; answer jsonb; correct integer[]; distinct_rows integer[];
 top_fives integer:=0; reverse_rankings integer:=0; n integer;
begin
 for item in
  select r.round_points,d.game_id,s.payload,a.transcript from public.gf_results r
  join public.gf_daily_releases d on d.id=r.release_id
  join gf_private.result_details a on a.user_id=r.user_id and a.release_id=r.release_id
  join gf_private.release_snapshots s on s.release_id=r.release_id
  where r.user_id=p_actor and d.published and d.release_date<=(now() at time zone 'America/Los_Angeles')::date
   and (r.round_points[5]=5 or r.round_points[4]=0)
 loop
  if item.transcript->>'version' is distinct from '2' or jsonb_typeof(item.transcript->'rounds') is distinct from 'array' then continue;end if;
  if jsonb_array_length(item.transcript->'rounds')<>5 then continue;end if;
  board:=item.payload->'questions'->case when item.game_id='country' then 3 else 4 end;
  answer:=item.transcript->'rounds'->4;
  if item.round_points[5]=5 and coalesce(board->>'unrankedBoard','false')='false'
   and jsonb_typeof(board->'rows')='array' and jsonb_typeof(answer->'guesses')='array' then
   if jsonb_array_length(board->'rows')>=5 and jsonb_array_length(answer->'guesses')=5 and
    (select jsonb_agg(v order by v) from jsonb_array_elements(answer->'guesses') as x(v))='[0,1,2,3,4]'::jsonb then top_fives:=top_fives+1;end if;
  end if;
  answer:=item.transcript->'rounds'->3;
  if item.round_points[4]<>0 or answer->>'gaveUp' is distinct from 'false' or jsonb_typeof(answer->'order') is distinct from 'array' then continue;end if;
  puzzle:=item.payload->'questions'->case when item.game_id='country' then 4 else 3 end;
  if jsonb_typeof(puzzle->'order')='array' then
   select array_agg(v::integer order by pos) into correct from jsonb_array_elements_text(puzzle->'order') with ordinality as x(v,pos);
  elsif jsonb_typeof(puzzle->'rows')='array' then
   -- Mirrors rankingIndices: first occurrence of each formatted value, then
   -- first/second/middle/last, removing duplicate indices while retaining order.
   select array_agg(idx order by idx) into distinct_rows from (
    select min((pos-1)::integer) as idx from jsonb_array_elements(puzzle->'rows') with ordinality as x(v,pos) group by v->2
   )u;
   n:=coalesce(array_length(distinct_rows,1),0);correct:=null;
   if n>=2 then
    select array_agg(v order by first_pos) into correct from (
     select v,min(pos) as first_pos from unnest(array[distinct_rows[1],distinct_rows[2],distinct_rows[n/2+1],distinct_rows[n]])with ordinality as x(v,pos)group by v
    )u;
   end if;
  else correct:=null;end if;
  if coalesce(array_length(correct,1),0)>=2 and answer->'order'=(select jsonb_agg(v order by pos desc)from unnest(correct)with ordinality as x(v,pos)) then reverse_rankings:=reverse_rankings+1;end if;
 end loop;
 return jsonb_build_object('topFiveBoards',top_fives,'reverseRankings',reverse_rankings);
end;$$;
revoke all on function gf_private.round_achievement_counts(uuid) from public,anon,authenticated;
grant execute on function gf_private.round_achievement_counts(uuid) to service_role;

-- Personal counters for the approved extra-game badges.
-- Only accepted published completions count. Scored-day achievements and all
-- competitive totals remain exactly as in the four-game selection migration.
create or replace function public.gf_achievement_stats(p_actor uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare v_stats jsonb;
begin
 if p_actor is null or not exists(select 1 from public.gf_profiles where user_id=p_actor) then raise exception 'profile_required';end if;
 perform gf_private.finalize_achievements();
 with results as materialized (
  select r.points,r.round_points,r.competitive,d.maximum,d.game_id,d.release_date as day from public.gf_results r join public.gf_daily_releases d on d.id=r.release_id
  where r.user_id=p_actor and d.published and d.release_date<=(now() at time zone 'America/Los_Angeles')::date
 ), days as (
  select distinct day from results
 ), runs as (
  select day,day-(row_number() over(order by day))::integer as island from days
 ), lengths as (
  select count(*)::integer as length,max(day) as last from runs group by island
 ), perfects as (
  select game_id,count(*)::integer as count from results where points=maximum group by game_id
 ), full_days as (
  select r.day,bool_and(r.points=r.maximum) as perfect, bool_and(r.points in (7,8)) and count(*)>=2 as average from results r where r.competitive group by r.day
  having count(*)=(select least(4,count(*)) from public.gf_daily_releases d where d.published and d.release_date=r.day)
 ), all_games_days as (
  -- The result PK and release game/date uniqueness ensure one completion per game.
  -- Count each Pacific release day separately; four-game legacy days never qualify.
  select r.day from results r group by r.day
  having count(*)>4 and count(*)=(select count(*) from public.gf_daily_releases d where d.published and d.release_date=r.day)
 ), placements as materialized (
  select * from gf_private.achievement_placements where user_id=p_actor and players>=5
 ), win_runs as (
  select day,day-(row_number() over(order by day))::integer as island from placements where rank=1
 )
 select jsonb_build_object(
  'currentStreak',coalesce((select max(length) from lengths where last>=(now() at time zone 'America/Los_Angeles')::date-1),0),
  'bestStreak',coalesce((select max(length) from lengths),0),
  'totalPoints',coalesce((select sum(points) from results),0),
  'daysPlayed',(select count(*) from days),
  'completedGames',(select count(*) from results),
  'extraGames',(select count(*) from results where not competitive),
  'allGamesDays',(select count(*) from all_games_days),
  'gamesTried',(select count(distinct game_id) from results),
  'perfectGames',(select count(*) from results where points=maximum),
  'perfectByGame',coalesce((select jsonb_object_agg(game_id,count) from perfects),'{}'),
  'cleanSweeps',(select count(*) from full_days where perfect),
  'fullDays',(select count(*) from full_days),'nearPerfect',(select count(*) from results where points=maximum-1),
  'lateBloomers',(select count(*) from results where round_points[1]+round_points[2]+round_points[3]<=2 and round_points[4]+round_points[5]>=7),
  'earlyPeaks',(select count(*) from results where round_points[1:3]=array[2,2,2] and round_points[4:5]=array[0,0]),
  'allOrNothing',(select count(*) from (select game_id from results group by game_id having bool_or(points=0) and bool_or(points=maximum)) x),
  'bookends',(select count(*) from results where round_points=array[2,0,0,0,5]),
  'averageDays',(select count(*) from full_days where average),
  'perfectBoards',(select count(*) from results where round_points[5]=5),
  'wins',(select count(*) from placements where rank=1),
  'winStreak',coalesce((select max(n) from (select count(*) as n from win_runs group by island) x),0),
  'silver',(select count(*) from placements where rank=2),'bronze',(select count(*) from placements where rank=3),
  'podiums',(select count(*) from placements where rank<=3),
  'photoFinishes',(select count(*) from placements where rank=1 and margin=1),
  'lastPlaces',(select count(*) from placements where last_place and played=available),
  'comebacks',(select count(*) from placements p where p.rank<=3 and exists(select 1 from placements l where l.last_place and l.played=l.available and l.day<p.day))
 ) into v_stats;
 return v_stats || jsonb_build_object(
  'referrals',(select count(*) from gf_private.referrals where inviter=p_actor),
  'scoreRevisits',coalesce((select max(visits) from gf_private.achievement_activity where user_id=p_actor and kind='score-revisit'),0),
  'leaderboardChecks',coalesce((select max(visits) from gf_private.achievement_activity where user_id=p_actor and kind='leaderboard-check'),0),
  'answerInspections',(select count(*) from gf_private.achievement_activity where user_id=p_actor and kind='answer-review' and round_mask=31)
 ) || gf_private.round_achievement_counts(p_actor);
end;$$;
revoke all on function public.gf_achievement_stats(uuid) from public,anon,authenticated;
grant execute on function public.gf_achievement_stats(uuid) to service_role;

create or replace function public.gf_world_leaderboard(p_actor uuid,p_date date,p_game text default 'all') returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare v_result jsonb;v_today date := (now() at time zone 'America/Los_Angeles')::date;
begin
 if p_date is null or p_date<>v_today or p_game not in ('all','country','pop','history','nature','nfl','mlb') or p_game is null then raise exception 'invalid_filter';end if;
 with releases as materialized (
  select id,maximum from public.gf_daily_releases where published and release_date=p_date and (p_game='all' or game_id=p_game)
 ), totals as (
  select p.user_id,p.player_id,p.display_name,sum(r.points)::integer as points,count(*)::integer as played
  from releases d join public.gf_results r on r.release_id=d.id join public.gf_profiles p on p.user_id=r.user_id
  where r.competitive and p.world_visible and p.name_chosen
   and not exists(select 1 from public.gf_blocks b where p_actor is not null and ((b.blocker=p_actor and b.blocked=p.user_id) or (b.blocked=p_actor and b.blocker=p.user_id)))
  group by p.user_id,p.player_id,p.display_name
 ), ranked as materialized (
  select *,rank() over(order by points desc) as rank from totals
 ), selected as (
  select * from (select * from ranked order by points desc,user_id limit 20) top_scores
  union all select * from ranked where user_id=p_actor and user_id not in (select user_id from ranked order by points desc,user_id limit 20)
 )
 select jsonb_build_object('scope','world','start',p_date,'end',p_date,'possible',coalesce((select case when p_game='all' then least(60,sum(maximum)) else sum(maximum) end from releases),0),
  'available',(select case when p_game='all' then least(4,count(*)) else count(*) end from releases),'totalPlayers',(select count(*) from ranked),
  'joined',coalesce((select world_visible from public.gf_profiles where user_id=p_actor),false),
  'rows',coalesce((select jsonb_agg(jsonb_build_object('playerId',player_id,'experience',(select jsonb_build_object('xp',e.xp,'level',1+e.xp/100) from gf_private.player_experience e where e.user_id=selected.user_id),'games',coalesce((select jsonb_agg(jsonb_build_object('game',g.game,'points',g.points,'played',g.played,'possible',g.possible)order by g.game) from (
   select d.game_id as game,sum(r.points)::integer as points,count(*)::integer as played,sum(d.maximum)::integer as possible
   from public.gf_results r join public.gf_daily_releases d on d.id=r.release_id
   where r.user_id=selected.user_id and r.competitive and d.published and d.release_date=p_date and (p_game='all' or d.game_id=p_game) group by d.game_id
  )g),'[]'),'name',display_name,'points',points,'played',played,'days',1,'rank',rank,'isYou',user_id=p_actor) order by points desc,user_id) from selected),'[]')) into v_result;
 return v_result;
end;$$;

revoke all on function public.gf_world_leaderboard(uuid,date,text) from public,anon,authenticated;
grant execute on function public.gf_world_leaderboard(uuid,date,text) to service_role;
