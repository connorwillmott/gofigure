-- Existing players remain private until they explicitly join World.
alter table public.gf_profiles add column world_visible boolean not null default false;
create index gf_profiles_world_idx on public.gf_profiles(user_id) where world_visible and name_chosen;

create function public.gf_world_preference(p_actor uuid,p_enabled boolean default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
 if p_actor is null or not exists(select 1 from public.gf_profiles where user_id=p_actor and name_chosen) then raise exception 'profile_required';end if;
 if p_enabled is not null then update public.gf_profiles set world_visible=p_enabled where user_id=p_actor;end if;
 return (select jsonb_build_object('enabled',world_visible) from public.gf_profiles where user_id=p_actor);
end;$$;

-- Only aggregate, opt-in scores leave the service. No emails, IDs or transcripts.
create function public.gf_world_leaderboard(p_actor uuid,p_date date,p_game text default 'all') returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare v_result jsonb;v_today date := (now() at time zone 'America/Los_Angeles')::date;
begin
 if p_date is null or p_date<>v_today or p_game not in ('all','country','pop','nfl','mlb') or p_game is null then raise exception 'invalid_filter';end if;
 with releases as materialized (
  select id,maximum from public.gf_daily_releases where published and release_date=p_date and (p_game='all' or game_id=p_game)
 ), totals as (
  select p.user_id,p.display_name,sum(r.points)::integer as points,count(*)::integer as played
  from releases d join public.gf_results r on r.release_id=d.id join public.gf_profiles p on p.user_id=r.user_id
  where p.world_visible and p.name_chosen
   and not exists(select 1 from public.gf_blocks b where p_actor is not null and ((b.blocker=p_actor and b.blocked=p.user_id) or (b.blocked=p_actor and b.blocker=p.user_id)))
  group by p.user_id,p.display_name
 ), ranked as materialized (
  select *,rank() over(order by points desc) as rank from totals
 ), selected as (
  select * from (select * from ranked order by points desc,user_id limit 20) top_scores
  union all select * from ranked where user_id=p_actor and user_id not in (select user_id from ranked order by points desc,user_id limit 20)
 )
 select jsonb_build_object('scope','world','start',p_date,'end',p_date,'possible',coalesce((select sum(maximum) from releases),0),
  'available',(select count(*) from releases),'totalPlayers',(select count(*) from ranked),
  'joined',coalesce((select world_visible from public.gf_profiles where user_id=p_actor),false),
  'rows',coalesce((select jsonb_agg(jsonb_build_object('name',display_name,'points',points,'played',played,'days',1,'rank',rank,'isYou',user_id=p_actor) order by points desc,user_id) from selected),'[]')) into v_result;
 return v_result;
end;$$;
revoke all on function public.gf_world_preference(uuid,boolean),public.gf_world_leaderboard(uuid,date,text) from public,anon,authenticated;
grant execute on function public.gf_world_preference(uuid,boolean),public.gf_world_leaderboard(uuid,date,text) to service_role;
