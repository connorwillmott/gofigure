-- Credit official, immutable overall Global ranks as part of the existing
-- Pacific-day finalization transaction. Start with the first full day after
-- deployment; applying this migration never grants historical rewards.
create table gf_private.podium_reward_settings (
 singleton boolean primary key default true check (singleton),
 starts_on date not null
);
insert into gf_private.podium_reward_settings(starts_on)
 values ((clock_timestamp() at time zone 'America/Los_Angeles')::date + 1);

create table gf_private.podium_rewards (
 user_id uuid not null references public.gf_profiles on delete cascade,
 day date not null references gf_private.achievement_days,
 rank integer not null check (rank between 1 and 3),
 xp bigint generated always as (case rank when 1 then 500 when 2 then 300 when 3 then 150 end) stored,
 earned_at timestamptz not null default now(),
 acknowledged_at timestamptz,
 primary key(user_id,day)
);
create index gf_podium_pending on gf_private.podium_rewards(user_id,day desc) where acknowledged_at is null;
create index gf_podium_placement_lookup on gf_private.achievement_placements(day,rank) where rank between 1 and 3;
alter table gf_private.podium_rewards enable row level security;
alter table gf_private.podium_reward_settings enable row level security;
revoke all on gf_private.podium_rewards,gf_private.podium_reward_settings from public,anon,authenticated;
grant select on gf_private.podium_reward_settings to service_role;
grant select,insert on gf_private.podium_rewards to service_role;
grant update(acknowledged_at) on gf_private.podium_rewards to service_role;

-- xp is still the lifetime total read by levels, the store wallet, quotes
-- and purchases. The prize subtotal lets future gameplay recomputations add
-- prizes exactly once without changing how any downstream XP consumer works.
alter table gf_private.player_experience
 add column podium_xp bigint not null default 0 check (podium_xp between 0 and xp);

create function gf_private.credit_podium_rewards() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if new.day >= (now() at time zone 'America/Los_Angeles')::date
  or not exists(select 1 from gf_private.podium_reward_settings s where s.singleton and new.day>=s.starts_on)
 then return new;end if;
 with credited as (
  insert into gf_private.podium_rewards(user_id,day,rank)
   select p.user_id,p.day,p.rank from gf_private.achievement_placements p
   where p.day=new.day and p.rank between 1 and 3
   order by p.user_id
   on conflict(user_id,day) do nothing
   returning user_id,xp
 )
 insert into gf_private.player_experience as cache(user_id,xp,podium_xp,updated_at)
  select user_id,xp,xp,'-infinity'::timestamptz from credited order by user_id
 on conflict(user_id) do update
  set xp=cache.xp+excluded.xp,podium_xp=cache.podium_xp+excluded.podium_xp;
 return new;
end;$$;
revoke all on function gf_private.credit_podium_rewards() from public,anon,authenticated;
grant execute on function gf_private.credit_podium_rewards() to service_role;

-- The finalizer holds the day-row lock, then writes placements before flipping
-- this flag. This trigger shares its transaction and does not rerank anyone.
create trigger gf_credit_podium_rewards after update of finalized on gf_private.achievement_days
 for each row when (not old.finalized and new.finalized) execute function gf_private.credit_podium_rewards();

-- Keep the existing service API and all unrelated player operations intact.
-- Original experience-batch delegates each row to public.gf_players(...,'experience',...).
alter function public.gf_players(uuid,text,jsonb) set schema gf_private;
alter function gf_private.gf_players(uuid,text,jsonb) rename to players_core;
revoke all on function gf_private.players_core(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function gf_private.players_core(uuid,text,jsonb) to service_role;

create function public.gf_players(p_actor uuid,p_action text,p_data jsonb default '{}') returns jsonb
language plpgsql security invoker set search_path='' as $$
declare target uuid; submitted bigint; earned bigint;
begin
 if p_action is distinct from 'experience' then return gf_private.players_core(p_actor,p_action,p_data);end if;
 if p_actor is null or not exists(select 1 from public.gf_profiles where user_id=p_actor and name_chosen)
 then raise exception 'profile_required';end if;
 select p.user_id into target from public.gf_profiles p where p.player_id=(p_data->>'id')::uuid;
 if not found or not gf_private.player_visible(p_actor,target) then raise exception 'player_unavailable';end if;
 if jsonb_typeof(p_data->'xp') is distinct from 'number' or (p_data->>'xp')!~'^[0-9]{1,12}$'
 then raise exception 'invalid_xp';end if;
 submitted:=(p_data->>'xp')::bigint;
 insert into gf_private.player_experience as cache(user_id,xp) values(target,submitted)
 on conflict(user_id) do update
  set xp=greatest(cache.xp,excluded.xp+cache.podium_xp),updated_at=now()
 returning xp into earned;
 return jsonb_build_object('xp',earned);
end;$$;
revoke all on function public.gf_players(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.gf_players(uuid,text,jsonb) to service_role;

-- Only the authenticated API's actor can read their own rewards. Acknowledging
-- a shown date changes presentation only; neither rank nor amount is supplied.
create function public.gf_podium_rewards(p_actor uuid,p_ack date[] default '{}') returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
 if p_actor is null or not exists(select 1 from public.gf_profiles where user_id=p_actor)
 then raise exception 'profile_required';end if;
 if coalesce(cardinality(p_ack),0)>20 then raise exception 'invalid_reward_dates';end if;
 if cardinality(p_ack)>0 then
  update gf_private.podium_rewards set acknowledged_at=now()
   where user_id=p_actor and day=any(p_ack) and acknowledged_at is null;
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object('day',r.day,'rank',r.rank,'xp',r.xp) order by r.day desc)
  from (select day,rank,xp from gf_private.podium_rewards where user_id=p_actor and acknowledged_at is null order by day desc limit 20) r),'[]'::jsonb);
end;$$;
revoke all on function public.gf_podium_rewards(uuid,date[]) from public,anon,authenticated;
grant execute on function public.gf_podium_rewards(uuid,date[]) to service_role;
