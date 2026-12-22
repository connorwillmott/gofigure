-- Local preparation only. Purchases remain disabled until explicitly enabled.
-- Existing XP, levels, game scores and avatar choices are not recalculated.
create table gf_private.avatar_catalog(
 id text primary key check(id ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
 title text not null check(length(title) between 1 and 80),
 tier text not null check(tier in ('Free','Common','Uncommon','Rare','Legendary')),
 drop_enabled boolean not null default true
);
insert into gf_private.avatar_catalog(id,title,tier) values
('cool-globe','Cool globe','Free'),
('lucky-duck','Lucky duck','Free'),
('space-cadet','Space cadet','Free'),
('good-egg','Good egg','Free'),
('big-brain','Big brain','Free'),
('night-owl','Night owl','Free'),
('ghost-mode','Ghost mode','Free'),
('cat-person','Cat person','Free'),
('hot-dog','Hot dog','Free'),
('double-six','Double six','Free'),
('couch-potato','Couch potato','Free'),
('bookworm','Bookworm','Free'),
('big-cheese','Big cheese','Free'),
('slow-starter','Slow starter','Free'),
('top-banana','Top banana','Free'),
('small-fry','Small fry','Free'),
('busy-bee','Busy bee','Free'),
('wild-card','Wild card','Free'),
('early-bird','Early bird','Free'),
('coffee-break','Coffee break','Free'),
('leap-year','Leap year','Uncommon'),
('butter-up','Butter up','Common'),
('star-player','Star player','Rare'),
('quiz-bot','Quiz bot','Legendary'),
('whale-done','Whale done','Uncommon'),
('bright-idea','Bright idea','Common'),
('pop-quiz','Pop quiz','Common'),
('fast-track','Fast track','Common'),
('fun-guy','Fun guy','Uncommon'),
('on-point','On point','Common'),
('snappy','Snappy','Rare'),
('eight-ball','Eight ball','Uncommon'),
('double-take','Double take','Common'),
('eye-spy','Eye spy','Rare'),
('hot-streak','Hot streak','Legendary'),
('chill-out','Chill out','Common'),
('big-puff','Big puff','Uncommon'),
('moon-nap','Moon nap','Rare'),
('number-one','Number one','Common'),
('good-vibes','Good vibes','Rare'),
('seal-deal','Seal deal','Uncommon'),
('deep-dish','Deep dish','Common'),
('game-on','Game on','Uncommon'),
('rain-check','Rain check','Common'),
('swish','Swish','Common'),
('sly-fox','Sly fox','Legendary'),
('photo-finish','Photo finish','Uncommon'),
('good-sport','Good sport','Common'),
('bullseye','Bullseye','Uncommon'),
('sweet-tooth','Sweet tooth','Common'),
('day-dream','Day dream','Common'),
('good-knight','Good knight','Rare'),
('stack-attack','Stack attack','Common'),
('all-ears','All ears','Uncommon'),
('high-score','High score','Uncommon'),
('air-mail','Air mail','Common'),
('top-hat','Top hat','Common'),
('many-hands','Many hands','Rare'),
('cup-winner','Cup winner','Uncommon'),
('prickly','Prickly','Common'),
('disco-otter','Disco Otter','Legendary'),
('millennial-mustache','Millennial Mustache','Rare');

create table gf_private.avatar_store_settings(
 id boolean primary key default true check(id),
 catalog_version integer not null check(catalog_version>0),
 purchases_enabled boolean not null default false
);
insert into gf_private.avatar_store_settings values(true,1,false);
create table gf_private.avatar_wallets(
 user_id uuid primary key references public.gf_profiles(user_id) on delete cascade,
 spent bigint not null default 0 check(spent>=0),
 revision bigint not null default 0 check(revision>=0)
);
create table gf_private.avatar_quotes(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.gf_profiles(user_id) on delete cascade,
 catalog_version integer not null,
 inventory_revision bigint not null,
 pack text not null check(pack in ('common','rare','legendary','uncommon')),
 avatar_id text references gf_private.avatar_catalog(id),
 cost integer not null check(cost>0),
 plan jsonb not null,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '10 minutes',
 unique(id,user_id)
);
create index avatar_quotes_owner on gf_private.avatar_quotes(user_id,expires_at);
create index avatar_quotes_avatar on gf_private.avatar_quotes(avatar_id) where avatar_id is not null;
create table gf_private.avatar_purchases(
 quote_id uuid primary key,
 user_id uuid not null references public.gf_profiles(user_id) on delete cascade,
 cost integer not null check(cost>0),
 items jsonb not null check(jsonb_typeof(items)='array' and jsonb_array_length(items) between 1 and 3),
 earned_at_purchase bigint not null check(earned_at_purchase>=0),
 available_after bigint not null check(available_after>=0),
 purchased_at timestamptz not null default now(),
 foreign key(quote_id,user_id) references gf_private.avatar_quotes(id,user_id) on delete cascade,
 unique(quote_id,user_id)
);
create table gf_private.avatar_inventory(
 user_id uuid not null references public.gf_profiles(user_id) on delete cascade,
 avatar_id text not null references gf_private.avatar_catalog(id),
 shiny boolean not null default false,
 purchase_id uuid not null,
 acquired_at timestamptz not null default now(),
 primary key(user_id,avatar_id),
 foreign key(purchase_id,user_id) references gf_private.avatar_purchases(quote_id,user_id) on delete cascade
);
create index avatar_purchases_owner on gf_private.avatar_purchases(user_id,purchased_at desc);
create index avatar_inventory_avatar on gf_private.avatar_inventory(avatar_id);
create index avatar_inventory_receipt on gf_private.avatar_inventory(purchase_id,user_id);
alter table gf_private.avatar_catalog enable row level security;
alter table gf_private.avatar_store_settings enable row level security;
alter table gf_private.avatar_wallets enable row level security;
alter table gf_private.avatar_quotes enable row level security;
alter table gf_private.avatar_purchases enable row level security;
alter table gf_private.avatar_inventory enable row level security;
revoke all on gf_private.avatar_catalog,gf_private.avatar_store_settings,gf_private.avatar_wallets,gf_private.avatar_quotes,gf_private.avatar_purchases,gf_private.avatar_inventory from public,anon,authenticated;
grant select on gf_private.avatar_catalog,gf_private.avatar_store_settings to service_role;
-- Postgres row-share locks require UPDATE on one column. This grants only the
-- permanently-true identity column; service_role cannot change rollout/version.
grant update(id) on gf_private.avatar_store_settings to service_role;
grant select,insert,update,delete on gf_private.avatar_wallets,gf_private.avatar_quotes,gf_private.avatar_purchases,gf_private.avatar_inventory to service_role;

-- One announcement per account, also suppressed by a real store-page visit.
-- Reading the wallet for the existing picture picker is not a store visit.
create table gf_private.avatar_store_notices(
 user_id uuid primary key references public.gf_profiles(user_id) on delete cascade,
 visited_at timestamptz,
 announced_at timestamptz,
 check(visited_at is not null or announced_at is not null)
);
alter table gf_private.avatar_store_notices enable row level security;
revoke all on gf_private.avatar_store_notices from public,anon,authenticated;
grant select,insert,update on gf_private.avatar_store_notices to service_role;

create function public.gf_avatar_store_notice(p_actor uuid,p_action text default 'check') returns jsonb
language plpgsql security invoker set search_path='' as $$
declare p public.gf_profiles; enabled boolean; visited boolean; shown boolean; offered integer;
begin
 if p_action is null or p_action not in ('check','claim','visit') then raise exception 'invalid_store_notice';end if;
 select purchases_enabled into enabled from gf_private.avatar_store_settings where id for share;
 if p_action='check' then
  select * into p from public.gf_profiles where user_id=p_actor and name_chosen;
 else
  select * into p from public.gf_profiles where user_id=p_actor and name_chosen for update;
 end if;
 if not found or p.avatar_delete_until>now() then return jsonb_build_object('eligible',false,'claimed',false);end if;
 if p_action='visit' then
  insert into gf_private.avatar_store_notices(user_id,visited_at)values(p_actor,now())
   on conflict(user_id)do update set visited_at=coalesce(avatar_store_notices.visited_at,excluded.visited_at);
 end if;
 select coalesce(bool_or(visited_at is not null),false),coalesce(bool_or(announced_at is not null),false)
  into visited,shown from gf_private.avatar_store_notices where user_id=p_actor;
 -- Earlier previews/purchases count too, including before visit tracking existed.
 visited:=visited or exists(select 1 from gf_private.avatar_quotes where user_id=p_actor);
 if not enabled or visited or shown then return jsonb_build_object('eligible',false,'claimed',false,'visited',visited,'shown',shown);end if;
 if p_action='claim' then
  insert into gf_private.avatar_store_notices(user_id,announced_at)values(p_actor,now())on conflict do nothing;
  get diagnostics offered=row_count;
  return jsonb_build_object('eligible',offered=1,'claimed',offered=1,'visited',false,'shown',true);
 end if;
 return jsonb_build_object('eligible',true,'claimed',false,'visited',false,'shown',false);
end;
$$;
revoke all on function public.gf_avatar_store_notice(uuid,text) from public,anon,authenticated;
grant execute on function public.gf_avatar_store_notice(uuid,text) to service_role;

create function gf_private.avatar_catalog_version() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 -- Acquire the control-row lock before changing any catalog rows. Readers use
 -- FOR SHARE on that row, so an opening cannot span half a catalog release.
 update gf_private.avatar_store_settings set catalog_version=catalog_version+1 where id;
 return null;
end;
$$;
create function gf_private.avatar_catalog_identity() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='DELETE' then raise exception 'catalog_identity_immutable';end if;
 if tg_op='UPDATE' and(new.id is distinct from old.id or new.tier is distinct from old.tier)then raise exception 'catalog_identity_immutable';end if;
 return new;
end;
$$;
create trigger avatar_catalog_version before insert or update or delete on gf_private.avatar_catalog for each statement execute function gf_private.avatar_catalog_version();
create trigger avatar_catalog_identity before update or delete on gf_private.avatar_catalog for each row execute function gf_private.avatar_catalog_identity();
revoke all on function gf_private.avatar_catalog_version(),gf_private.avatar_catalog_identity() from public,anon,authenticated,service_role;

create function gf_private.avatar_store_wallet(p_actor uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('earned',coalesce(e.xp,0),'spent',coalesce(w.spent,0),
  'available',greatest(0,coalesce(e.xp,0)-coalesce(w.spent,0)),
  'level',1+coalesce(e.xp,0)/100,'revision',coalesce(w.revision,0))
 from public.gf_profiles p left join gf_private.player_experience e on e.user_id=p.user_id
 left join gf_private.avatar_wallets w on w.user_id=p.user_id where p.user_id=p_actor;
$$;

create function gf_private.avatar_store_plan(p_actor uuid,p_pack text,p_avatar text default null) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare counts jsonb; remaining_counts jsonb; recipe text[]; slots text[]:='{}'; v_tier text; n integer; weights jsonb:='{}';
 total_weight integer:=0; cost numeric:=0; eligible jsonb;
begin
 select coalesce(jsonb_object_agg(x.tier,x.count),'{}') into counts from (
  select c.tier,count(*)::integer as count from gf_private.avatar_catalog c
  where c.tier<>'Free' and c.drop_enabled and not exists(select 1 from gf_private.avatar_inventory i where i.user_id=p_actor and i.avatar_id=c.id)
  group by c.tier
 )x;
 select coalesce(jsonb_agg(c.id order by c.id),'[]') into eligible from gf_private.avatar_catalog c
 where c.tier<>'Free' and c.drop_enabled and not exists(select 1 from gf_private.avatar_inventory i where i.user_id=p_actor and i.avatar_id=c.id);
 if p_pack='uncommon' then
  if p_avatar is null or coalesce((counts->>'Rare')::int,0)+coalesce((counts->>'Legendary')::int,0)>0 or not exists(
   select 1 from gf_private.avatar_catalog c where c.id=p_avatar and c.tier='Uncommon' and c.drop_enabled
   and not exists(select 1 from gf_private.avatar_inventory i where i.user_id=p_actor and i.avatar_id=c.id)
  ) then return null;end if;
  return jsonb_build_object('cost',55,'slots',jsonb_build_array('Uncommon'),'weights','{}'::jsonb,'count',1,'eligible',eligible,'avatarId',p_avatar);
 end if;
 if p_avatar is not null or p_pack not in ('common','rare','legendary') then return null;end if;
 v_tier:=case p_pack when 'common' then 'Common' when 'rare' then 'Rare' else 'Legendary' end;
 if coalesce((counts->>v_tier)::integer,0)=0 then return null;end if;
 recipe:=case p_pack when 'common' then array['Common','Common'] when 'rare' then array['Rare','Uncommon'] else array['Uncommon','Rare','Legendary'] end;
 remaining_counts:=counts;
 foreach v_tier in array recipe loop
  n:=coalesce((remaining_counts->>v_tier)::integer,0);
  if n>0 then slots:=array_append(slots,v_tier);remaining_counts:=jsonb_set(remaining_counts,array[v_tier],to_jsonb(n-1));end if;
 end loop;
 if p_pack in ('common','rare') then
  weights:=case p_pack when 'common' then '{"Common":880,"Uncommon":90,"Rare":25,"Legendary":5}'::jsonb else '{"Common":780,"Uncommon":160,"Rare":50,"Legendary":10}'::jsonb end;
  foreach v_tier in array array['Common','Uncommon','Rare','Legendary'] loop
   if coalesce((remaining_counts->>v_tier)::integer,0)=0 then weights:=jsonb_set(weights,array[v_tier],'0');end if;
   total_weight:=total_weight+(weights->>v_tier)::integer;
  end loop;
  if total_weight>0 then slots:=array_append(slots,'Wildcard');end if;
 end if;
 foreach v_tier in array slots loop
  cost:=cost+case v_tier when 'Common' then 80::numeric/3 when 'Wildcard' then 80::numeric/3 when 'Uncommon' then 55 when 'Rare' then 118 else 327 end;
 end loop;
 return jsonb_build_object('cost',round(cost)::int,'slots',to_jsonb(slots),'weights',weights,'count',cardinality(slots),'eligible',eligible);
end;
$$;

create function gf_private.avatar_receipt(p_actor uuid,p_quote uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',p.quote_id,'pack',q.pack,'cost',p.cost,'items',p.items,
 'earnedAtPurchase',p.earned_at_purchase,'availableAfter',p.available_after,'purchasedAt',p.purchased_at)
 from gf_private.avatar_purchases p join gf_private.avatar_quotes q on q.id=p.quote_id
 where p.quote_id=p_quote and p.user_id=p_actor;
$$;

create function public.gf_avatar_store_state(p_actor uuid) returns jsonb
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
  'owned',coalesce((select jsonb_agg(jsonb_build_object('id',i.avatar_id,'shiny',i.shiny)order by i.acquired_at,i.avatar_id)from gf_private.avatar_inventory i where i.user_id=p_actor),'[]'),
  'singles',coalesce((select jsonb_agg(c.id order by c.title)from gf_private.avatar_catalog c where c.tier='Uncommon' and c.drop_enabled
   and not exists(select 1 from gf_private.avatar_inventory i where i.user_id=p_actor and i.avatar_id=c.id)
   and not exists(select 1 from gf_private.avatar_catalog higher where higher.tier in ('Rare','Legendary') and higher.drop_enabled
    and not exists(select 1 from gf_private.avatar_inventory i where i.user_id=p_actor and i.avatar_id=higher.id))),'[]'),
  'lastReceipt',gf_private.avatar_receipt(p_actor,last_id));
end;
$$;

create function public.gf_avatar_store_quote(p_actor uuid,p_pack text,p_avatar text,p_version integer) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare p public.gf_profiles; v_plan jsonb; v_quote gf_private.avatar_quotes; v integer; rev bigint; v_settings gf_private.avatar_store_settings;
begin
 select * into v_settings from gf_private.avatar_store_settings where id for share;
 select * into p from public.gf_profiles where user_id=p_actor and name_chosen for update;
 if not found then raise exception 'profile_required';end if;
 if p.avatar_delete_until>now() then raise exception 'avatar_locked';end if;
 if not v_settings.purchases_enabled then raise exception 'store_paused';end if;
 v:=v_settings.catalog_version;
 if p_version is distinct from v then raise exception 'store_catalog_changed';end if;
 insert into gf_private.avatar_wallets(user_id)values(p_actor)on conflict do nothing;
 select revision into rev from gf_private.avatar_wallets where user_id=p_actor;
 v_plan:=gf_private.avatar_store_plan(p_actor,p_pack,p_avatar);
 if v_plan is null then raise exception 'store_pack_unavailable';end if;
 -- Expired, unfulfilled quotes are disposable; fulfilled receipts are retained.
 delete from gf_private.avatar_quotes expired_quote where expired_quote.user_id=p_actor and expired_quote.expires_at<now()-interval '1 day'
 and not exists(select 1 from gf_private.avatar_purchases r where r.quote_id=expired_quote.id);
 select * into v_quote from gf_private.avatar_quotes a where a.user_id=p_actor and a.pack=p_pack and a.avatar_id is not distinct from p_avatar
 and a.inventory_revision=rev and a.catalog_version=v and a.plan=v_plan and a.expires_at>now()
 and not exists(select 1 from gf_private.avatar_purchases r where r.quote_id=a.id) order by a.created_at desc limit 1;
 if not found then
  if(select count(*)from gf_private.avatar_quotes a where a.user_id=p_actor and a.inventory_revision=rev and a.expires_at>now()
   and not exists(select 1 from gf_private.avatar_purchases r where r.quote_id=a.id))>=20 then raise exception 'store_quote_limit';end if;
  insert into gf_private.avatar_quotes(user_id,catalog_version,inventory_revision,pack,avatar_id,cost,plan)
  values(p_actor,v,rev,p_pack,p_avatar,(v_plan->>'cost')::int,v_plan)returning * into v_quote;
 end if;
 return jsonb_build_object('id',v_quote.id,'pack',v_quote.pack,'avatarId',v_quote.avatar_id,'cost',v_quote.cost,'slots',v_quote.plan->'slots','weights',v_quote.plan->'weights',
  'count',v_quote.plan->'count','catalogVersion',v_quote.catalog_version,'expiresAt',v_quote.expires_at,'wallet',gf_private.avatar_store_wallet(p_actor));
end;
$$;

create function public.gf_avatar_store_purchase(p_actor uuid,p_quote uuid) returns jsonb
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
 if earned-w.spent<v_quote.cost then raise exception 'store_insufficient_xp';end if;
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
 values(v_quote.id,p_actor,v_quote.cost,items,earned,earned-w.spent-v_quote.cost);
 insert into gf_private.avatar_inventory(user_id,avatar_id,shiny,purchase_id)
 select p_actor,x->>'id',(x->>'shiny')::boolean,v_quote.id from jsonb_array_elements(items)x;
 update gf_private.avatar_wallets set spent=spent+v_quote.cost,revision=revision+1 where user_id=p_actor;
 return jsonb_build_object('receipt',gf_private.avatar_receipt(p_actor,v_quote.id),'wallet',gf_private.avatar_store_wallet(p_actor),'replayed',false);
end;
$$;

-- Every shared avatar surface can present an owned shiny. Free presets stay free.
alter table public.gf_profiles add column avatar_shiny boolean not null default false;
alter table public.gf_profiles drop constraint gf_avatar_choice,
 add constraint gf_avatar_choice check(
 not(avatar_preset is not null and avatar_path is not null)
 and (avatar_path is null or avatar_path ~ ('^'||player_id::text||'/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.]jpg$'))
 and (not avatar_shiny or avatar_preset is not null) and avatar_version>=0),
 add constraint gf_avatar_catalog foreign key(avatar_preset)references gf_private.avatar_catalog(id);
create index gf_avatar_preset_idx on public.gf_profiles(avatar_preset) where avatar_preset is not null;

create function gf_private.avatar_owned_check() returns trigger
language plpgsql security invoker set search_path='' as $$
declare tier text;
begin
 if new.avatar_preset is not null then
  select c.tier into tier from gf_private.avatar_catalog c where c.id=new.avatar_preset;
  if tier is null then raise exception 'invalid_avatar';end if;
  if tier='Free' then if new.avatar_shiny then raise exception 'avatar_unowned';end if;
  elsif not exists(select 1 from gf_private.avatar_inventory i where i.user_id=new.user_id and i.avatar_id=new.avatar_preset and (not new.avatar_shiny or i.shiny)) then raise exception 'avatar_unowned';end if;
 end if;
 return new;
end;
$$;
create trigger gf_avatar_owned before insert or update of avatar_preset,avatar_shiny,user_id on public.gf_profiles for each row execute function gf_private.avatar_owned_check();

create or replace function gf_private.avatar_value(p public.gf_profiles) returns jsonb
language sql stable security invoker set search_path='' as $$
 select case when p.avatar_delete_until>now() then jsonb_build_object('kind','initials') when p.avatar_path is not null then jsonb_build_object('kind','photo','path',p.avatar_path)
 when p.avatar_preset is not null then jsonb_build_object('kind','preset','id',p.avatar_preset)||case when p.avatar_shiny then '{"shiny":true}'::jsonb else '{}'::jsonb end
 else jsonb_build_object('kind','initials')end;
$$;
create or replace function public.gf_avatar_preferences(p_actor uuid,p_kind text default null,p_value text default null,p_expected integer default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare p public.gf_profiles;old_path text;
begin
 select * into p from public.gf_profiles where user_id=p_actor and name_chosen for update;
 if not found then raise exception 'profile_required';end if;
 old_path:=p.avatar_path;
 if p_kind is not null then
  if p.avatar_delete_until>now()then raise exception 'avatar_locked';end if;
  if p_expected is null or p_expected<>p.avatar_version then raise exception 'avatar_conflict';end if;
  if p_kind not in ('initials','preset','photo')or(p_kind='initials'and p_value is not null)or(p_kind<>'initials'and p_value is null)then raise exception 'invalid_avatar';end if;
  update public.gf_profiles set avatar_preset=case when p_kind='preset'then p_value end,
   avatar_path=case when p_kind='photo'then p_value end,
   avatar_shiny=case when p_kind='preset'and p_value=p.avatar_preset then p.avatar_shiny else false end,
   avatar_version=avatar_version+1 where user_id=p_actor returning * into p;
 end if;
 return jsonb_build_object('avatar',gf_private.avatar_value(p),'version',p.avatar_version,'locked',coalesce(p.avatar_delete_until>now(),false),'playerId',p.player_id,'name',p.display_name,'previousPath',old_path);
end;
$$;
create function public.gf_avatar_store_equip(p_actor uuid,p_avatar text,p_shiny boolean,p_expected integer) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare p public.gf_profiles;old_path text;
begin
 select * into p from public.gf_profiles where user_id=p_actor and name_chosen for update;
 if not found then raise exception 'profile_required';end if;
 if p.avatar_delete_until>now()then raise exception 'avatar_locked';end if;
 if p_expected is distinct from p.avatar_version then raise exception 'avatar_conflict';end if;
 if p_avatar is null or p_shiny is null then raise exception 'invalid_avatar';end if;
 old_path:=p.avatar_path;
 update public.gf_profiles set avatar_preset=p_avatar,avatar_path=null,avatar_shiny=p_shiny,avatar_version=avatar_version+1 where user_id=p_actor returning * into p;
 return jsonb_build_object('avatar',gf_private.avatar_value(p),'version',p.avatar_version,'playerId',p.player_id,'name',p.display_name,'previousPath',old_path);
end;
$$;
revoke all on function gf_private.avatar_store_wallet(uuid),gf_private.avatar_store_plan(uuid,text,text),gf_private.avatar_receipt(uuid,uuid),gf_private.avatar_owned_check(),public.gf_avatar_store_state(uuid),public.gf_avatar_store_quote(uuid,text,text,integer),public.gf_avatar_store_purchase(uuid,uuid),public.gf_avatar_store_equip(uuid,text,boolean,integer) from public,anon,authenticated;
grant execute on function gf_private.avatar_store_wallet(uuid),gf_private.avatar_store_plan(uuid,text,text),gf_private.avatar_receipt(uuid,uuid),gf_private.avatar_owned_check(),public.gf_avatar_store_state(uuid),public.gf_avatar_store_quote(uuid,text,text,integer),public.gf_avatar_store_purchase(uuid,uuid),public.gf_avatar_store_equip(uuid,text,boolean,integer) to service_role;
notify pgrst,'reload schema';
