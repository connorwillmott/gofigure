-- Two hidden first-to-last achievements. Finalized Pacific days only.
-- Preserve the existing counters, RLS and service-only invoker boundary.
create or replace function public.gf_achievement_stats(p_actor uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare v_stats jsonb;v_today date := (now() at time zone 'America/Los_Angeles')::date;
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
 ), completed_by_game as (
  select game_id,count(*)::integer as games from results group by game_id
 ), four_game_scores as (
  select day,sum(points)::integer as points from results where competitive group by day having count(*)=4
 ), placements as materialized (
  select * from gf_private.achievement_placements where user_id=p_actor and players>=5 and day<v_today
 ), win_runs as (
  select day,day-(row_number() over(order by day))::integer as island from placements where rank=1
 ), win_lengths as (
  select count(*)::integer as length,max(day) as last from win_runs group by island
 )
 select jsonb_build_object(
  'currentStreak',coalesce((select max(length) from lengths where last>=(now() at time zone 'America/Los_Angeles')::date-1),0),
  'bestStreak',coalesce((select max(length) from lengths),0),
  'completedByGame',coalesce((select jsonb_object_agg(game_id,games) from completed_by_game),'{}'::jsonb),
  'bestFourGameScore',(select max(points) from four_game_scores),
  -- Use finalized overall placements, including small boards and shared ranks.
  'bestGlobalRank',(select min(rank) from gf_private.achievement_placements where user_id=p_actor and day<v_today and rank>=1),
  'currentWinStreak',coalesce((select max(length) from win_lengths where last=v_today-1),0),
  'totalPoints',coalesce((select sum(points) from results),0),
  'daysPlayed',(select count(*) from days),
  'completedGames',(select count(*) from results),
  'extraGames',(select count(*) from results where not competitive),
  'allGamesDays',(select count(*) from all_games_days),
  'gamesTried',(select count(distinct game_id) from results),
  'perfectGames',(select count(*) from results where points=maximum),
  'perfectByGame',coalesce((select jsonb_object_agg(game_id,count) from perfects),'{}'),
  'cleanSweeps',(select count(*) from four_game_scores where points=60),
  'firstPerfectDay',(select count(*) from gf_private.unique_achievement_claims where achievement='first-to-sixty' and user_id=p_actor),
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
  'comebacks',(select count(*) from placements p where p.rank<=3 and exists(select 1 from placements l where l.last_place and l.played=l.available and l.day<p.day)),
  -- Qualifying days use the same finalized, >=5-player Global population.
  -- Require a completed scored set at both ends, not an abandoned low score.
  'overnightFalls',(select count(*) from placements l where l.last_place and l.rank>1 and l.played=l.available and exists(select 1 from placements w where w.rank=1 and w.played=w.available and w.day=l.day-1)),
  'firstToLasts',(select count(*) from placements l where l.last_place and l.rank>1 and l.played=l.available and exists(select 1 from placements w where w.rank=1 and w.played=w.available and w.day<l.day))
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
