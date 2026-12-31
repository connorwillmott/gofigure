-- Resolve leaderboard IDs with the existing UUID indexes before running the
-- relationship checks. Materialize only the requested profiles, even when
-- PostgreSQL chooses a generic plan or a sequential scan on a small table.
create or replace function public.gf_players(p_actor uuid,p_action text,p_data jsonb default '{}') returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 target uuid; submitted bigint; earned bigint;
 ids jsonb; requested_ids uuid[];
begin
 if p_action is null or p_action not in ('links','summaries','experience') then
  return gf_private.players_core(p_actor,p_action,p_data);
 end if;
 if p_actor is null or not exists(select 1 from public.gf_profiles where user_id=p_actor and name_chosen)
 then raise exception 'profile_required';end if;

 if p_action in ('links','summaries') then
  ids:=p_data->'ids';
  if jsonb_typeof(ids)<>'array' or jsonb_array_length(ids)>(case when p_action='links' then 201 else 21 end)
  then raise exception 'invalid_players';end if;
  -- The old uuid::text comparison only matched lowercase canonical UUIDs.
  -- Ignore malformed, uppercase and null entries, and count duplicates in
  -- the size check above while matching each profile at most once below.
  requested_ids:=array(
   select value::uuid from jsonb_array_elements_text(ids)
   where value ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  );

  if p_action='links' then
   return (
    with requested as materialized (
     select user_id,player_id from public.gf_profiles where user_id=any(requested_ids)
    )
    select coalesce(jsonb_object_agg(p.user_id,p.player_id),'{}')
    from requested p where gf_private.player_visible(p_actor,p.user_id)
   );
  end if;

  return (
   with requested as materialized (
    select user_id,player_id from public.gf_profiles where player_id=any(requested_ids)
   )
   select coalesce(jsonb_agg(jsonb_build_object('playerId',p.player_id,
    'cachedXp',case when e.updated_at>now()-interval '5 minutes' then e.xp else null end,
    'stats',case when e.updated_at>now()-interval '5 minutes' then null else public.gf_achievement_stats(p.user_id) end,
    'earned',case when e.updated_at>now()-interval '5 minutes' then '[]'::jsonb else coalesce((select jsonb_agg(achievement) from gf_private.achievement_awards where user_id=p.user_id),'[]') end)),'[]')
   from requested p left join gf_private.player_experience e on e.user_id=p.user_id
   where gf_private.player_visible(p_actor,p.user_id)
  );
 end if;

 -- Preserve the podium-aware experience write from the previous wrapper.
 select p.user_id into target from public.gf_profiles p where p.player_id=(p_data->>'id')::uuid;
 if not found or not gf_private.player_visible(p_actor,target) then raise exception 'player_unavailable';end if;
 if jsonb_typeof(p_data->'xp') is distinct from 'number' or (p_data->>'xp')!~'^[0-9]{1,12}$'
 then raise exception 'invalid_xp';end if;
 submitted:=(p_data->>'xp')::bigint;
 insert into gf_private.player_experience as cache(user_id,xp) values(target,submitted)
 on conflict(user_id) do update
  set xp=greatest(cache.xp,excluded.xp+cache.podium_xp),updated_at=now()
 returning xp into earned;
 return jsonb_build_object('xp',earned);
end;$$;
revoke all on function public.gf_players(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.gf_players(uuid,text,jsonb) to service_role;
