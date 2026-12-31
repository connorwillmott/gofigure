-- Keep the established finalization, rewards and privacy checks in one place.
-- The public entry point is unchanged for existing service callers.
alter function public.gf_achievement_stats(uuid) set schema gf_private;
revoke all on function gf_private.gf_achievement_stats(uuid) from public, anon, authenticated;
grant execute on function gf_private.gf_achievement_stats(uuid) to service_role;

create function public.gf_achievement_stats(p_actor uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 stats jsonb := gf_private.gf_achievement_stats(p_actor);
 today_pt date := (now() at time zone 'America/Los_Angeles')::date;
 podium jsonb;
 collection jsonb;
begin
 -- A missed day or an ineligible board breaks the run. A tie counts at its official rank.
 with finishes as (
  select day, day - (row_number() over(order by day))::int as run
  from gf_private.achievement_placements
  where user_id=p_actor and players>=5 and day<today_pt and rank between 1 and 3
 ), runs as (
  select count(*) as length,max(day) as last_day from finishes group by run
 )
 select jsonb_build_object(
  'podiumStreak',coalesce(max(length),0),
  'currentPodiumStreak',coalesce(max(length) filter(where last_day=today_pt-1),0)
 ) into podium from runs;

 -- Count each store design once across receipts and purchases from other players.
 -- Current inventory also covers legacy grants. Listing or selling never erases a find.
 with orders as materialized (
  select p.items,q.pack,q.avatar_id is null as is_pack
  from gf_private.avatar_purchases p join gf_private.avatar_quotes q
   on q.id=p.quote_id and q.user_id=p.user_id
  where p.user_id=p_actor
 ), designs as (
  select item->>'id' as id from orders cross join lateral jsonb_array_elements(items) item
  union select avatar_id from gf_private.market_events where actor=p_actor and kind='buy'
  union select avatar_id from gf_private.avatar_inventory where user_id=p_actor
 )
 select jsonb_build_object(
  'distinctAvatars',(select count(*) from designs join gf_private.avatar_catalog using(id)
    where tier in ('Common','Uncommon','Rare','Legendary')),
  'packsOpened',count(*) filter(where is_pack),
  'packTypes',count(distinct pack) filter(where is_pack),
  -- Older receipts without a copy count cannot prove a duplicate.
  'duplicatePacks',count(*) filter(where is_pack and jsonb_array_length(items)=3
    and items @? '$[0] ? (@.copies > 1)' and items @? '$[1] ? (@.copies > 1)'
    and items @? '$[2] ? (@.copies > 1)'),
  'miniGamesScored',(select count(*) from gf_private.avatar_wallets w
    cross join lateral jsonb_each(w.game_bests) score
    where w.user_id=p_actor and score.key in ('brickfast','fossil-fuel','plus-ones')
    and jsonb_typeof(score.value)='number' and score.value>'0'::jsonb)
 ) into collection from orders;
 return stats || podium || collection;
end;$$;
revoke all on function public.gf_achievement_stats(uuid) from public, anon, authenticated;
grant execute on function public.gf_achievement_stats(uuid) to service_role;
notify pgrst,'reload schema';
