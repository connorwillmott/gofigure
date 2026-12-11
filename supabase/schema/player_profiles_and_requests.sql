-- Player discovery uses separate public identifiers, never Auth IDs.
alter table public.gf_profiles add column player_id uuid not null default gen_random_uuid() unique;
alter table public.gf_profiles add column share_achievements boolean not null default false;
alter table public.gf_profiles add column friend_email_enabled boolean not null default true;
create table gf_private.friend_requests (
 id uuid primary key default gen_random_uuid(), sender uuid not null references public.gf_profiles on delete cascade,
 recipient uuid not null references public.gf_profiles on delete cascade,
 status text not null default 'pending' check(status in ('pending','accepted','declined','cancelled')),
 created_at timestamptz not null default now(), decided_at timestamptz, check(sender<>recipient)
);
create unique index gf_requests_pending_pair on gf_private.friend_requests(least(sender,recipient),greatest(sender,recipient)) where status='pending';
create index gf_requests_inbox on gf_private.friend_requests(recipient,created_at desc) where status='pending';
create index gf_requests_sender on gf_private.friend_requests(sender,created_at desc);
create table gf_private.player_experience (
 user_id uuid primary key references public.gf_profiles on delete cascade,
 xp bigint not null default 0 check(xp>=0), updated_at timestamptz not null default now()
);
create table gf_private.friend_mail (
 request_id uuid primary key references gf_private.friend_requests on delete cascade,
 sender_name text not null, status text not null default 'queued' check(status in ('queued','sending','sent','cancelled')),
 attempts integer not null default 0, available_at timestamptz not null default now(), lease uuid,
 payload jsonb, created_at timestamptz not null default now()
);
create index gf_friend_mail_due on gf_private.friend_mail(available_at) where status in ('queued','sending');
alter table gf_private.friend_requests enable row level security;
alter table gf_private.player_experience enable row level security;
alter table gf_private.friend_mail enable row level security;
create policy gf_requests_no_browser on gf_private.friend_requests for all to anon,authenticated using(false) with check(false);
create policy gf_experience_no_browser on gf_private.player_experience for all to anon,authenticated using(false) with check(false);
create policy gf_mail_no_browser on gf_private.friend_mail for all to anon,authenticated using(false) with check(false);
revoke all on gf_private.friend_requests,gf_private.player_experience,gf_private.friend_mail from public,anon,authenticated;
grant select,insert,update,delete on gf_private.friend_requests,gf_private.player_experience,gf_private.friend_mail to service_role;

create function gf_private.player_relationship(p_actor uuid,p_target uuid) returns text
language sql stable security invoker set search_path='' as $$
 select case when p_actor=p_target then 'self'
 when exists(select 1 from public.gf_blocks where (blocker=p_actor and blocked=p_target) or (blocked=p_actor and blocker=p_target)) then 'unavailable'
 when exists(select 1 from public.gf_friendships where user_low=least(p_actor,p_target) and user_high=greatest(p_actor,p_target)) then 'friends'
 when exists(select 1 from gf_private.friend_requests where sender=p_target and recipient=p_actor and status='pending') then 'incoming'
 when exists(select 1 from gf_private.friend_requests where sender=p_actor and recipient=p_target and status='pending') then 'outgoing' else 'none' end;
$$;
create function gf_private.player_visible(p_actor uuid,p_target uuid) returns boolean
language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.gf_profiles p where p.user_id=p_target and p.name_chosen and
  gf_private.player_relationship(p_actor,p_target)<>'unavailable' and (p.world_visible or p_actor=p_target or gf_private.player_relationship(p_actor,p_target) in ('friends','incoming','outgoing')));
$$;
create function gf_private.cancel_blocked_requests() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 update gf_private.friend_requests set status='cancelled',decided_at=now() where status='pending' and
 ((sender=new.blocker and recipient=new.blocked) or (recipient=new.blocker and sender=new.blocked));
 update gf_private.friend_mail m set status='cancelled',payload=null from gf_private.friend_requests r where r.id=m.request_id and ((r.sender=new.blocker and r.recipient=new.blocked) or (r.recipient=new.blocker and r.sender=new.blocked)) and m.status<>'sent';
 return new;
end;$$;
create trigger gf_cancel_blocked_requests after insert on public.gf_blocks for each row execute function gf_private.cancel_blocked_requests();

create function gf_private.close_connected_requests() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 update gf_private.friend_requests set status='accepted',decided_at=now() where status='pending' and least(sender,recipient)=new.user_low and greatest(sender,recipient)=new.user_high;
 update gf_private.friend_mail m set status='cancelled',payload=null from gf_private.friend_requests r where r.id=m.request_id and least(r.sender,r.recipient)=new.user_low and greatest(r.sender,r.recipient)=new.user_high and m.status<>'sent';
 return new;
end;$$;
create trigger gf_close_connected_requests after insert on public.gf_friendships for each row execute function gf_private.close_connected_requests();
revoke all on function gf_private.close_connected_requests() from public,anon,authenticated;
grant execute on function gf_private.close_connected_requests() to service_role;

create function public.gf_players(p_actor uuid,p_action text,p_data jsonb default '{}') returns jsonb
language plpgsql security invoker set search_path='' as $$
declare target public.gf_profiles; req gf_private.friend_requests; rel text; q text; result jsonb; ids jsonb; n integer;
begin
 if p_actor is null or not exists(select 1 from public.gf_profiles where user_id=p_actor and name_chosen) then raise exception 'profile_required';end if;
 if p_action='settings' then
  if p_data ? 'sharing' then
   if jsonb_typeof(p_data->'sharing')<>'boolean' then raise exception 'invalid_setting';end if;
   update public.gf_profiles set share_achievements=(p_data->>'sharing')::boolean where user_id=p_actor;
  end if;
  if p_data ? 'email' then
   if jsonb_typeof(p_data->'email')<>'boolean' then raise exception 'invalid_setting';end if;
   update public.gf_profiles set friend_email_enabled=(p_data->>'email')::boolean where user_id=p_actor;
   if not (p_data->>'email')::boolean then update gf_private.friend_mail m set status='cancelled',payload=null from gf_private.friend_requests r where r.id=m.request_id and r.recipient=p_actor and m.status<>'sent';end if;
  end if;
  return (select jsonb_build_object('playerId',player_id,'sharing',share_achievements,'email',friend_email_enabled) from public.gf_profiles where user_id=p_actor);
 elsif p_action='search' then
  q:=btrim(p_data->>'q');if q is null or char_length(q)<2 or char_length(q)>30 then raise exception 'invalid_search';end if;
  return coalesce((select jsonb_agg(x) from (
   select p.player_id as "playerId",p.display_name as name,gf_private.player_relationship(p_actor,p.user_id) as relationship
   from public.gf_profiles p where p.user_id<>p_actor and gf_private.player_visible(p_actor,p.user_id) and position(lower(q) in lower(p.display_name))>0
   order by case when lower(p.display_name)=lower(q) then 0 else 1 end,lower(p.display_name),p.player_id limit 20
  )x),'[]');
 elsif p_action='inbox' then
  return jsonb_build_object(
   'incoming',coalesce((select jsonb_agg(x order by x."createdAt" desc) from (
    select r.id,p.player_id as "playerId",p.display_name as name,r.created_at as "createdAt" from gf_private.friend_requests r
    join public.gf_profiles p on p.user_id=r.sender where r.recipient=p_actor and r.status='pending' and gf_private.player_relationship(p_actor,r.sender)<>'unavailable' limit 100)x),'[]'),
   'outgoing',coalesce((select jsonb_agg(x order by x."createdAt" desc) from (
    select r.id,p.player_id as "playerId",p.display_name as name,r.created_at as "createdAt" from gf_private.friend_requests r
    join public.gf_profiles p on p.user_id=r.recipient where r.sender=p_actor and r.status='pending' and gf_private.player_relationship(p_actor,r.recipient)<>'unavailable' limit 100)x),'[]'),
   'emailPending',exists(select 1 from gf_private.friend_mail m join gf_private.friend_requests r on r.id=m.request_id where (r.sender=p_actor or r.recipient=p_actor) and r.status='pending' and m.status in ('queued','sending') and m.available_at<=now() and m.attempts<5 and m.created_at>now()-interval '23 hours' and exists(select 1 from public.gf_profiles p where p.user_id=r.recipient and p.friend_email_enabled)));
 elsif p_action in ('profile','experience','request') then
  select * into target from public.gf_profiles where player_id=(p_data->>'id')::uuid;
  if not found or not gf_private.player_visible(p_actor,target.user_id) then raise exception 'player_unavailable';end if;
  rel:=gf_private.player_relationship(p_actor,target.user_id);
  if p_action='experience' then
   if jsonb_typeof(p_data->'xp')<>'number' or (p_data->>'xp')!~'^[0-9]{1,12}$' then raise exception 'invalid_xp';end if;
   insert into gf_private.player_experience(user_id,xp) values(target.user_id,(p_data->>'xp')::bigint)
   on conflict(user_id) do update set xp=greatest(gf_private.player_experience.xp,excluded.xp),updated_at=now();
   return (select jsonb_build_object('xp',xp) from gf_private.player_experience where user_id=target.user_id);
  elsif p_action='profile' then
   return jsonb_build_object('playerId',target.player_id,'name',target.display_name,'relationship',rel,'sharing',target.share_achievements,'requestId',(select id from gf_private.friend_requests where least(sender,recipient)=least(p_actor,target.user_id) and greatest(sender,recipient)=greatest(p_actor,target.user_id) and status='pending' limit 1),
    'stats',public.gf_achievement_stats(target.user_id),
    'earned',coalesce((select jsonb_agg(achievement) from gf_private.achievement_awards where user_id=target.user_id),'[]'));
  end if;
  if rel='self' then raise exception 'self_request';end if;
  -- Same pair lock and profile order for both directions; acceptance still requires a tap.
  perform pg_advisory_xact_lock(hashtextextended(least(p_actor,target.user_id)::text||greatest(p_actor,target.user_id)::text,1));
  perform 1 from public.gf_profiles where user_id in (p_actor,target.user_id) order by user_id for update;
  rel:=gf_private.player_relationship(p_actor,target.user_id);
  if rel='friends' or rel='incoming' or rel='outgoing' then return jsonb_build_object('relationship',rel,'emailPending',false);end if;
  if rel='unavailable' then raise exception 'player_unavailable';end if;
  if exists(select 1 from gf_private.friend_requests where least(sender,recipient)=least(p_actor,target.user_id) and greatest(sender,recipient)=greatest(p_actor,target.user_id) and created_at>now()-interval '7 days') then raise exception 'request_wait';end if;
  if (select count(*) from gf_private.friend_requests where sender=p_actor and created_at>now()-interval '1 day')>=20
   or (select count(*) from gf_private.friend_requests where recipient=target.user_id and status='pending')>=100 then raise exception 'request_limit';end if;
  if (select count(*) from public.gf_friendships where user_low=p_actor or user_high=p_actor)>=200
   or (select count(*) from public.gf_friendships where user_low=target.user_id or user_high=target.user_id)>=200 then raise exception 'friend_limit';end if;
  insert into gf_private.friend_requests(sender,recipient) values(p_actor,target.user_id) returning * into req;
  if target.friend_email_enabled then
   insert into gf_private.friend_mail(request_id,sender_name) select req.id,display_name from public.gf_profiles where user_id=p_actor;
  end if;
  return jsonb_build_object('id',req.id,'relationship','outgoing','emailPending',target.friend_email_enabled);
 elsif p_action in ('accept','decline','cancel') then
  select * into req from gf_private.friend_requests where id=(p_data->>'id')::uuid;
  if not found or (p_action='cancel' and req.sender<>p_actor) or (p_action<>'cancel' and req.recipient<>p_actor) then raise exception 'request_unavailable';end if;
  perform pg_advisory_xact_lock(hashtextextended(least(req.sender,req.recipient)::text||greatest(req.sender,req.recipient)::text,1));
  perform 1 from public.gf_profiles where user_id in (req.sender,req.recipient) order by user_id for update;
  select * into req from gf_private.friend_requests where id=req.id for update;
  if gf_private.player_relationship(req.sender,req.recipient)='unavailable' then raise exception 'request_unavailable';end if;
  if req.status<>'pending' then return jsonb_build_object('status',req.status);end if;
  if p_action='accept' then
   if (select count(*) from public.gf_friendships where user_low=req.sender or user_high=req.sender)>=200
    or (select count(*) from public.gf_friendships where user_low=req.recipient or user_high=req.recipient)>=200 then raise exception 'friend_limit';end if;
   insert into public.gf_friendships(user_low,user_high) values(least(req.sender,req.recipient),greatest(req.sender,req.recipient)) on conflict do nothing;
  end if;
  update gf_private.friend_requests set status=case p_action when 'accept' then 'accepted' when 'decline' then 'declined' else 'cancelled' end,decided_at=now() where id=req.id returning * into req;
  update gf_private.friend_mail set status='cancelled',payload=null where request_id=req.id and status<>'sent';
  return jsonb_build_object('status',req.status);
 elsif p_action='experience-batch' then
  ids:=p_data->'records';if jsonb_typeof(ids)<>'array' or jsonb_array_length(ids)>21 then raise exception 'invalid_players';end if;
  result:='[]';for n in 0..jsonb_array_length(ids)-1 loop
   result:=result||jsonb_build_array(jsonb_build_object('playerId',ids->n->>'id','experience',public.gf_players(p_actor,'experience',ids->n)));
  end loop;return result;
 elsif p_action='links' then
  ids:=p_data->'ids';if jsonb_typeof(ids)<>'array' or jsonb_array_length(ids)>201 then raise exception 'invalid_players';end if;
  return coalesce((select jsonb_object_agg(p.user_id,p.player_id) from public.gf_profiles p where p.user_id::text in (select jsonb_array_elements_text(ids)) and gf_private.player_visible(p_actor,p.user_id)),'{}');
 elsif p_action='summaries' then
  ids:=p_data->'ids';if jsonb_typeof(ids)<>'array' or jsonb_array_length(ids)>21 then raise exception 'invalid_players';end if;
  return coalesce((select jsonb_agg(jsonb_build_object('playerId',p.player_id,
   'cachedXp',case when e.updated_at>now()-interval '5 minutes' then e.xp else null end,
   'stats',case when e.updated_at>now()-interval '5 minutes' then null else public.gf_achievement_stats(p.user_id) end,
   'earned',case when e.updated_at>now()-interval '5 minutes' then '[]'::jsonb else coalesce((select jsonb_agg(achievement) from gf_private.achievement_awards where user_id=p.user_id),'[]') end))
   from public.gf_profiles p left join gf_private.player_experience e on e.user_id=p.user_id where p.player_id::text in (select jsonb_array_elements_text(ids)) and gf_private.player_visible(p_actor,p.user_id)),'[]');
 end if;
 raise exception 'unknown_action';
end;$$;

-- Only a server may claim/prepare/settle email jobs; retries keep one envelope/key.
create function public.gf_friend_mail(p_actor uuid,p_action text,p_data jsonb default '{}') returns jsonb
language plpgsql security invoker set search_path='' as $$
declare job gf_private.friend_mail; req gf_private.friend_requests;
begin
 if p_actor is null or not exists(select 1 from public.gf_profiles where user_id=p_actor) then raise exception 'profile_required';end if;
 if p_action='claim' then
  update gf_private.friend_mail m set status='cancelled',payload=null from gf_private.friend_requests r where r.id=m.request_id and (r.sender=p_actor or r.recipient=p_actor) and m.status in ('queued','sending') and (m.created_at<=now()-interval '23 hours' or (m.attempts>=5 and m.available_at<=now()));
  select m.* into job from gf_private.friend_mail m join gf_private.friend_requests r on r.id=m.request_id
   join public.gf_profiles p on p.user_id=r.recipient
   where (r.sender=p_actor or r.recipient=p_actor) and r.status='pending' and p.friend_email_enabled
   and gf_private.player_relationship(r.sender,r.recipient)<>'unavailable'
   and m.status in ('queued','sending') and m.available_at<=now() and m.attempts<5 and m.created_at>now()-interval '23 hours'
   order by m.available_at limit 1 for update of m skip locked;
  if not found then return null;end if;
  update gf_private.friend_mail set status='sending',attempts=attempts+1,lease=gen_random_uuid(),available_at=now()+interval '1 minute' where request_id=job.request_id returning * into job;
  select * into req from gf_private.friend_requests where id=job.request_id;
  return jsonb_build_object('id',job.request_id,'lease',job.lease,'recipient',req.recipient,'senderName',job.sender_name,'payload',job.payload);
 end if;
 select m.* into job from gf_private.friend_mail m join gf_private.friend_requests r on r.id=m.request_id
  where m.request_id=(p_data->>'id')::uuid and m.lease=(p_data->>'lease')::uuid and m.status='sending' and (r.sender=p_actor or r.recipient=p_actor) for update of m;
 if not found then raise exception 'mail_unavailable';end if;
 if p_action='prepare' then
  if not exists(select 1 from gf_private.friend_requests r join public.gf_profiles p on p.user_id=r.recipient where r.id=job.request_id and r.status='pending' and p.friend_email_enabled and gf_private.player_relationship(r.sender,r.recipient)<>'unavailable') then
   update gf_private.friend_mail set status='cancelled',payload=null where request_id=job.request_id;return null;
  end if;
  update gf_private.friend_mail set payload=coalesce(payload,p_data->'payload') where request_id=job.request_id returning * into job;
  return job.payload;
 elsif p_action='settle' then
  update gf_private.friend_mail set status=case when p_data->>'outcome'='sent' then 'sent' when p_data->>'outcome'='cancelled' then 'cancelled' else 'queued' end,
   payload=case when p_data->>'outcome' in ('sent','cancelled') then null else payload end,available_at=now()+interval '1 minute' where request_id=job.request_id;
  return '{}';
 end if;
 raise exception 'unknown_action';
end;$$;
revoke all on function gf_private.player_relationship(uuid,uuid),gf_private.player_visible(uuid,uuid),gf_private.cancel_blocked_requests(),public.gf_players(uuid,text,jsonb),public.gf_friend_mail(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function gf_private.player_relationship(uuid,uuid),gf_private.player_visible(uuid,uuid),gf_private.cancel_blocked_requests(),public.gf_players(uuid,text,jsonb),public.gf_friend_mail(uuid,text,jsonb) to service_role;

-- Starter achievements count accepted published games, including a completed zero.
create or replace function public.gf_achievement_stats(p_actor uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare v_stats jsonb;
begin
 if p_actor is null or not exists(select 1 from public.gf_profiles where user_id=p_actor) then raise exception 'profile_required';end if;
 perform gf_private.finalize_achievements();
 with results as materialized (
  select r.points,r.round_points,d.maximum,d.game_id,d.release_date as day from public.gf_results r join public.gf_daily_releases d on d.id=r.release_id
  where r.user_id=p_actor and d.published and d.release_date<=(now() at time zone 'America/Los_Angeles')::date
 ), days as (
  select distinct day from results
 ), runs as (
  select day,day-(row_number() over(order by day))::integer as island from days
 ), lengths as (
  select count(*)::integer as length,max(day) as last from runs group by island
 ), perfects as (
  select game_id,count(*)::integer as count from results where points=maximum group by game_id
 ), full_days as (
  select r.day,bool_and(r.points=r.maximum) as perfect, bool_and(r.points in (7,8)) and count(*)>=2 as average from results r group by r.day
  having count(*)=(select count(*) from public.gf_daily_releases d where d.published and d.release_date=r.day)
 ), placements as materialized (
  select * from gf_private.achievement_placements where user_id=p_actor and players>=5
 ), win_runs as (
  select day,day-(row_number() over(order by day))::integer as island from placements where rank=1
 )
 select jsonb_build_object(
  'currentStreak',coalesce((select max(length) from lengths where last>=(now() at time zone 'America/Los_Angeles')::date-1),0),
  'bestStreak',coalesce((select max(length) from lengths),0),
  'totalPoints',coalesce((select sum(points) from results),0),
  'daysPlayed',(select count(*) from days),
  'completedGames',(select count(*) from results),
  'gamesTried',(select count(distinct game_id) from results),
  'perfectGames',(select count(*) from results where points=maximum),
  'perfectByGame',coalesce((select jsonb_object_agg(game_id,count) from perfects),'{}'),
  'cleanSweeps',(select count(*) from full_days where perfect),
  'fullDays',(select count(*) from full_days),'nearPerfect',(select count(*) from results where points=maximum-1),
  'lateBloomers',(select count(*) from results where round_points[1]+round_points[2]+round_points[3]<=2 and round_points[4]+round_points[5]>=7),
  'earlyPeaks',(select count(*) from results where round_points[1:3]=array[2,2,2] and round_points[4:5]=array[0,0]),
  'allOrNothing',(select count(*) from (select game_id from results group by game_id having bool_or(points=0) and bool_or(points=maximum)) x),
  'bookends',(select count(*) from results where round_points=array[2,0,0,0,5]),
  'averageDays',(select count(*) from full_days where average),
  'perfectBoards',(select count(*) from results where round_points[5]=5),
  'wins',(select count(*) from placements where rank=1),
  'winStreak',coalesce((select max(n) from (select count(*) as n from win_runs group by island) x),0),
  'silver',(select count(*) from placements where rank=2),'bronze',(select count(*) from placements where rank=3),
  'podiums',(select count(*) from placements where rank<=3),
  'photoFinishes',(select count(*) from placements where rank=1 and margin=1),
  'lastPlaces',(select count(*) from placements where last_place and played=available),
  'comebacks',(select count(*) from placements p where p.rank<=3 and exists(select 1 from placements l where l.last_place and l.played=l.available and l.day<p.day))
 ) into v_stats;
 return v_stats || jsonb_build_object(
  'referrals',(select count(*) from gf_private.referrals where inviter=p_actor),
  'scoreRevisits',coalesce((select max(visits) from gf_private.achievement_activity where user_id=p_actor and kind='score-revisit'),0),
  'leaderboardChecks',coalesce((select max(visits) from gf_private.achievement_activity where user_id=p_actor and kind='leaderboard-check'),0),
  'answerInspections',(select count(*) from gf_private.achievement_activity where user_id=p_actor and kind='answer-review' and round_mask=31)
 );
end;$$;
revoke all on function public.gf_achievement_stats(uuid) from public,anon,authenticated;
grant execute on function public.gf_achievement_stats(uuid) to service_role;

create or replace function public.gf_world_leaderboard(p_actor uuid,p_date date,p_game text default 'all') returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare v_result jsonb;v_today date := (now() at time zone 'America/Los_Angeles')::date;
begin
 if p_date is null or p_date<>v_today or p_game not in ('all','country','pop','nfl','mlb') or p_game is null then raise exception 'invalid_filter';end if;
 with releases as materialized (
  select id,maximum from public.gf_daily_releases where published and release_date=p_date and (p_game='all' or game_id=p_game)
 ), totals as (
  select p.user_id,p.player_id,p.display_name,sum(r.points)::integer as points,count(*)::integer as played
  from releases d join public.gf_results r on r.release_id=d.id join public.gf_profiles p on p.user_id=r.user_id
  where p.world_visible and p.name_chosen
   and not exists(select 1 from public.gf_blocks b where p_actor is not null and ((b.blocker=p_actor and b.blocked=p.user_id) or (b.blocked=p_actor and b.blocker=p.user_id)))
  group by p.user_id,p.player_id,p.display_name
 ), ranked as materialized (
  select *,rank() over(order by points desc) as rank from totals
 ), selected as (
  select * from (select * from ranked order by points desc,user_id limit 20) top_scores
  union all select * from ranked where user_id=p_actor and user_id not in (select user_id from ranked order by points desc,user_id limit 20)
 )
 select jsonb_build_object('scope','world','start',p_date,'end',p_date,'possible',coalesce((select sum(maximum) from releases),0),
  'available',(select count(*) from releases),'totalPlayers',(select count(*) from ranked),
  'joined',coalesce((select world_visible from public.gf_profiles where user_id=p_actor),false),
  'rows',coalesce((select jsonb_agg(jsonb_build_object('playerId',player_id,'experience',(select jsonb_build_object('xp',e.xp,'level',1+e.xp/100) from gf_private.player_experience e where e.user_id=selected.user_id),'name',display_name,'points',points,'played',played,'days',1,'rank',rank,'isYou',user_id=p_actor) order by points desc,user_id) from selected),'[]')) into v_result;
 return v_result;
end;$$;
