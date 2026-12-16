-- Recorded awards among named players who share badges and have finished a game.
-- Counts are aggregate-only, cached, and unavailable directly to browser roles.
create table gf_private.achievement_rarity_cache (
 singleton boolean primary key default true check(singleton),
 population bigint not null default 0 check(population>=0),
 counts jsonb not null default '{}',
 computed_at timestamptz
);
alter table gf_private.achievement_rarity_cache enable row level security;
revoke all on gf_private.achievement_rarity_cache from public,anon,authenticated;
grant all on gf_private.achievement_rarity_cache to service_role;
insert into gf_private.achievement_rarity_cache(singleton)values(true);

create function gf_private.invalidate_achievement_rarity()returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='DELETE' or old.share_achievements is distinct from new.share_achievements
    or old.name_chosen is distinct from new.name_chosen then
  update gf_private.achievement_rarity_cache set computed_at=null where singleton;
 end if;
 return null;
end;$$;
create trigger gf_achievement_rarity_preferences after update of share_achievements,name_chosen or delete on public.gf_profiles
 for each row execute function gf_private.invalidate_achievement_rarity();

create function public.gf_achievement_rarity(p_actor uuid,p_player uuid default null,p_earned text[] default '{}')returns jsonb
language plpgsql security invoker set search_path='' as $$
declare target public.gf_profiles; snapshot gf_private.achievement_rarity_cache; inserted integer;
begin
 if p_actor is null or not exists(select 1 from public.gf_profiles where user_id=p_actor and name_chosen)then raise exception 'profile_required';end if;
 select * into target from public.gf_profiles where (p_player is null and user_id=p_actor) or player_id=p_player;
 if not found or not gf_private.player_visible(p_actor,target.user_id)then raise exception 'player_unavailable';end if;
 if coalesce(cardinality(p_earned),0)>128 or exists(select 1 from unnest(p_earned)id where id is null or char_length(id) not between 1 and 40)then raise exception 'invalid_achievements';end if;
 -- The service passes only awards derived from trusted stats / the existing ledger.
 -- Saving missing records keeps a just-earned public badge in the next snapshot.
 insert into gf_private.achievement_awards(user_id,achievement)
 select target.user_id,id from unnest(p_earned)id on conflict do nothing;
 get diagnostics inserted=row_count;
 select * into snapshot from gf_private.achievement_rarity_cache where singleton;
 if (snapshot.computed_at is null or snapshot.computed_at<now()-interval '5 minutes'
     or (snapshot.population<1000 and (inserted>0 or exists(select 1 from gf_private.achievement_awards a where a.user_id=target.user_id and a.earned_at>snapshot.computed_at))))
    and pg_try_advisory_xact_lock(hashtextextended('gf_achievement_rarity',0)) then
  with eligible as materialized (
   select p.user_id from public.gf_profiles p where p.name_chosen and p.share_achievements
    and exists(select 1 from gf_private.achievement_awards a where a.user_id=p.user_id and a.achievement='first-one-down')
  ), totals as (
   select a.achievement,count(*) as owners from gf_private.achievement_awards a join eligible e using(user_id) group by a.achievement
  )
  update gf_private.achievement_rarity_cache set population=(select count(*)from eligible),
   counts=coalesce((select jsonb_object_agg(achievement,owners)from totals),'{}'),computed_at=now()
  where singleton returning * into snapshot;
 end if;
 -- A privacy invalidation under concurrent refresh returns no stale counts.
 if snapshot.computed_at is null then return null;end if;
 return jsonb_build_object('population',snapshot.population,'counts',snapshot.counts,'updatedAt',snapshot.computed_at);
end;$$;
revoke all on function gf_private.invalidate_achievement_rarity(),public.gf_achievement_rarity(uuid,uuid,text[]) from public,anon,authenticated;
grant execute on function gf_private.invalidate_achievement_rarity(),public.gf_achievement_rarity(uuid,uuid,text[]) to service_role;
