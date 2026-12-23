-- A single pending view and last receipt per account. Bonus XP never enters
-- player_experience. Existing purchases, levels and quote revisions are unchanged.
alter table gf_private.avatar_wallets
 add column bonus bigint not null default 0 check (bonus>=0),
 add column spot_id uuid,
 add column spot_started timestamptz,
 add column last_reward uuid;

create or replace function gf_private.avatar_store_wallet(p_actor uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('earned',coalesce(e.xp,0),'spent',coalesce(w.spent,0),
  'available',greatest(0,coalesce(e.xp,0)+coalesce(w.bonus,0)-coalesce(w.spent,0)),
  'bonus',coalesce(w.bonus,0),
  'level',1+coalesce(e.xp,0)/100,'revision',coalesce(w.revision,0))
 from public.gf_profiles p left join gf_private.player_experience e on e.user_id=p.user_id
 left join gf_private.avatar_wallets w on w.user_id=p.user_id where p.user_id=p_actor;
$$;

-- Use the same available XP for spending and receipts as for the store display.
create or replace function public.gf_avatar_store_purchase(p_actor uuid,p_quote uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare p public.gf_profiles; v_quote gf_private.avatar_quotes; w gf_private.avatar_wallets; old jsonb; earned bigint; v_settings gf_private.avatar_store_settings;
 items jsonb:='[]'; ids text[]:='{}'; slot text; v_tier text; picked text; shiny boolean; total integer; roll double precision; weight integer;
begin
 -- One lock order, shared with equip/delete. Every pack is one transaction.
 select * into v_settings from gf_private.avatar_store_settings where id for share;
 select * into p from public.gf_profiles where user_id=p_actor and name_chosen for update;
 if not found then raise exception 'profile_required';end if;
 old:=gf_private.avatar_receipt(p_actor,p_quote);
 if old is not null then return jsonb_build_object('receipt',old,'wallet',gf_private.avatar_store_wallet(p_actor),'replayed',true);end if;
 if p.avatar_delete_until>now() then raise exception 'avatar_locked';end if;
 if not v_settings.purchases_enabled then raise exception 'store_paused';end if;
 select * into v_quote from gf_private.avatar_quotes where id=p_quote and user_id=p_actor;
 if not found then raise exception 'store_quote_unavailable';end if;
 if v_quote.expires_at<=now() then raise exception 'store_quote_expired';end if;
 select * into w from gf_private.avatar_wallets where user_id=p_actor;
 if v_quote.catalog_version<>v_settings.catalog_version
 or v_quote.inventory_revision<>w.revision or v_quote.plan is distinct from gf_private.avatar_store_plan(p_actor,v_quote.pack,v_quote.avatar_id) then raise exception 'store_quote_stale';end if;
 select coalesce(xp,0)into earned from gf_private.player_experience where user_id=p_actor;
 earned:=coalesce(earned,0);
 if earned+w.bonus-w.spent<v_quote.cost then raise exception 'store_insufficient_xp';end if;
 for slot in select jsonb_array_elements_text(v_quote.plan->'slots') loop
  v_tier:=slot;
  if slot='Wildcard' then
   select sum(value::int)into total from jsonb_each_text(v_quote.plan->'weights');roll:=random()*total;
   foreach v_tier in array array['Common','Uncommon','Rare','Legendary'] loop
    weight:=(v_quote.plan->'weights'->>v_tier)::int;roll:=roll-weight;exit when roll<0;
   end loop;
  end if;
  select c.id into picked from gf_private.avatar_catalog c where c.tier=v_tier and c.drop_enabled and not(c.id=any(ids))
   and (v_quote.avatar_id is null or c.id=v_quote.avatar_id)
   and not exists(select 1 from gf_private.avatar_inventory i where i.user_id=p_actor and i.avatar_id=c.id)
   order by random() limit 1;
  if picked is null then raise exception 'store_quote_stale';end if;
  shiny:=random()<0.005;ids:=array_append(ids,picked);
  items:=items||jsonb_build_array(jsonb_build_object('id',picked,'tier',v_tier,'shiny',shiny));
 end loop;
 insert into gf_private.avatar_purchases(quote_id,user_id,cost,items,earned_at_purchase,available_after)
 values(v_quote.id,p_actor,v_quote.cost,items,earned,earned+w.bonus-w.spent-v_quote.cost);
 insert into gf_private.avatar_inventory(user_id,avatar_id,shiny,purchase_id)
 select p_actor,x->>'id',(x->>'shiny')::boolean,v_quote.id from jsonb_array_elements(items)x;
 update gf_private.avatar_wallets set spent=spent+v_quote.cost,revision=revision+1 where user_id=p_actor;
 return jsonb_build_object('receipt',gf_private.avatar_receipt(p_actor,v_quote.id),'wallet',gf_private.avatar_store_wallet(p_actor),'replayed',false);
end;
$$;

-- Fictional in-house spots only. Third-party ads require provider verification.
create function public.gf_avatar_store_spot(p_actor uuid,p_claim uuid) returns jsonb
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
 update gf_private.avatar_wallets set bonus=bonus+20,
  last_reward=p_claim,spot_id=null,spot_started=null where user_id=p_actor;
 return jsonb_build_object('replayed',false,'wallet',gf_private.avatar_store_wallet(p_actor));
end;
$$;
revoke all on function public.gf_avatar_store_spot(uuid,uuid) from public,anon,authenticated;
grant execute on function public.gf_avatar_store_spot(uuid,uuid) to service_role;
