-- Referrals and lighthearted private activity awards. No scores or ranks change.
create table gf_private.referrals (
 referred uuid primary key references public.gf_profiles(user_id) on delete cascade,
 inviter uuid not null references public.gf_profiles(user_id) on delete cascade,
 credited_at timestamptz not null default now(), check(referred<>inviter)
);
create index gf_referrals_inviter on gf_private.referrals(inviter);
create table gf_private.achievement_activity (
 user_id uuid not null references public.gf_profiles(user_id) on delete cascade,
 day date not null, kind text not null check(kind in ('score-revisit','leaderboard-check','answer-review')),
 release_key text not null default '', visits integer not null check(visits between 1 and 5),
 round_mask integer not null default 0 check(round_mask between 0 and 31), last_seen timestamptz not null default now(),
 primary key(user_id,day,kind,release_key)
);
alter table gf_private.referrals enable row level security;
alter table gf_private.achievement_activity enable row level security;
create policy gf_no_browser_referrals on gf_private.referrals for all to anon,authenticated using(false) with check(false);
create policy gf_no_browser_activity on gf_private.achievement_activity for all to anon,authenticated using(false) with check(false);
revoke all on gf_private.referrals,gf_private.achievement_activity from public,anon,authenticated;
grant select,insert,update,delete on gf_private.referrals,gf_private.achievement_activity to service_role;

-- A narrow private predicate reads managed Auth metadata without granting the
-- API role general access to auth.users. It exposes only a qualifying boolean.
create function gf_private.new_referral(p_user uuid,p_invited timestamptz,p_accepted timestamptz) returns boolean
language sql stable security definer set search_path='' as $$
 select current_setting('role',true)='service_role' and exists(
  select 1 from auth.users u where u.id=p_user and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
   and u.created_at>=p_invited and p_accepted>=u.created_at
 );
$$;
revoke all on function gf_private.new_referral(uuid,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function gf_private.new_referral(uuid,timestamptz,timestamptz) to service_role;
create function gf_private.credit_referral() returns trigger
language plpgsql security invoker set search_path='' as $$
declare v_inviter uuid;v_created timestamptz;
begin
 select inviter,created_at into v_inviter,v_created from gf_private.invites where token_hash=new.token_hash;
 if v_inviter<>new.user_id and gf_private.new_referral(new.user_id,v_created,new.redeemed_at) then
  insert into gf_private.referrals(referred,inviter,credited_at) values(new.user_id,v_inviter,new.redeemed_at) on conflict(referred) do nothing;
 end if;
 return new;
end;$$;
revoke all on function gf_private.credit_referral() from public,anon,authenticated;
grant execute on function gf_private.credit_referral() to service_role;
create trigger gf_credit_referral after insert on gf_private.invite_redemptions for each row execute function gf_private.credit_referral();
-- Earliest qualifying acceptance gets credit, including reliable existing
-- redemption history. Old accounts and link clicks are never inferred as signups.
insert into gf_private.referrals(referred,inviter,credited_at)
 select distinct on (r.user_id) r.user_id,i.inviter,r.redeemed_at
 from gf_private.invite_redemptions r join gf_private.invites i using(token_hash) join auth.users u on u.id=r.user_id
 where r.user_id<>i.inviter and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
 and u.created_at>=i.created_at and r.redeemed_at>=u.created_at
 order by r.user_id,r.redeemed_at,r.token_hash on conflict(referred) do nothing;

create function public.gf_achievement_activity(p_actor uuid,p_kind text,p_release text default null,p_round integer default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare v_today date:=(now() at time zone 'America/Los_Angeles')::date;v_mask integer:=0;v_limit integer;v_written integer;
begin
 if p_actor is null or not exists(select 1 from public.gf_profiles where user_id=p_actor) then raise exception 'profile_required';end if;
 if p_kind is null or p_kind not in ('score-revisit','leaderboard-check','answer-review') then raise exception 'invalid_activity';end if;
 if p_kind='leaderboard-check' then
  if p_release is not null or p_round is not null then raise exception 'invalid_activity';end if;v_limit:=5;
 else
  if p_release is null or not exists(select 1 from public.gf_results r join public.gf_daily_releases d on d.id=r.release_id
   where r.user_id=p_actor and r.release_id=p_release and d.published and d.release_date<=v_today) then raise exception 'result_required';end if;
  if p_kind='answer-review' then
   if p_round is null or p_round not between 0 and 4 then raise exception 'invalid_activity';end if;v_mask:=1<<p_round;v_limit:=5;
  else
   if p_round is not null then raise exception 'invalid_activity';end if;v_limit:=2;
   if exists(select 1 from public.gf_results where user_id=p_actor and release_id=p_release and accepted_at>now()-interval '30 seconds') then return jsonb_build_object('recorded',false);end if;
  end if;
 end if;
 insert into gf_private.achievement_activity(user_id,day,kind,release_key,visits,round_mask)
 values(p_actor,v_today,p_kind,coalesce(p_release,''),1,v_mask)
 on conflict(user_id,day,kind,release_key) do update
 set visits=least(gf_private.achievement_activity.visits+1,v_limit),round_mask=gf_private.achievement_activity.round_mask|v_mask,last_seen=now()
 where gf_private.achievement_activity.visits<v_limit and (
  p_kind='answer-review' and (gf_private.achievement_activity.round_mask&v_mask)=0 or
  p_kind='score-revisit' and gf_private.achievement_activity.last_seen<=now()-interval '5 minutes' or
  p_kind='leaderboard-check' and gf_private.achievement_activity.last_seen<=now()-interval '30 seconds');
 get diagnostics v_written=row_count;
 return jsonb_build_object('recorded',v_written>0);
end;$$;
revoke all on function public.gf_achievement_activity(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.gf_achievement_activity(uuid,text,text,integer) to service_role;

-- New private awards use only the actor’s accepted, dated results.
create or replace function public.gf_achievement_stats(p_actor uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare v_stats jsonb;
begin
 if p_actor is null or not exists(select 1 from public.gf_profiles where user_id=p_actor) then raise exception 'profile_required';end if;
 perform gf_private.finalize_achievements();
 with results as materialized (
  select r.points,r.round_points,d.maximum,d.game_id,d.release_date as day from public.gf_results r join public.gf_daily_releases d on d.id=r.release_id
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
  select r.day,bool_and(r.points=r.maximum) as perfect, bool_and(r.points in (7,8)) and count(*)>=2 as average from results r group by r.day
  having count(*)=(select count(*) from public.gf_daily_releases d where d.published and d.release_date=r.day)
 ), placements as materialized (
  select * from gf_private.achievement_placements where user_id=p_actor and players>=5
 ), win_runs as (
  select day,day-(row_number() over(order by day))::integer as island from placements where rank=1
 )
 select jsonb_build_object(
  'currentStreak',coalesce((select max(length) from lengths where last>=(now() at time zone 'America/Los_Angeles')::date-1),0),
  'bestStreak',coalesce((select max(length) from lengths),0),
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
 );
end;$$;
revoke all on function public.gf_achievement_stats(uuid) from public,anon,authenticated;
grant execute on function public.gf_achievement_stats(uuid) to service_role;
