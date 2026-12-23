-- Deploy the v3-capable renderer first. Entitlements are granted privately, never by handle here.
do $check$
begin
 if (select catalog_version from gf_private.avatar_store_settings where id for update) is distinct from 2 then
  raise exception 'Unexpected avatar catalog baseline';
 end if;
end
$check$;

alter table gf_private.avatar_catalog drop constraint avatar_catalog_tier_check,
 add constraint avatar_catalog_tier_check check (
  (id='stinky' and tier='Exclusive' and not drop_enabled)
  or (id<>'stinky' and tier in ('Free','Common','Uncommon','Rare','Legendary'))
 );
alter table gf_private.avatar_inventory add constraint avatar_no_gift_purchases check (avatar_id<>'stinky');

-- One permanent slot. Account deletion retires the gift instead of freeing it for another player.
create table gf_private.avatar_gifts(
 avatar_id text primary key references gf_private.avatar_catalog(id) check (avatar_id='stinky'),
 user_id uuid references public.gf_profiles(user_id) on delete set null
);
create index avatar_gifts_owner on gf_private.avatar_gifts(user_id);
alter table gf_private.avatar_gifts enable row level security;
revoke all on gf_private.avatar_gifts from public,anon,authenticated,service_role;
grant select on gf_private.avatar_gifts to service_role;

insert into gf_private.avatar_catalog(id,title,tier,drop_enabled) values ('stinky','Stinky','Exclusive',false);

create or replace function gf_private.avatar_owned_check() returns trigger
language plpgsql security invoker set search_path='' as $$
declare tier text;
begin
 if new.avatar_preset is not null then
  select c.tier into tier from gf_private.avatar_catalog c where c.id=new.avatar_preset;
  if tier is null then raise exception 'invalid_avatar';end if;
  if tier='Free' then if new.avatar_shiny then raise exception 'avatar_unowned';end if;
  elsif tier='Exclusive' then
   if new.avatar_shiny or not exists(
    select 1 from gf_private.avatar_gifts g where g.avatar_id=new.avatar_preset and g.user_id=new.user_id
   ) then raise exception 'avatar_unowned';end if;
  elsif not exists(select 1 from gf_private.avatar_inventory i where i.user_id=new.user_id and i.avatar_id=new.avatar_preset and (not new.avatar_shiny or i.shiny)) then raise exception 'avatar_unowned';end if;
 end if;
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
 foreach pack in array array['common','rare','legendary'] loop
  v_plan:=gf_private.avatar_store_plan(p_actor,pack);
  offers:=offers||jsonb_build_array(jsonb_build_object('pack',pack,'complete',v_plan is null,'cost',v_plan->'cost','slots',v_plan->'slots','weights',v_plan->'weights','count',v_plan->'count'));
 end loop;
 select quote_id into last_id from gf_private.avatar_purchases where user_id=p_actor order by purchased_at desc,quote_id limit 1;
 return jsonb_build_object('catalogVersion',(select catalog_version from gf_private.avatar_store_settings where id),
  'purchasesEnabled',(select purchases_enabled from gf_private.avatar_store_settings where id) and not coalesce(p.avatar_delete_until>now(),false),
  'wallet',gf_private.avatar_store_wallet(p_actor),'avatar',gf_private.avatar_value(p),'avatarVersion',p.avatar_version,
  'name',p.display_name,'offers',offers,
  'gifts',coalesce((select jsonb_agg(g.avatar_id) from gf_private.avatar_gifts g where g.user_id=p_actor),'[]'),
  'owned',coalesce((select jsonb_agg(jsonb_build_object('id',i.avatar_id,'shiny',i.shiny)order by i.acquired_at,i.avatar_id)from gf_private.avatar_inventory i where i.user_id=p_actor),'[]'),
  'singles',coalesce((select jsonb_agg(c.id order by c.title)from gf_private.avatar_catalog c where c.tier='Uncommon' and c.drop_enabled
   and not exists(select 1 from gf_private.avatar_inventory i where i.user_id=p_actor and i.avatar_id=c.id)
   and not exists(select 1 from gf_private.avatar_catalog higher where higher.tier in ('Rare','Legendary') and higher.drop_enabled
    and not exists(select 1 from gf_private.avatar_inventory i where i.user_id=p_actor and i.avatar_id=higher.id))),'[]'),
  'lastReceipt',gf_private.avatar_receipt(p_actor,last_id));
end;
$$;
