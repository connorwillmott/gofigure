-- Award progress on confirmed rewards only. The shared bonus used to mix ads
-- and game winnings at the old rate of 20 XP per ad. Recover exact ad-only totals and conservative lower bounds
-- elsewhere. No historical duration was kept.
alter table gf_private.avatar_wallets
 add column ads_watched bigint not null default 0 check(ads_watched>=0),
 add column mini_runs bigint not null default 0 check(mini_runs>=0),
 add column mini_ticks bigint not null default 0 check(mini_ticks>=0);
update gf_private.avatar_wallets w set
 ads_watched=case when last_reward is null then 0 when game_bests='{}'::jsonb then bonus/20 else 1 end,
 mini_runs=(select count(*) from jsonb_object_keys(w.game_bests))
 where last_reward is not null or game_bests<>'{}'::jsonb;

create or replace function public.gf_avatar_store_spot(p_actor uuid,p_claim uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 settings gf_private.avatar_store_settings;
 profile public.gf_profiles;
 w gf_private.avatar_wallets;
 moment timestamptz;
begin
 select * into settings from gf_private.avatar_store_settings where id for share;
 select * into profile from public.gf_profiles where user_id=p_actor and name_chosen for update;
 if not found then raise exception 'profile_required'; end if;
 if profile.avatar_delete_until>now() then raise exception 'avatar_locked'; end if;
 insert into gf_private.avatar_wallets(user_id) values(p_actor) on conflict do nothing;
 select * into strict w from gf_private.avatar_wallets where user_id=p_actor for update;
 if p_claim=w.last_reward then
  return jsonb_build_object('replayed',true,'wallet',gf_private.avatar_store_wallet(p_actor));
 end if;
 if settings.purchases_enabled is not true then raise exception 'store_paused'; end if;
 moment:=clock_timestamp();
 if p_claim is null then
  -- Starting again invalidates the previous unfinished view across devices.
  update gf_private.avatar_wallets set spot_id=gen_random_uuid(),spot_started=moment
   where user_id=p_actor returning * into w;
  return jsonb_build_object('id',w.spot_id);
 end if;
 if p_claim is distinct from w.spot_id or w.spot_started is null
    or moment>=w.spot_started+interval '30 minutes' then raise exception 'store_spot_expired'; end if;
 if moment<w.spot_started+interval '15 seconds' then raise exception 'store_spot_early'; end if;
 update gf_private.avatar_wallets set bonus=bonus+15,ads_watched=ads_watched+1,
  last_reward=p_claim,spot_id=null,spot_started=null where user_id=p_actor;
 return jsonb_build_object('replayed',false,'wallet',gf_private.avatar_store_wallet(p_actor));
end;
$$;
-- The service fetches a checkpoint, simulates a bounded batch of inputs, then
-- commits only if its starting tick still matches. Never store raw input logs.
create or replace function public.gf_avatar_mini_game(p_actor uuid,p_action text,p_id uuid,p_data jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 enabled boolean;
 profile public.gf_profiles;
 w gf_private.avatar_wallets;
 s jsonb;
 game text;
 last_tick bigint;
 amount bigint;
 record_xp bigint;
 receipt jsonb;
begin
 select purchases_enabled into enabled from gf_private.avatar_store_settings where id for share;
 select * into profile from public.gf_profiles where user_id=p_actor and name_chosen for update;
 if not found then raise exception 'profile_required';end if;
 if profile.avatar_delete_until>now() then raise exception 'avatar_locked';end if;
 insert into gf_private.avatar_wallets(user_id) values(p_actor) on conflict do nothing;
 select * into strict w from gf_private.avatar_wallets where user_id=p_actor for update;
 if p_id::text=w.mini_receipt->>'id' then
  return jsonb_build_object('receipt',w.mini_receipt,'wallet',gf_private.avatar_store_wallet(p_actor),'replayed',true);
 end if;
 if enabled is not true then raise exception 'store_paused';end if;
 if p_action='start' then
  game:=p_data->>'game';
  if game is null or game not in ('plus-ones','brickfast','fossil-fuel') then raise exception 'game_invalid';end if;
  s:=jsonb_build_object('id',gen_random_uuid(),'game',game,'seed',floor(random()*4294967296)::bigint,'started',clock_timestamp(),'tick',0);
  update gf_private.avatar_wallets set mini_session=s where user_id=p_actor;
  return s - 'started';
 end if;
 s:=w.mini_session;
 if p_id is null or s->>'id' is distinct from p_id::text then raise exception 'game_replaced';end if;
 if p_action='read' then return s - 'started';end if;
 if p_action is distinct from 'save' or (p_data->>'from')::bigint is distinct from (s->>'tick')::bigint then
  raise exception 'game_invalid';
 end if;
 last_tick:=(p_data->>'tick')::bigint;
 if last_tick is null or last_tick<=(s->>'tick')::bigint or last_tick>(s->>'tick')::bigint+36000 then raise exception 'game_invalid';end if;
 if last_tick>120*extract(epoch from clock_timestamp()-(s->>'started')::timestamptz)+2 then raise exception 'store_spot_early';end if;
 record_xp:=(p_data->>'best')::bigint;
 if not coalesce((p_data->>'final')::boolean,false) then
  update gf_private.avatar_wallets set mini_session=s||jsonb_build_object('tick',last_tick,'best',record_xp,'state',p_data->'state') where user_id=p_actor;
  return jsonb_build_object('tick',last_tick);
 end if;
 game:=s->>'game';
 amount:=(p_data->>'xp')::bigint;
 if amount is null or amount<=0 or record_xp is null or record_xp not between 1 and amount then raise exception 'game_invalid';end if;
 receipt:=jsonb_build_object('id',p_id,'game',game,'xp',amount,'score',p_data->>'score','best',record_xp);
 update gf_private.avatar_wallets set bonus=bonus+amount,mini_session=null,mini_receipt=receipt,
  mini_runs=mini_runs+coalesce((p_data#>>'{state,runs}')::bigint,1),
  mini_ticks=mini_ticks+coalesce((p_data#>>'{state,activeTicks}')::bigint,0),
  game_bests=game_bests||jsonb_build_object(game,greatest(record_xp,(game_bests->>game)::bigint))
 where user_id=p_actor;
 return jsonb_build_object('receipt',receipt,'wallet',gf_private.avatar_store_wallet(p_actor),'replayed',false);
end;
$$;
create or replace function gf_private.avatar_achievement_counts(p_actor uuid)returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
 if p_actor is null or not exists(select 1 from public.gf_profiles where user_id=p_actor)
 then raise exception 'profile_required';end if;
 return(select jsonb_build_object(
  'adsWatched',coalesce((select ads_watched from gf_private.avatar_wallets where user_id=p_actor),0),
  'miniRuns',coalesce((select mini_runs from gf_private.avatar_wallets where user_id=p_actor),0),
  'miniMinutes',coalesce((select mini_ticks/7200 from gf_private.avatar_wallets where user_id=p_actor),0),
  'mostCopies',coalesce(max(i.copies),0),
  'commonAvatars',count(*)filter(where c.tier='Common'),
  'uncommonAvatars',count(*)filter(where c.tier='Uncommon'),
  'rareAvatars',count(*)filter(where c.tier='Rare'),
  'legendaryAvatars',count(*)filter(where c.tier='Legendary'),
  'shinyAvatars',count(*)filter(where i.shiny),
  'firstShinyAvatar',(select count(*)from gf_private.unique_achievement_claims where achievement='first-glimmer' and user_id=p_actor)
 )from gf_private.avatar_inventory i join gf_private.avatar_catalog c on c.id=i.avatar_id
 where i.user_id=p_actor and c.tier<>'Free');
end;$$;
