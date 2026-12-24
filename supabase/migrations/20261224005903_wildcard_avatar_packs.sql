-- Catalog v5. Existing receipts remain replayable. All old, unspent quotes
-- expire before the switch so nobody buys repeats on a no-duplicates preview.
do $$
begin
 update gf_private.avatar_store_settings set catalog_version=5 where id and catalog_version=4;
 if not found then raise exception 'Unexpected avatar catalog baseline'; end if;
end;
$$;

-- Every earlier inventory row came from exactly one pull. Retain its original
-- purchase and acquisition date even when a later pack unlocks the shiny.
alter table gf_private.avatar_inventory add column copies integer not null default 1 check (copies>0);

create or replace function gf_private.avatar_store_plan(p_actor uuid,p_pack text,p_avatar text default null) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare cost integer; featured text; weights jsonb;
begin
 if p_avatar is not null then return null; end if;
 case p_pack
  when 'common' then cost:=80; featured:='Wildcard';
  when 'uncommon' then cost:=125; featured:='Uncommon';
  when 'rare' then cost:=200; featured:='Rare';
  when 'legendary' then cost:=500; featured:='Legendary';
  else return null;
 end case;
 -- Even three identical rarity rolls must be fillable with distinct designs.
 if exists(select 1 from unnest(array['Common','Uncommon','Rare','Legendary']) t(tier)
    where (select count(*) from gf_private.avatar_catalog c where c.tier=t.tier and c.drop_enabled)<3)
 then return null; end if;
 weights:=case p_pack
  when 'legendary' then '{"Common":600,"Uncommon":270,"Rare":100,"Legendary":30}'::jsonb
  when 'rare' then '{"Common":780,"Uncommon":160,"Rare":50,"Legendary":10}'::jsonb
  else '{"Common":880,"Uncommon":90,"Rare":25,"Legendary":5}'::jsonb end;
 return jsonb_build_object('cost',cost,'slots',jsonb_build_array(featured,'Wildcard','Wildcard'),
  'weights',weights,'count',3);
end;
$$;

create or replace function gf_private.claim_first_shiny_avatar()returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if not new.shiny or (tg_op='UPDATE' and old.shiny) then return new;end if;
 -- The same purchase transaction creates inventory and the unique claim.
 -- Competing purchases wait; rolled-back openings cannot keep the award.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('gf_first_shiny_avatar',0));
 insert into gf_private.unique_achievement_claims(achievement,user_id,play_date,earned_at)
 values('first-glimmer',new.user_id,(now() at time zone 'America/Los_Angeles')::date,now())
 on conflict do nothing;
 return new;
end;$$;
drop trigger gf_first_shiny_avatar on gf_private.avatar_inventory;
create trigger gf_first_shiny_avatar after insert or update of shiny on gf_private.avatar_inventory
 for each row execute function gf_private.claim_first_shiny_avatar();

create or replace function gf_private.award_one_of_one() returns trigger
language plpgsql security invoker set search_path='' as $$
declare candidate text;
begin
 if not exists (select 1 from gf_private.avatar_quotes q where q.id=new.quote_id and q.user_id=new.user_id
                and q.avatar_id is null and q.pack in ('common','uncommon','rare','legendary')) then return new; end if;
 if not gf_private.roll_one_of_one() then return new; end if;
 for candidate in select c.id from gf_private.avatar_catalog c
  where c.tier='Exclusive' and c.id<>'stinky'
   and not exists(select 1 from gf_private.avatar_uniques u where u.avatar_id=c.id)
  order by random()
 loop
  -- If a simultaneous winner took this design, try the next remaining design.
  insert into gf_private.avatar_uniques(avatar_id,quote_id,user_id)
   values(candidate,new.quote_id,new.user_id) on conflict(avatar_id) do nothing;
  exit when found;
 end loop;
 return new;
end;
$$;

create or replace function public.gf_avatar_store_state(p_actor uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare p public.gf_profiles; offers jsonb:='[]'; v_plan jsonb; pack text; last_id uuid;
begin
 perform 1 from gf_private.avatar_store_settings where id for share;
 select * into p from public.gf_profiles where user_id=p_actor and name_chosen for share;
 if not found then raise exception 'profile_required';end if;
 foreach pack in array array['common','uncommon','rare','legendary'] loop
  v_plan:=gf_private.avatar_store_plan(p_actor,pack);
  offers:=offers||jsonb_build_array(jsonb_build_object('pack',pack,'complete',v_plan is null,'cost',v_plan->'cost','slots',v_plan->'slots','weights',v_plan->'weights','count',v_plan->'count'));
 end loop;
 select quote_id into last_id from gf_private.avatar_purchases where user_id=p_actor order by purchased_at desc,quote_id limit 1;
 return jsonb_build_object('catalogVersion',(select catalog_version from gf_private.avatar_store_settings where id),
  'purchasesEnabled',(select purchases_enabled from gf_private.avatar_store_settings where id) and not coalesce(p.avatar_delete_until>now(),false),
  'wallet',gf_private.avatar_store_wallet(p_actor),'avatar',gf_private.avatar_value(p),'avatarVersion',p.avatar_version,
  'name',p.display_name,'offers',offers,
  'gifts',coalesce((select jsonb_agg(g.avatar_id order by g.avatar_id) from (
   select avatar_id from gf_private.avatar_gifts where user_id=p_actor
   union all select avatar_id from gf_private.avatar_uniques where user_id=p_actor
  ) g),'[]'),
  'oneOfOnesLeft',(select count(*) from gf_private.avatar_catalog c where c.tier='Exclusive' and c.id<>'stinky'
   and not exists(select 1 from gf_private.avatar_uniques u where u.avatar_id=c.id)),
  'owned',coalesce((select jsonb_agg(jsonb_build_object('id',i.avatar_id,'shiny',i.shiny,'copies',i.copies)order by i.acquired_at,i.avatar_id)from gf_private.avatar_inventory i where i.user_id=p_actor),'[]'),
  'lastReceipt',gf_private.avatar_receipt(p_actor,last_id));
end;
$$;

create or replace function public.gf_avatar_store_purchase(p_actor uuid,p_quote uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare p public.gf_profiles; v_quote gf_private.avatar_quotes; w gf_private.avatar_wallets; old jsonb; earned bigint; v_settings gf_private.avatar_store_settings;
 items jsonb:='[]'; ids text[]:='{}'; slot text; v_tier text; picked text; rolled_shiny boolean; previous gf_private.avatar_inventory; total integer; roll double precision; weight integer;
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
   order by random() limit 1;
  if picked is null then raise exception 'store_quote_stale';end if;
  select * into previous from gf_private.avatar_inventory where user_id=p_actor and avatar_id=picked;
  rolled_shiny:=random()<0.005;
  ids:=array_append(ids,picked);
  -- Record the outcome at purchase, so reopening a receipt never relabels a new card.
  items:=items||jsonb_build_array(jsonb_build_object('id',picked,'tier',v_tier,'shiny',rolled_shiny,
   'copies',coalesce(previous.copies,0)+1,'hadShiny',coalesce(previous.shiny,false)));
 end loop;
 insert into gf_private.avatar_purchases(quote_id,user_id,cost,items,earned_at_purchase,available_after)
 values(v_quote.id,p_actor,v_quote.cost,items,earned,earned+w.bonus-w.spent-v_quote.cost);
 insert into gf_private.avatar_inventory as owned(user_id,avatar_id,shiny,purchase_id)
 select p_actor,x->>'id',(x->>'shiny')::boolean,v_quote.id from jsonb_array_elements(items)x
 on conflict (user_id,avatar_id) do update
 set copies=owned.copies+1, shiny=owned.shiny or excluded.shiny;
 update gf_private.avatar_wallets set spent=spent+v_quote.cost,revision=revision+1 where user_id=p_actor;
 return jsonb_build_object('receipt',gf_private.avatar_receipt(p_actor,v_quote.id),'wallet',gf_private.avatar_store_wallet(p_actor),'replayed',false);
end;
$$;
