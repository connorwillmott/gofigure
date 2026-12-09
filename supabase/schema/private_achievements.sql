-- Private, server-verified achievements. Browser roles have no table/RPC access.
-- Entries capture Global eligibility during each Pacific day. Past days are
-- finalized once, on the next result, preference change or profile visit.
create table gf_private.achievement_days (
 day date primary key, available integer not null check(available>0), finalized boolean not null default false
);
create table gf_private.achievement_entries (
 day date not null references gf_private.achievement_days on delete cascade,
 user_id uuid not null references public.gf_profiles on delete cascade,
 points integer not null, played integer not null, primary key(day,user_id)
);
create table gf_private.achievement_placements (
 user_id uuid not null references public.gf_profiles on delete cascade, day date not null,
 rank integer not null, players integer not null, points integer not null,
 played integer not null, available integer not null, last_place boolean not null,
 margin integer, primary key(user_id,day)
);
alter table gf_private.achievement_days enable row level security;
alter table gf_private.achievement_entries enable row level security;
alter table gf_private.achievement_placements enable row level security;
revoke all on gf_private.achievement_days,gf_private.achievement_entries,gf_private.achievement_placements from public,anon,authenticated;
grant all on gf_private.achievement_days,gf_private.achievement_entries,gf_private.achievement_placements to service_role;
create index gf_achievement_pending on gf_private.achievement_days(day) where not finalized;
create index gf_achievement_entries_user on gf_private.achievement_entries(user_id);

create function gf_private.finalize_achievements() returns void
language plpgsql security invoker set search_path='' as $$
declare d record;
begin
 for d in select day,available from gf_private.achievement_days where not finalized and day<(now() at time zone 'America/Los_Angeles')::date order by day for update loop
  with ranked as (
   select *,rank() over(order by points desc)::integer as position,
    count(*) over()::integer as population,min(points) over() as lowest
   from gf_private.achievement_entries where day=d.day
  )
  insert into gf_private.achievement_placements(user_id,day,rank,players,points,played,available,last_place,margin)
  select user_id,d.day,position,population,points,played,d.available,points=lowest and position>1,
   case when position=1 then points-(select max(e.points) from gf_private.achievement_entries e where e.day=d.day and e.user_id<>ranked.user_id) end
  from ranked on conflict do nothing;
  update gf_private.achievement_days set finalized=true where day=d.day;
 end loop;
end;$$;

create function gf_private.capture_achievements() returns trigger
language plpgsql security invoker set search_path='' as $$
declare v_actor uuid;v_today date:=(now() at time zone 'America/Los_Angeles')::date;v_available integer;
begin
 perform gf_private.finalize_achievements();
 v_actor:=new.user_id;
 select count(*) into v_available from public.gf_daily_releases where published and release_date=v_today;
 if v_available=0 then return new;end if;
 insert into gf_private.achievement_days(day,available) values(v_today,v_available)
 on conflict(day) do update set available=excluded.available where not gf_private.achievement_days.finalized;
 -- Serialize with midnight finalization and with other submissions this day.
 perform 1 from gf_private.achievement_days where day=v_today for update;
 if exists(select 1 from gf_private.achievement_days where day=v_today and finalized) then raise exception 'release_closed';end if;
 delete from gf_private.achievement_entries where day=v_today and user_id=v_actor;
 insert into gf_private.achievement_entries(day,user_id,points,played)
 select v_today,r.user_id,sum(r.points),count(*) from public.gf_results r
 join public.gf_daily_releases d on d.id=r.release_id
 join public.gf_profiles p on p.user_id=r.user_id
 where r.user_id=v_actor and d.published and d.release_date=v_today and p.world_visible and p.name_chosen
 group by r.user_id;
 return new;
end;$$;
create trigger gf_achievements_result after insert on public.gf_results for each row execute function gf_private.capture_achievements();
create trigger gf_achievements_preference after update of world_visible,name_chosen on public.gf_profiles for each row execute function gf_private.capture_achievements();

-- Start competition tracking with today's actual entries; do not reconstruct
-- old public standings from today's opt-in state or friend/block filters.
insert into gf_private.achievement_days(day,available)
 select (now() at time zone 'America/Los_Angeles')::date,count(*) from public.gf_daily_releases
 where published and release_date=(now() at time zone 'America/Los_Angeles')::date having count(*)>0;
insert into gf_private.achievement_entries(day,user_id,points,played)
 select d.release_date,r.user_id,sum(r.points),count(*) from public.gf_results r
 join public.gf_daily_releases d on d.id=r.release_id join public.gf_profiles p on p.user_id=r.user_id
 where d.published and d.release_date=(now() at time zone 'America/Los_Angeles')::date and p.world_visible and p.name_chosen
 group by d.release_date,r.user_id;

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
 return v_stats;
end;$$;
revoke all on function gf_private.finalize_achievements(),gf_private.capture_achievements(),public.gf_achievement_stats(uuid) from public,anon,authenticated;
grant execute on function gf_private.finalize_achievements(),gf_private.capture_achievements(),public.gf_achievement_stats(uuid) to service_role;

-- Acknowledgments follow the account across devices. No achievement ID is ever
-- accepted as earned from the browser: the API derives this list from verified stats.
create table gf_private.achievement_awards (
 user_id uuid not null references public.gf_profiles on delete cascade,
 achievement text not null check(char_length(achievement) between 1 and 40),
 earned_at timestamptz not null default now(), acknowledged_at timestamptz,
 primary key(user_id,achievement)
);
alter table gf_private.achievement_awards enable row level security;
revoke all on gf_private.achievement_awards from public,anon,authenticated;
grant all on gf_private.achievement_awards to service_role;
create function public.gf_achievement_notices(p_actor uuid,p_earned text[] default '{}',p_ack text[] default '{}') returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
 if p_actor is null or not exists(select 1 from public.gf_profiles where user_id=p_actor) then raise exception 'profile_required';end if;
 if cardinality(p_earned)>128 or cardinality(p_ack)>128 then raise exception 'invalid_awards';end if;
 insert into gf_private.achievement_awards(user_id,achievement) select p_actor,id from unnest(p_earned) id on conflict do nothing;
 update gf_private.achievement_awards set acknowledged_at=now() where user_id=p_actor and achievement=any(p_ack) and acknowledged_at is null;
 return coalesce((select jsonb_agg(achievement order by earned_at,achievement) from gf_private.achievement_awards where user_id=p_actor and acknowledged_at is null),'[]');
end;$$;
revoke all on function public.gf_achievement_notices(uuid,text[],text[]) from public,anon,authenticated;
grant execute on function public.gf_achievement_notices(uuid,text[],text[]) to service_role;
