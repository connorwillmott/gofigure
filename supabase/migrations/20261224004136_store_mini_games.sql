-- Private, account-bound state. A verified game credits the store bonus only.
alter table gf_private.avatar_wallets
 add column game_bests jsonb not null default '{}',
 add column mini_session jsonb,
 add column mini_receipt jsonb;

create or replace function gf_private.avatar_store_wallet(p_actor uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('earned',coalesce(e.xp,0),'spent',coalesce(w.spent,0),
  'available',greatest(0,coalesce(e.xp,0)+coalesce(w.bonus,0)-coalesce(w.spent,0)),
  'bonus',coalesce(w.bonus,0),'gameBests',coalesce(w.game_bests,'{}'::jsonb),
  'level',1+coalesce(e.xp,0)/100,'revision',coalesce(w.revision,0))
 from public.gf_profiles p left join gf_private.player_experience e on e.user_id=p.user_id
 left join gf_private.avatar_wallets w on w.user_id=p.user_id where p.user_id=p_actor;
$$;

-- The service fetches a checkpoint, simulates a bounded batch of inputs, then
-- commits only if its starting tick still matches. Never store raw input logs.
create function public.gf_avatar_mini_game(p_actor uuid,p_action text,p_id uuid,p_data jsonb) returns jsonb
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
  game_bests=game_bests||jsonb_build_object(game,greatest(record_xp,(game_bests->>game)::bigint))
 where user_id=p_actor;
 return jsonb_build_object('receipt',receipt,'wallet',gf_private.avatar_store_wallet(p_actor),'replayed',false);
end;
$$;
revoke all on function public.gf_avatar_mini_game(uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.gf_avatar_mini_game(uuid,text,uuid,jsonb) to service_role;
