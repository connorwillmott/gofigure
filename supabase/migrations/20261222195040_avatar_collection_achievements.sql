-- Cosmetic collections count confirmed ownership, not previews, equips or XP.
-- Preserve every existing unique claim and reserve a deleted winner's place.
alter table gf_private.unique_achievement_claims
 drop constraint unique_achievement_claims_achievement_check;
alter table gf_private.unique_achievement_claims
 add constraint unique_achievement_claims_achievement_check
 check(achievement in('first-to-sixty','waiting-up-for-santa','ball-drop-2027','first-glimmer'));

create function gf_private.claim_first_shiny_avatar()returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if not new.shiny then return new;end if;
 -- The same purchase transaction creates inventory and the unique claim.
 -- Competing purchases wait; rolled-back openings cannot keep the award.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('gf_first_shiny_avatar',0));
 insert into gf_private.unique_achievement_claims(achievement,user_id,play_date,earned_at)
 values('first-glimmer',new.user_id,(new.acquired_at at time zone 'America/Los_Angeles')::date,new.acquired_at)
 on conflict do nothing;
 return new;
end;$$;
create trigger gf_first_shiny_avatar after insert on gf_private.avatar_inventory
 for each row execute function gf_private.claim_first_shiny_avatar();

-- Honor the earliest confirmed shiny if packs were opened before this release.
-- Exact-time ties use stable IDs; visiting a profile never chooses the winner.
insert into gf_private.unique_achievement_claims(achievement,user_id,play_date,earned_at)
select 'first-glimmer',i.user_id,(i.acquired_at at time zone 'America/Los_Angeles')::date,i.acquired_at
from gf_private.avatar_inventory i join gf_private.avatar_purchases p on p.quote_id=i.purchase_id and p.user_id=i.user_id
where i.shiny
order by i.acquired_at,p.purchased_at,i.purchase_id,i.user_id,i.avatar_id limit 1
on conflict do nothing;

create function gf_private.avatar_achievement_counts(p_actor uuid)returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
 if p_actor is null or not exists(select 1 from public.gf_profiles where user_id=p_actor)
 then raise exception 'profile_required';end if;
 return(select jsonb_build_object(
  'commonAvatars',count(*)filter(where c.tier='Common'),
  'uncommonAvatars',count(*)filter(where c.tier='Uncommon'),
  'rareAvatars',count(*)filter(where c.tier='Rare'),
  'legendaryAvatars',count(*)filter(where c.tier='Legendary'),
  'shinyAvatars',count(*)filter(where i.shiny),
  'firstShinyAvatar',(select count(*)from gf_private.unique_achievement_claims where achievement='first-glimmer' and user_id=p_actor)
 )from gf_private.avatar_inventory i join gf_private.avatar_catalog c on c.id=i.avatar_id
 where i.user_id=p_actor and c.tier<>'Free');
end;$$;
revoke all on function gf_private.claim_first_shiny_avatar(),gf_private.avatar_achievement_counts(uuid)from public,anon,authenticated;
grant execute on function gf_private.claim_first_shiny_avatar(),gf_private.avatar_achievement_counts(uuid)to service_role;

-- Retain all game, streak, holiday and leaderboard counters unchanged.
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
 ) || gf_private.round_achievement_counts(p_actor) || gf_private.holiday_achievement_counts(p_actor) || gf_private.avatar_achievement_counts(p_actor);
end;$$;

revoke all on function public.gf_achievement_stats(uuid) from public,anon,authenticated;
grant execute on function public.gf_achievement_stats(uuid) to service_role;

notify pgrst,'reload schema';
