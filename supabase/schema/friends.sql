-- App-owned foundation. No Auth settings, production calendars or existing grants changed.
create schema gf_private;
revoke all on schema gf_private from public, anon, authenticated;
grant usage on schema gf_private to service_role;
create table public.gf_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check (char_length(btrim(display_name)) between 1 and 30 and display_name !~ '[[:cntrl:]]'),
 created_at timestamptz not null default now()
);
create table public.gf_daily_releases (
 id text primary key, game_id text not null check(game_id in ('country','pop','nfl','mlb')),
 release_date date not null, edition text not null, content_hash text not null check(content_hash ~ '^[a-f0-9]{64}$'),
 scoring_version integer not null check(scoring_version=2), maximum integer not null default 15 check(maximum=15),
 published boolean not null default false, unique(game_id,release_date)
);
create table public.gf_results (
 user_id uuid not null references public.gf_profiles on delete cascade,
 release_id text not null references public.gf_daily_releases on delete restrict,
 points integer not null check(points between 0 and 15), round_points integer[] not null,
 transcript_hash text not null check(transcript_hash ~ '^[a-f0-9]{64}$'), accepted_at timestamptz not null default now(),
 primary key(user_id,release_id),
 check(array_ndims(round_points)=1 and array_lower(round_points,1)=1 and array_length(round_points,1)=5),
 check(round_points[1] between 0 and 2 and round_points[2] between 0 and 2 and round_points[3] between 0 and 2 and round_points[4] between 0 and 4 and round_points[5] between 0 and 5),
 check(points=round_points[1]+round_points[2]+round_points[3]+round_points[4]+round_points[5])
);
create index gf_results_release_idx on public.gf_results(release_id);
create table public.gf_friendships (
 user_low uuid not null references public.gf_profiles on delete cascade,
 user_high uuid not null references public.gf_profiles on delete cascade,
 created_at timestamptz not null default now(),primary key(user_low,user_high),check(user_low<user_high)
);
create index gf_friendships_high_idx on public.gf_friendships(user_high);
create table public.gf_blocks (
 blocker uuid not null references public.gf_profiles on delete cascade,
 blocked uuid not null references public.gf_profiles on delete cascade,
 created_at timestamptz not null default now(),primary key(blocker,blocked),check(blocker<>blocked)
);
create index gf_blocks_blocked_idx on public.gf_blocks(blocked);
create table gf_private.invites (
 token_hash text primary key check(token_hash ~ '^[a-f0-9]{64}$'),
 inviter uuid not null references public.gf_profiles on delete cascade,
 expires_at timestamptz not null, created_at timestamptz not null default now(),revoked_at timestamptz,
 used_by uuid references public.gf_profiles on delete cascade,used_at timestamptz,
 check((used_by is null)=(used_at is null)),check(expires_at>created_at)
);
create index gf_invites_inviter_idx on gf_private.invites(inviter,expires_at);
create index gf_invites_used_by_idx on gf_private.invites(used_by);
create table gf_private.result_details (
 user_id uuid not null,release_id text not null,transcript jsonb not null,
 primary key(user_id,release_id),foreign key(user_id,release_id) references public.gf_results on delete cascade
);
-- No browser may create competitive results or manufacture friendships.
alter table public.gf_profiles enable row level security;
alter table public.gf_daily_releases enable row level security;
alter table public.gf_results enable row level security;
alter table public.gf_friendships enable row level security;
alter table public.gf_blocks enable row level security;
alter table gf_private.invites enable row level security;
alter table gf_private.result_details enable row level security;
revoke all on public.gf_profiles,public.gf_daily_releases,public.gf_results,public.gf_friendships,public.gf_blocks from public,anon,authenticated;
revoke all on gf_private.invites,gf_private.result_details from public,anon,authenticated;
grant select on public.gf_profiles,public.gf_results to authenticated;
create policy gf_own_profile on public.gf_profiles for select to authenticated using(user_id=(select auth.uid()));
create policy gf_own_result on public.gf_results for select to authenticated using(user_id=(select auth.uid()));
grant all on public.gf_profiles,public.gf_daily_releases,public.gf_results,public.gf_friendships,public.gf_blocks,gf_private.invites,gf_private.result_details to service_role;

-- Service-only transaction API. SECURITY INVOKER: privileges are never elevated.
-- The application verifies the caller with Auth before supplying p_actor.
create function public.gf_social(p_actor uuid,p_action text,p_data jsonb default '{}') returns jsonb
language plpgsql security invoker set search_path='' as $$
declare v_profile public.gf_profiles; v_invite gf_private.invites; v_other uuid; v_low uuid; v_high uuid;
 v_start date; v_end date; v_game text; v_result public.gf_results; v_hash text; v_release public.gf_daily_releases;
 v_points integer[]; v_people uuid[]; v_today date := (now() at time zone 'America/Los_Angeles')::date;
begin
 if p_actor is null then raise exception 'not_authenticated' using errcode='28000'; end if;
 -- Per-actor lock serializes invite limits, blocks, removals and submissions.
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 if p_action='profile' then
  insert into public.gf_profiles(user_id,display_name) values(p_actor,'Player') on conflict do nothing;
  if p_data ? 'displayName' then
   if jsonb_typeof(p_data->'displayName')<>'string' then raise exception 'invalid_name'; end if;
   update public.gf_profiles set display_name=btrim(p_data->>'displayName') where user_id=p_actor;
  end if;
  select * into v_profile from public.gf_profiles where user_id=p_actor;
  return jsonb_build_object('id',v_profile.user_id,'name',v_profile.display_name);
 end if;
 if not exists(select 1 from public.gf_profiles where user_id=p_actor) then raise exception 'profile_required'; end if;
 if p_action='invite_create' then
  if (select count(*) from gf_private.invites where inviter=p_actor and used_at is null and revoked_at is null and expires_at>now())>=10 then raise exception 'invite_limit'; end if;
  insert into gf_private.invites(token_hash,inviter,expires_at) values(p_data->>'hash',p_actor,now()+interval '7 days');
  return jsonb_build_object('expiresInDays',7);
 elsif p_action='invites' then
  return coalesce((select jsonb_agg(jsonb_build_object('id',token_hash,'expiresAt',expires_at)) from gf_private.invites where inviter=p_actor and used_at is null and revoked_at is null and expires_at>now()),'[]');
 elsif p_action='invite_revoke' then
  update gf_private.invites set revoked_at=now() where token_hash=p_data->>'hash' and inviter=p_actor and used_at is null;
  return '{}';
 elsif p_action in ('invite_preview','invite_accept') then
  select * into v_invite from gf_private.invites where token_hash=p_data->>'hash' for update;
  if not found or v_invite.revoked_at is not null or v_invite.expires_at<=now() or (v_invite.used_by is not null and v_invite.used_by<>p_actor) then raise exception 'invite_unavailable'; end if;
  v_other:=v_invite.inviter;
  if v_other=p_actor then raise exception 'self_invite'; end if;
  v_low:=least(p_actor,v_other);v_high:=greatest(p_actor,v_other);
  -- Pair lock plus profile locks serialize both directions and enforce caps.
  perform 1 from public.gf_profiles where user_id in (p_actor,v_other) order by user_id for update;
  if exists(select 1 from public.gf_blocks where (blocker=p_actor and blocked=v_other) or (blocker=v_other and blocked=p_actor)) then raise exception 'invite_unavailable'; end if;
  if p_action='invite_preview' then
   return (select jsonb_build_object('name',display_name) from public.gf_profiles where user_id=v_other);
  end if;
  if v_invite.used_by=p_actor then
   if not exists(select 1 from public.gf_friendships where user_low=v_low and user_high=v_high) then raise exception 'invite_unavailable'; end if;
   return jsonb_build_object('accepted',true);
  end if;
  if (select count(*) from public.gf_friendships where user_low=p_actor or user_high=p_actor)>=200 or (select count(*) from public.gf_friendships where user_low=v_other or user_high=v_other)>=200 then raise exception 'friend_limit'; end if;
  insert into public.gf_friendships(user_low,user_high) values(v_low,v_high) on conflict do nothing;
  update gf_private.invites set used_by=p_actor,used_at=now() where token_hash=v_invite.token_hash;
  return jsonb_build_object('accepted',true);
 elsif p_action in ('friend_remove','block','unblock') then
  v_other:=(p_data->>'id')::uuid;
  if v_other=p_actor then raise exception 'invalid_person'; end if;
  perform 1 from public.gf_profiles where user_id in (p_actor,v_other) order by user_id for update;
  if p_action<>'unblock' then
   delete from public.gf_friendships where user_low=least(p_actor,v_other) and user_high=greatest(p_actor,v_other);
   -- Used invites cannot recreate a removed connection; unused links stay subject to explicit acceptance.
  end if;
  if p_action='block' then insert into public.gf_blocks(blocker,blocked) values(p_actor,v_other) on conflict do nothing;
  elsif p_action='unblock' then delete from public.gf_blocks where blocker=p_actor and blocked=v_other;end if;
  return '{}';
 elsif p_action='result' then
  select * into v_release from public.gf_daily_releases where id=p_data->>'release' and published for share;
  if not found then raise exception 'release_unavailable';end if;
  select * into v_result from public.gf_results where user_id=p_actor and release_id=v_release.id;
  v_hash:=p_data->>'hash';
  if found then
   if v_result.transcript_hash<>v_hash then raise exception 'result_conflict';end if;
   return jsonb_build_object('status','existing','points',v_result.points);
  end if;
  if v_release.release_date<>v_today then raise exception 'release_closed';end if;
  select array_agg(value::integer order by ordinality) into v_points from jsonb_array_elements_text(p_data->'roundPoints') with ordinality;
  insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash)
   values(p_actor,v_release.id,(select sum(x) from unnest(v_points) x),v_points,v_hash) returning * into v_result;
  insert into gf_private.result_details values(p_actor,v_release.id,p_data->'transcript');
  return jsonb_build_object('status','accepted','points',v_result.points);
 elsif p_action in ('leaderboard','history') then
  v_start:=(p_data->>'start')::date;v_end:=(p_data->>'end')::date;v_game:=coalesce(p_data->>'game','all');
  if v_start is null or v_end is null or v_end<v_start or v_end-v_start>6 or v_end>v_today or v_game not in ('all','country','pop','nfl','mlb') then raise exception 'invalid_filter';end if;
  select array_agg(user_id) into v_people from public.gf_profiles p where user_id=p_actor or
   (p_action='leaderboard' and exists(select 1 from public.gf_friendships where user_low=least(p_actor,p.user_id) and user_high=greatest(p_actor,p.user_id))
    and not exists(select 1 from public.gf_blocks where (blocker=p_actor and blocked=p.user_id) or (blocked=p_actor and blocker=p.user_id)));
  return jsonb_build_object(
   'people',(select coalesce(jsonb_agg(jsonb_build_object('id',user_id,'name',display_name)),'[]') from public.gf_profiles where user_id=any(v_people)),
   'releases',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'game',game_id,'date',release_date,'maximum',maximum)),'[]') from public.gf_daily_releases where published and release_date between v_start and v_end and (v_game='all' or game_id=v_game)),
   'results',(select coalesce(jsonb_agg(jsonb_build_object('user',r.user_id,'release',r.release_id,'points',r.points)),'[]') from public.gf_results r join public.gf_daily_releases d on d.id=r.release_id where r.user_id=any(v_people) and d.published and d.release_date between v_start and v_end and (v_game='all' or d.game_id=v_game)));
 end if;
 raise exception 'unknown_action';
end;$$;
revoke all on function public.gf_social(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.gf_social(uuid,text,jsonb) to service_role;
