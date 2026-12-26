-- Additive, dormant. Do not replace the installed catalog, state or pack functions.
alter table gf_private.avatar_store_settings add column market_enabled boolean not null default false;
create table gf_private.market_events(
 id uuid primary key, actor uuid references public.gf_profiles(user_id) on delete set null,
 kind text not null check(kind in ('quick','list','cancel','buy')),
 intent jsonb not null, avatar_id text not null references gf_private.avatar_catalog(id),
 quantity int not null check(quantity>0), price bigint not null check(price>0),
 created_at timestamptz not null default clock_timestamp()
);
create index market_events_actor on gf_private.market_events(actor,avatar_id,kind);
create table gf_private.market_listings(
 id uuid primary key default gen_random_uuid(),
 opened uuid not null references gf_private.market_events(id),
 seller uuid references public.gf_profiles(user_id) on delete set null,
 avatar_id text not null references gf_private.avatar_catalog(id),
 price bigint not null check(price>0),
 closed uuid unique references gf_private.market_events(id),
 created_at timestamptz not null default clock_timestamp()
);
create index market_seller on gf_private.market_listings(seller,avatar_id);
create index market_active on gf_private.market_listings(avatar_id,price) where closed is null;
create index market_opened on gf_private.market_listings(opened);
-- A transferred copy must not depend on the original player's account lifetime.
alter table gf_private.avatar_inventory alter column purchase_id drop not null,
 add column market_source uuid references gf_private.market_events(id),
 add constraint avatar_source check(num_nonnulls(purchase_id,market_source)=1);
create table gf_private.market_peaks(
 user_id uuid primary key references public.gf_profiles(user_id) on delete cascade,
 metrics jsonb not null
);
create table gf_private.market_pulls(
 avatar_id text primary key references gf_private.avatar_catalog(id), pulls bigint not null
);
alter table gf_private.market_events enable row level security;
alter table gf_private.market_listings enable row level security;
alter table gf_private.market_peaks enable row level security;
alter table gf_private.market_pulls enable row level security;
revoke all on gf_private.market_events,gf_private.market_listings,gf_private.market_peaks,gf_private.market_pulls from public,anon,authenticated;
grant select,insert on gf_private.market_events,gf_private.market_listings,gf_private.market_peaks,gf_private.market_pulls to service_role;
grant update(closed) on gf_private.market_listings to service_role;
grant update(metrics) on gf_private.market_peaks to service_role;
grant update(pulls) on gf_private.market_pulls to service_role;

-- Both historical item shapes carry id/tier/shiny. Direct unlocks are not pulls.
-- Count retained evidence once, then retain totals across account deletion.
lock table gf_private.avatar_purchases in share row exclusive mode;
insert into gf_private.market_pulls
 select c.id,count(*) from gf_private.avatar_purchases p
 join gf_private.avatar_quotes q on q.id=p.quote_id and q.avatar_id is null
 cross join lateral jsonb_array_elements(p.items) x
 join gf_private.avatar_catalog c on c.id=x->>'id' and c.tier=x->>'tier'
 where jsonb_typeof(x->'shiny')='boolean' group by c.id;
create function gf_private.count_market_pulls() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if exists(select from gf_private.avatar_quotes where id=new.quote_id and avatar_id is null) then
  insert into gf_private.market_pulls as m
   select c.id,1 from jsonb_array_elements(new.items) x join gf_private.avatar_catalog c
   on c.id=x->>'id' and c.tier=x->>'tier' where jsonb_typeof(x->'shiny')='boolean' order by c.id
   on conflict(avatar_id) do update set pulls=m.pulls+1;
 end if;
 return new;
end;$$;
create trigger market_pull_count after insert on gf_private.avatar_purchases
 for each row execute function gf_private.count_market_pulls();

-- Reconcile the entire design. Never subtract one guessed shiny from a sticky flag.
-- A malformed or unmatched history freezes that design for this owner.
create function gf_private.market_stock(a uuid)
returns table(design text, available bigint) language sql stable security invoker set search_path='' as $$
 with flow as (
  select x->>'id' as design,1 as delta,
   case when q.avatar_id is null and x->'shiny'='false'::jsonb and x->>'tier'=c.tier
    and p.cost=q.cost and p.cost>=round(80::numeric*jsonb_array_length(p.items)/3) then 1 else 0 end as movable,
   x->'shiny'='true'::jsonb as shiny
  from gf_private.avatar_purchases p join gf_private.avatar_quotes q on q.id=p.quote_id
  cross join lateral jsonb_array_elements(p.items) x join gf_private.avatar_catalog c on c.id=x->>'id'
  where p.user_id=a
  union all
  select e.avatar_id,d.n,d.n,false from gf_private.market_events e
   cross join lateral (select case when e.kind in ('list','quick') then -e.quantity else e.quantity end n) d
   where e.actor=a
 )
 select i.avatar_id,sum(f.movable) from gf_private.avatar_inventory i
 join flow f on f.design=i.avatar_id join gf_private.avatar_catalog c on c.id=i.avatar_id
 where i.user_id=a and c.drop_enabled and c.tier in ('Common','Uncommon','Rare','Legendary')
 group by i.avatar_id,i.copies,i.shiny
 having sum(f.delta)=i.copies and sum(f.movable) between 1 and i.copies-i.shiny::int
 and bool_or(f.shiny)=i.shiny
$$;

-- Keep the installed achievement calculation, saving its high water marks before removal.
alter function gf_private.avatar_achievement_counts(uuid) rename to avatar_current_counts;
create function gf_private.avatar_achievement_counts(p_actor uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare result jsonb:=gf_private.avatar_current_counts(p_actor); k text; v text;
begin
 for k,v in select * from jsonb_each_text((select metrics from gf_private.market_peaks where user_id=p_actor)) loop
  result:=result||jsonb_build_object(k,greatest(v::bigint,(result->>k)::bigint));
 end loop;
 if exists(select from gf_private.market_events where actor=p_actor and kind='buy') then
  result:=result||'{"marketBuyer":1}'::jsonb;
 end if;
 if exists(select from gf_private.market_listings l join gf_private.market_events e on e.id=l.closed where l.seller=p_actor and e.kind='buy') then
  result:=result||'{"marketSeller":1}'::jsonb;
 end if;
 return result;
end;$$;

-- Pinned inverse design counts, rounded to tens. Review alongside future pack changes.
create function gf_private.quick_value(t text) returns int language sql immutable security invoker set search_path='' as $$
 select case t when 'Common' then 20 when 'Uncommon' then 30 when 'Rare' then 40 when 'Legendary' then 80 end
$$;

create function public.gf_market_state(p_actor uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 with visible as (
  select l.*,e.kind from gf_private.market_listings l
  join public.gf_profiles p on p.user_id=l.seller
  join gf_private.avatar_catalog c on c.id=l.avatar_id
  left join gf_private.market_events e on e.id=l.closed
  where (l.seller=p_actor and (l.closed is null or e.kind='buy')) or
   (l.closed is null and p.name_chosen and not coalesce(p.avatar_delete_until>now(),false)
    and c.drop_enabled and gf_private.quick_value(c.tier) is not null)
 )
 select jsonb_build_object(
 'enabled',s.market_enabled and s.purchases_enabled and not coalesce(me.avatar_delete_until>now(),false),
 'prices',(select jsonb_object_agg(c.id,jsonb_build_object('quick',gf_private.quick_value(c.tier),
   'pulls',coalesce(m.pulls,0),'available',coalesce(i.available,0)))
  from gf_private.avatar_catalog c left join gf_private.market_pulls m on m.avatar_id=c.id
  left join gf_private.market_stock(p_actor) i on i.design=c.id
  where c.drop_enabled and gf_private.quick_value(c.tier) is not null),
 'listings',coalesce((select jsonb_agg(jsonb_build_object('key',id,'id',avatar_id,'price',price,
   'mine',seller=p_actor,'sold',closed is not null) order by created_at desc,id)
  from visible where seller=p_actor or (s.market_enabled and s.purchases_enabled)),'[]'))
 from gf_private.avatar_store_settings s join public.gf_profiles me on me.user_id=p_actor and me.name_chosen
 where s.id and (s.market_enabled or exists(select from gf_private.market_listings where seller=p_actor and closed is null))
$$;

create function public.gf_market_trade(p_actor uuid,p_request uuid,p_intent jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 op text:=p_intent->>'action'; design_id text:=p_intent->>'id'; seller_id uuid;
 l gf_private.market_listings; prior gf_private.market_events; profile public.gf_profiles;
 n int; amount bigint; payout int; remaining int; enabled boolean; peaks jsonb;
begin
 if p_actor is null or p_request is null or op is null or op not in ('buy','list','quick','cancel') then raise exception 'market_invalid';end if;
 select market_enabled and purchases_enabled into enabled from gf_private.avatar_store_settings where id for share;
 if op in ('buy','cancel') then
  select * into l from gf_private.market_listings where id=(p_intent->>'listing')::uuid;
  seller_id:=l.seller;
 end if;
 -- Match pack/equip lock order. Competing buyers and cancellation serialize on seller.
 perform 1 from public.gf_profiles where user_id in (p_actor,seller_id) order by user_id for update;
 select * into profile from public.gf_profiles where user_id=p_actor and name_chosen;
 if not found then raise exception 'profile_required';end if;
 select * into prior from gf_private.market_events where id=p_request;
 if found then
  if prior.actor is distinct from p_actor or prior.intent<>p_intent then raise exception 'market_invalid';end if;
  return jsonb_build_object('receipt',prior.id,'replayed',true);
 end if;
 if enabled is not true and op<>'cancel' then raise exception 'market_paused';end if;
 if profile.avatar_delete_until>now() then raise exception 'avatar_locked';end if;
 if op in ('buy','cancel') then
  select * into l from gf_private.market_listings where id=(p_intent->>'listing')::uuid and closed is null for update;
  if not found or l.seller is null or (l.seller=p_actor)<>(op='cancel') then raise exception 'market_unavailable';end if;
  if not exists(select from public.gf_profiles where user_id=l.seller and name_chosen and not coalesce(avatar_delete_until>now(),false)) then raise exception 'market_unavailable';end if;
  design_id:=l.avatar_id;amount:=l.price;n:=1;
 else
  n:=(p_intent->>'quantity')::int;
  if n is null or n<1 then raise exception 'market_invalid';end if;
 end if;
 select gf_private.quick_value(tier) into payout from gf_private.avatar_catalog where id=design_id and (drop_enabled or op='cancel');
 if payout is null then raise exception 'market_invalid';end if;
 insert into gf_private.avatar_wallets(user_id) values(p_actor) on conflict do nothing;
 if op in ('quick','list') then
  if (p_intent->>'revision')::bigint is distinct from (select revision from gf_private.avatar_wallets where user_id=p_actor)
   or (p_intent->>'version')::int is distinct from profile.avatar_version
   or n>coalesce((select available from gf_private.market_stock(p_actor) where design=design_id),0)
   then raise exception 'market_changed';end if;
  amount:=case when op='quick' then payout else (p_intent->>'price')::bigint end;
  if amount is null or amount<1 or amount>9007199254740991/n then raise exception 'market_invalid';end if;
  select jsonb_object_agg(key,value) into peaks from jsonb_each(gf_private.avatar_achievement_counts(p_actor))
    where key in ('mostCopies','commonAvatars','uncommonAvatars','rareAvatars','legendaryAvatars');
  insert into gf_private.market_peaks values(p_actor,peaks) on conflict(user_id) do update set metrics=excluded.metrics;
  select copies-n into remaining from gf_private.avatar_inventory where user_id=p_actor and avatar_id=design_id;
  if remaining=0 then
   if profile.avatar_preset=design_id then
    update public.gf_profiles set avatar_preset='cool-globe',avatar_shiny=false,avatar_version=avatar_version+1 where user_id=p_actor;
   end if;
   delete from gf_private.avatar_inventory where user_id=p_actor and avatar_id=design_id;
  elsif remaining>0 then
   update gf_private.avatar_inventory set copies=remaining where user_id=p_actor and avatar_id=design_id;
  else raise exception 'market_changed';end if;
 elsif op='buy' and (gf_private.avatar_store_wallet(p_actor)->>'available')::bigint<amount then
  raise exception 'market_funds';
 end if;
 insert into gf_private.market_events(id,actor,kind,intent,avatar_id,quantity,price)
 values(p_request,p_actor,op,p_intent,design_id,n,amount);
 if op='list' then
  insert into gf_private.market_listings(opened,seller,avatar_id,price)
   select p_request,p_actor,design_id,amount from generate_series(1,n);
 elsif op in ('buy','cancel') then
  update gf_private.market_listings set closed=p_request where id=l.id;
  insert into gf_private.avatar_inventory as i(user_id,avatar_id,market_source) values(p_actor,design_id,p_request)
   on conflict(user_id,avatar_id) do update set copies=i.copies+1;
  if op='buy' then
   -- Settled cosmetic achievements are immediately visible, never queued as modals.
   insert into gf_private.achievement_awards(user_id,achievement,acknowledged_at)
    values(p_actor,'market-buyer',now()),(l.seller,'market-seller',now()) on conflict do nothing;
   update gf_private.avatar_wallets set bonus=bonus+amount,revision=revision+1 where user_id=l.seller;
   if not found then raise exception 'market_changed';end if;
  end if;
 end if;
 update gf_private.avatar_wallets set revision=revision+1,
  spent=spent+case when op='buy' then amount else 0 end,
  bonus=bonus+case when op='quick' then amount*n else 0 end where user_id=p_actor;
 return jsonb_build_object('receipt',p_request,'replayed',false);
end;$$;

revoke execute on function gf_private.count_market_pulls(),gf_private.market_stock(uuid),gf_private.quick_value(text),
 gf_private.avatar_achievement_counts(uuid),public.gf_market_trade(uuid,uuid,jsonb),public.gf_market_state(uuid) from public,anon,authenticated;
grant execute on function gf_private.count_market_pulls(),gf_private.market_stock(uuid),gf_private.quick_value(text),
 gf_private.avatar_achievement_counts(uuid),public.gf_market_trade(uuid,uuid,jsonb),public.gf_market_state(uuid) to service_role;
notify pgrst,'reload schema';
