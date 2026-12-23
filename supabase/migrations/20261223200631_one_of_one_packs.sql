-- Ship the v4 renderer first. A single insert advances the catalog and expires v3 previews.
do $release$
begin
 if (select catalog_version from gf_private.avatar_store_settings where id for update) is distinct from 3
    or (select count(*) from gf_private.avatar_catalog) <> 73 then
  raise exception 'Unexpected avatar catalog baseline';
 end if;
 alter table gf_private.avatar_catalog drop constraint avatar_catalog_tier_check,
  add constraint avatar_catalog_tier_check check (
   (id in ('stinky','the-oracle','the-sun-king','last-dragon') and tier='Exclusive' and not drop_enabled)
   or (id not in ('stinky','the-oracle','the-sun-king','last-dragon') and tier in ('Free','Common','Uncommon','Rare','Legendary'))
  );
 alter table gf_private.avatar_inventory add constraint avatar_no_bonus_purchases
  check (avatar_id not in ('the-oracle','the-sun-king','last-dragon'));
 insert into gf_private.avatar_catalog(id,title,tier,drop_enabled) values
 ('pocket-bread','Pocket Bread','Common',true),
 ('ripe-now','Ripe Now','Common',true),
 ('spilled-milk','Spilled Milk','Common',true),
 ('sour-mood','Sour Mood','Common',true),
 ('hot-stuff','Hot Stuff','Common',true),
 ('sock-puppet','Sock Puppet','Common',true),
 ('two-peas','Two Peas','Common',true),
 ('fresh-start','Fresh Start','Common',true),
 ('call-me-back','Call Me Back','Common',true),
 ('rent-a-pigeon','Rent-a-Pigeon','Common',true),
 ('party-bat','Party Bat','Uncommon',true),
 ('big-fan','Big Fan','Common',true),
 ('crab-apple','Crab Apple','Uncommon',true),
 ('goldfish-law','Goldfish Law','Uncommon',true),
 ('black-sheep','Black Sheep','Common',true),
 ('snack-bandit','Snack Bandit','Uncommon',true),
 ('always-watching','Always Watching','Uncommon',true),
 ('lawn-shark','Lawn Shark','Rare',true),
 ('bunny-slopes','Bunny Slopes','Uncommon',true),
 ('rolling-rice','Rolling Rice','Uncommon',true),
 ('moo-shot','Moo Shot','Rare',true),
 ('vinyl-richie','Vinyl Richie','Rare',true),
 ('fast-food','Fast Food','Uncommon',true),
 ('birds-arent-real','Birds Aren’t Real','Rare',true),
 ('hexapus','Hexapus','Rare',true),
 ('king-pin','King Pin','Uncommon',true),
 ('count-me-in','Count Me In','Uncommon',true),
 ('dino-mite','Dino Mite','Rare',true),
 ('wizard-lizard','Wizard Lizard','Rare',true),
 ('revenge-ant','Revenge Ant','Legendary',true),
 ('lasagna-lovers-u','Lasagna Lovers University','Legendary',true),
 ('the-oracle','The Oracle','Exclusive',false),
 ('the-sun-king','The Sun King','Exclusive',false),
 ('last-dragon','Last Dragon','Exclusive',false);
 if (select catalog_version from gf_private.avatar_store_settings where id) is distinct from 4 then
  raise exception 'Unexpected avatar catalog version';
 end if;
end
$release$;

-- One permanent slot per design. Deleting an account retires its prize without retaining its identity.
create table gf_private.avatar_uniques(
 avatar_id text primary key references gf_private.avatar_catalog(id) check (avatar_id in ('the-oracle','the-sun-king','last-dragon')),
 quote_id uuid unique,
 user_id uuid,
 foreign key(quote_id,user_id) references gf_private.avatar_purchases(quote_id,user_id) match full on delete set null
);
create index avatar_uniques_owner on gf_private.avatar_uniques(user_id);
alter table gf_private.avatar_uniques enable row level security;
revoke all on gf_private.avatar_uniques from public,anon,authenticated,service_role;
grant select,insert on gf_private.avatar_uniques to service_role;

create function gf_private.roll_one_of_one() returns boolean
language sql volatile security invoker set search_path='' as $$
 select random() < 0.0001;
$$;

-- Only a new pack purchase can roll. Replays read the same receipt, singles never roll.
create function gf_private.award_one_of_one() returns trigger
language plpgsql security invoker set search_path='' as $$
declare candidate text;
begin
 if not exists (select 1 from gf_private.avatar_quotes q where q.id=new.quote_id and q.user_id=new.user_id
                and q.pack in ('common','rare','legendary')) then return new; end if;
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
revoke all on function gf_private.roll_one_of_one(),gf_private.award_one_of_one() from public,anon,authenticated;
grant execute on function gf_private.roll_one_of_one(),gf_private.award_one_of_one() to service_role;
create trigger avatar_pack_bonus after insert on gf_private.avatar_purchases
 for each row execute function gf_private.award_one_of_one();

create or replace function gf_private.avatar_receipt(p_actor uuid,p_quote uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',p.quote_id,'pack',q.pack,'cost',p.cost,'items',p.items,
 'earnedAtPurchase',p.earned_at_purchase,'availableAfter',p.available_after,'purchasedAt',p.purchased_at)
 || case when u.avatar_id is null then '{}'::jsonb else jsonb_build_object('oneOfOne',u.avatar_id) end
 from gf_private.avatar_purchases p join gf_private.avatar_quotes q on q.id=p.quote_id
 left join gf_private.avatar_uniques u on u.quote_id=p.quote_id and u.user_id=p.user_id
 where p.quote_id=p_quote and p.user_id=p_actor;
$$;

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
    union all
    select 1 from gf_private.avatar_uniques u where u.avatar_id=new.avatar_preset and u.user_id=new.user_id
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
  'gifts',coalesce((select jsonb_agg(g.avatar_id order by g.avatar_id) from (
   select avatar_id from gf_private.avatar_gifts where user_id=p_actor
   union all select avatar_id from gf_private.avatar_uniques where user_id=p_actor
  ) g),'[]'),
  'oneOfOnesLeft',(select count(*) from gf_private.avatar_catalog c where c.tier='Exclusive' and c.id<>'stinky'
   and not exists(select 1 from gf_private.avatar_uniques u where u.avatar_id=c.id)),
  'owned',coalesce((select jsonb_agg(jsonb_build_object('id',i.avatar_id,'shiny',i.shiny)order by i.acquired_at,i.avatar_id)from gf_private.avatar_inventory i where i.user_id=p_actor),'[]'),
  'singles',coalesce((select jsonb_agg(c.id order by c.title)from gf_private.avatar_catalog c where c.tier='Uncommon' and c.drop_enabled
   and not exists(select 1 from gf_private.avatar_inventory i where i.user_id=p_actor and i.avatar_id=c.id)
   and not exists(select 1 from gf_private.avatar_catalog higher where higher.tier in ('Rare','Legendary') and higher.drop_enabled
    and not exists(select 1 from gf_private.avatar_inventory i where i.user_id=p_actor and i.avatar_id=higher.id))),'[]'),
  'lastReceipt',gf_private.avatar_receipt(p_actor,last_id));
end;
$$;
