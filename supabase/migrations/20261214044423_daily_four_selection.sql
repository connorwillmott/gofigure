-- Additive choose-four rollout. Existing scores and historical standings stay intact.
create table gf_private.daily_selections (
 user_id uuid not null references public.gf_profiles(user_id) on delete cascade,
 play_date date not null,
 games text[] not null check(array_ndims(games)=1 and cardinality(games)=4 and array_position(games,null) is null and games[1]<>games[2] and games[1]<>games[3] and games[1]<>games[4] and games[2]<>games[3] and games[2]<>games[4] and games[3]<>games[4] and games <@ array['country','pop','history','nature','nfl','mlb']::text[]),
 locked_at timestamptz not null default now(), primary key(user_id,play_date)
);
alter table gf_private.daily_selections enable row level security;
revoke all on gf_private.daily_selections from public,anon,authenticated;
grant select,insert on gf_private.daily_selections to service_role;
create policy gf_no_browser_daily_selections on gf_private.daily_selections for all to anon,authenticated using(false) with check(false);
alter table public.gf_results add column competitive boolean not null default true;
create index gf_results_competitive_release_idx on public.gf_results(release_id,user_id) where competitive;
alter table public.gf_daily_releases drop constraint gf_daily_releases_game_id_check;
alter table public.gf_daily_releases add constraint gf_daily_releases_game_id_check check(game_id in ('country','pop','history','nature','nfl','mlb'));
alter table gf_private.personal_imports drop constraint personal_imports_game_id_check;
alter table gf_private.personal_imports add constraint personal_imports_game_id_check check(game_id in ('country','pop','history','nature','nfl','mlb'));

-- If rollout happens after a player submitted on launch day, preserve the original four.
insert into gf_private.daily_selections(user_id,play_date,games)
 select distinct r.user_id,d.release_date,array['country','pop','nfl','mlb']::text[]
 from public.gf_results r join public.gf_daily_releases d on d.id=r.release_id
 where d.release_date>='2026-12-14' on conflict do nothing;

create function public.gf_daily_selection(p_actor uuid,p_date date,p_games text[] default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare v_today date:=(now() at time zone 'America/Los_Angeles')::date;v_games text[];v_requested text[];v_available text[];v_locked boolean;
begin
 if p_actor is null or not exists(select 1 from public.gf_profiles where user_id=p_actor) then raise exception 'profile_required';end if;
 if p_date is null or p_date>v_today then raise exception 'invalid_selection_date';end if;
 if p_date<'2026-12-14' then return jsonb_build_object('date',p_date,'games',array['country','pop','nfl','mlb'],'locked',true,'legacy',true,'required',4);end if;
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select array_agg(game_id order by game_id) into v_available from public.gf_daily_releases where published and release_date=p_date;
 select games into v_games from gf_private.daily_selections where user_id=p_actor and play_date=p_date;
 v_locked:=found;
 -- A cached four-game client may have completed before the expanded calendar arrived.
 -- Preserve its accepted counted games; do not let a later picker replace them.
 if not v_locked and cardinality(v_available)>=4 and exists(select 1 from public.gf_results r join public.gf_daily_releases d on d.id=r.release_id where r.user_id=p_actor and r.competitive and d.release_date=p_date) then
  select array_agg(game_id order by game_id) into v_games from (
   select game_id,min(priority) as priority from (
    select d.game_id,0 as priority from public.gf_results r join public.gf_daily_releases d on d.id=r.release_id where r.user_id=p_actor and r.competitive and d.release_date=p_date
    union all select x,case when x in ('country','pop','nfl','mlb') then 1 else 2 end from unnest(v_available)x
   ) choices group by game_id order by min(priority),game_id limit 4
  ) selected;
  insert into gf_private.daily_selections(user_id,play_date,games)values(p_actor,p_date,v_games);
  v_locked:=true;
 end if;
 if p_games is not null then
  if p_date<>v_today or cardinality(p_games)<>4 or array_position(p_games,null) is not null or (select count(distinct x) from unnest(p_games)x)<>4 or not(p_games <@ coalesce(v_available,'{}')) then raise exception 'invalid_selection';end if;
  select array_agg(x order by x) into v_requested from unnest(p_games)x;
  if v_locked then
   return jsonb_build_object('date',p_date,'games',v_games,'locked',true,'legacy',false,'required',4,'conflict',not(v_requested @> v_games and v_requested <@ v_games));
  end if;
  if exists(select 1 from public.gf_results r join public.gf_daily_releases d on d.id=r.release_id where r.user_id=p_actor and d.release_date=p_date) then raise exception 'selection_already_started';end if;
  insert into gf_private.daily_selections(user_id,play_date,games)values(p_actor,p_date,v_requested);
  v_games:=v_requested;v_locked:=true;
 end if;
 -- When the published set is four or fewer there is no impossible choice screen.
 if not v_locked and coalesce(cardinality(v_available),0)<=4 then
  return jsonb_build_object('date',p_date,'games',coalesce(v_available,'{}'),'locked',true,'legacy',false,'implicit',true,'required',least(4,coalesce(cardinality(v_available),0)));
 end if;
 return jsonb_build_object('date',p_date,'games',coalesce(v_games,'{}'),'locked',v_locked,'legacy',false,'required',4);
end;$$;
revoke all on function public.gf_daily_selection(uuid,date,text[]) from public,anon,authenticated;
grant execute on function public.gf_daily_selection(uuid,date,text[]) to service_role;

create function gf_private.force_competitive_selection()returns trigger
language plpgsql security invoker set search_path='' as $$
declare d public.gf_daily_releases;chosen text[];available integer;
begin
 perform pg_advisory_xact_lock(hashtextextended(new.user_id::text,0));
 select * into d from public.gf_daily_releases where id=new.release_id;
 if d.release_date<'2026-12-14' then new.competitive:=true;return new;end if;
 select games into chosen from gf_private.daily_selections where user_id=new.user_id and play_date=d.release_date;
 if not found then
  select count(*) into available from public.gf_daily_releases where published and release_date=d.release_date;
  if available>4 then raise exception 'selection_required';end if;
  new.competitive:=true;
 else new.competitive:=d.game_id=any(chosen);end if;
 return new;
end;$$;
revoke all on function gf_private.force_competitive_selection() from public,anon,authenticated;
grant execute on function gf_private.force_competitive_selection() to service_role;
create trigger gf_force_competitive before insert or update of competitive,user_id,release_id on public.gf_results for each row execute function gf_private.force_competitive_selection();

create or replace function public.gf_social(p_actor uuid,p_action text,p_data jsonb default '{}') returns jsonb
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
   update public.gf_profiles set display_name=btrim(p_data->>'displayName'),name_chosen=true where user_id=p_actor;
  end if;
  select * into v_profile from public.gf_profiles where user_id=p_actor;
  return jsonb_build_object('id',v_profile.user_id,'name',v_profile.display_name,'needsName',not v_profile.name_chosen);
 end if;
 if not exists(select 1 from public.gf_profiles where user_id=p_actor) then raise exception 'profile_required'; end if;
 if p_action='review' then
  return (select jsonb_build_object('points',r.points,'roundPoints',r.round_points,'transcript',d.transcript,'acceptedAt',r.accepted_at)
   from public.gf_results r join gf_private.result_details d using(user_id,release_id) where r.user_id=p_actor and r.release_id=p_data->>'release');
 elsif p_action='history_page' then
  return coalesce((select jsonb_agg(row_to_json(x)) from (
   select r.release_id as id,d.game_id as game,d.edition,d.release_date as date,r.points,r.competitive,not r.competitive as "forFun",r.accepted_at as "acceptedAt"
   from public.gf_results r join public.gf_daily_releases d on d.id=r.release_id
   where r.user_id=p_actor and (p_data->>'before' is null or (r.accepted_at,r.release_id)<((p_data->>'before')::timestamptz,p_data->>'beforeId'))
   order by r.accepted_at desc,r.release_id desc limit 100
  ) x),'[]');
 elsif p_action='blocks' then
  return coalesce((select jsonb_agg(jsonb_build_object('id',p.user_id,'name',p.display_name)) from public.gf_blocks b join public.gf_profiles p on p.user_id=b.blocked where b.blocker=p_actor),'[]');
 elsif p_action='imports' then
  return coalesce((select jsonb_agg(jsonb_build_object('game',game_id,'edition',edition,'score',points,'date',null)) from gf_private.personal_imports where user_id=p_actor),'[]');
 elsif p_action='import' then
  if jsonb_typeof(p_data->'records')<>'array' or jsonb_array_length(p_data->'records')>1000 then raise exception 'invalid_import';end if;
  insert into gf_private.personal_imports(user_id,game_id,edition,points)
   select p_actor,x->>'game',x->>'edition',(x->>'score')::integer from jsonb_array_elements(p_data->'records') x
   on conflict(user_id,game_id,edition) do nothing;
  return '{}';
 end if;
 if p_action='invite_create' then
  if (select count(*) from gf_private.invites where inviter=p_actor and revoked_at is null and expires_at>now())>=10 then raise exception 'invite_limit'; end if;
  insert into gf_private.invites(token_hash,inviter,expires_at) values(p_data->>'hash',p_actor,now()+interval '7 days');
  return jsonb_build_object('expiresInDays',7);
 elsif p_action='invites' then
  return coalesce((select jsonb_agg(jsonb_build_object('id',token_hash,'expiresAt',expires_at)) from gf_private.invites where inviter=p_actor and revoked_at is null and expires_at>now()),'[]');
 elsif p_action='invite_revoke' then
  update gf_private.invites set revoked_at=now() where token_hash=p_data->>'hash' and inviter=p_actor;
  return '{}';
 elsif p_action in ('invite_preview','invite_accept') then
  select * into v_invite from gf_private.invites where token_hash=p_data->>'hash' for update;
  if not found or v_invite.revoked_at is not null or v_invite.expires_at<=now() then raise exception 'invite_unavailable'; end if;
  v_other:=v_invite.inviter;
  if v_other=p_actor then raise exception 'self_invite'; end if;
  v_low:=least(p_actor,v_other);v_high:=greatest(p_actor,v_other);
  -- Pair lock plus profile locks serialize both directions and enforce caps.
  perform 1 from public.gf_profiles where user_id in (p_actor,v_other) order by user_id for update;
  if exists(select 1 from public.gf_blocks where (blocker=p_actor and blocked=v_other) or (blocker=v_other and blocked=p_actor)) then raise exception 'invite_unavailable'; end if;
  if exists(select 1 from gf_private.invite_redemptions where token_hash=v_invite.token_hash and user_id=p_actor)
     and not exists(select 1 from public.gf_friendships where user_low=v_low and user_high=v_high) then
   raise exception 'invite_unavailable';
  end if;
  if p_action='invite_preview' then
   return (select jsonb_build_object('name',display_name) from public.gf_profiles where user_id=v_other);
  end if;
  if exists(select 1 from public.gf_friendships where user_low=v_low and user_high=v_high) then
   insert into gf_private.invite_redemptions(token_hash,user_id) values(v_invite.token_hash,p_actor) on conflict do nothing;
   return jsonb_build_object('accepted',true);
  end if;
  if (select count(*) from public.gf_friendships where user_low=p_actor or user_high=p_actor)>=200 or (select count(*) from public.gf_friendships where user_low=v_other or user_high=v_other)>=200 then raise exception 'friend_limit'; end if;
  insert into public.gf_friendships(user_low,user_high) values(v_low,v_high) on conflict do nothing;
  insert into gf_private.invite_redemptions(token_hash,user_id) values(v_invite.token_hash,p_actor) on conflict do nothing;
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
   return jsonb_build_object('status','existing','points',v_result.points,'competitive',v_result.competitive,'forFun',not v_result.competitive);
  end if;
  if v_release.release_date<>v_today then raise exception 'release_closed';end if;
  select array_agg(value::integer order by ordinality) into v_points from jsonb_array_elements_text(p_data->'roundPoints') with ordinality;
  insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash)
   values(p_actor,v_release.id,(select sum(x) from unnest(v_points) x),v_points,v_hash) returning * into v_result;
  insert into gf_private.result_details values(p_actor,v_release.id,p_data->'transcript');
  return jsonb_build_object('status','accepted','points',v_result.points,'competitive',v_result.competitive,'forFun',not v_result.competitive);
 elsif p_action in ('leaderboard','history') then
  v_start:=(p_data->>'start')::date;v_end:=(p_data->>'end')::date;v_game:=coalesce(p_data->>'game','all');
  if v_start is null or v_end is null or v_end<v_start or v_end-v_start>6 or v_end>v_today or v_game not in ('all','country','pop','history','nature','nfl','mlb') then raise exception 'invalid_filter';end if;
  -- Start from at most 200 direct friendships, never scan every profile.
  select array_agg(id) into v_people from (
   select p_actor as id
   union all
   select case when user_low=p_actor then user_high else user_low end
   from public.gf_friendships where p_action='leaderboard' and (user_low=p_actor or user_high=p_actor)
  ) allowed where id=p_actor or not exists(
   select 1 from public.gf_blocks where (blocker=p_actor and blocked=allowed.id) or (blocked=p_actor and blocker=allowed.id)
  );
  return jsonb_build_object(
   'people',(select coalesce(jsonb_agg(jsonb_build_object('id',user_id,'name',display_name)),'[]') from public.gf_profiles where user_id=any(v_people)),
   'releases',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'game',game_id,'date',release_date,'maximum',maximum)),'[]') from public.gf_daily_releases where published and release_date between v_start and v_end and (v_game='all' or game_id=v_game)),
   'results',(select coalesce(jsonb_agg(jsonb_build_object('user',r.user_id,'release',r.release_id,'points',r.points)),'[]') from public.gf_results r join public.gf_daily_releases d on d.id=r.release_id where r.user_id=any(v_people) and (p_action='history' or r.competitive) and d.published and d.release_date between v_start and v_end and (v_game='all' or d.game_id=v_game)));
 end if;
 raise exception 'unknown_action';
end;$$;
revoke all on function public.gf_social(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.gf_social(uuid,text,jsonb) to service_role;

create or replace function public.gf_achievement_stats(p_actor uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare v_stats jsonb;
begin
 if p_actor is null or not exists(select 1 from public.gf_profiles where user_id=p_actor) then raise exception 'profile_required';end if;
 perform gf_private.finalize_achievements();
 with results as materialized (
  select r.points,r.round_points,r.competitive,d.maximum,d.game_id,d.release_date as day from public.gf_results r join public.gf_daily_releases d on d.id=r.release_id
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
  select r.day,bool_and(r.points=r.maximum) as perfect, bool_and(r.points in (7,8)) and count(*)>=2 as average from results r where r.competitive group by r.day
  having count(*)=(select least(4,count(*)) from public.gf_daily_releases d where d.published and d.release_date=r.day)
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
 if p_date is null or p_date<>v_today or p_game not in ('all','country','pop','history','nature','nfl','mlb') or p_game is null then raise exception 'invalid_filter';end if;
 with releases as materialized (
  select id,maximum from public.gf_daily_releases where published and release_date=p_date and (p_game='all' or game_id=p_game)
 ), totals as (
  select p.user_id,p.player_id,p.display_name,sum(r.points)::integer as points,count(*)::integer as played
  from releases d join public.gf_results r on r.release_id=d.id join public.gf_profiles p on p.user_id=r.user_id
  where r.competitive and p.world_visible and p.name_chosen
   and not exists(select 1 from public.gf_blocks b where p_actor is not null and ((b.blocker=p_actor and b.blocked=p.user_id) or (b.blocked=p_actor and b.blocker=p.user_id)))
  group by p.user_id,p.player_id,p.display_name
 ), ranked as materialized (
  select *,rank() over(order by points desc) as rank from totals
 ), selected as (
  select * from (select * from ranked order by points desc,user_id limit 20) top_scores
  union all select * from ranked where user_id=p_actor and user_id not in (select user_id from ranked order by points desc,user_id limit 20)
 )
 select jsonb_build_object('scope','world','start',p_date,'end',p_date,'possible',coalesce((select case when p_game='all' then least(60,sum(maximum)) else sum(maximum) end from releases),0),
  'available',(select case when p_game='all' then least(4,count(*)) else count(*) end from releases),'totalPlayers',(select count(*) from ranked),
  'joined',coalesce((select world_visible from public.gf_profiles where user_id=p_actor),false),
  'rows',coalesce((select jsonb_agg(jsonb_build_object('playerId',player_id,'experience',(select jsonb_build_object('xp',e.xp,'level',1+e.xp/100) from gf_private.player_experience e where e.user_id=selected.user_id),'name',display_name,'points',points,'played',played,'days',1,'rank',rank,'isYou',user_id=p_actor) order by points desc,user_id) from selected),'[]')) into v_result;
 return v_result;
end;$$;

create or replace function gf_private.capture_achievements() returns trigger
language plpgsql security invoker set search_path='' as $$
declare v_actor uuid;v_today date:=(now() at time zone 'America/Los_Angeles')::date;v_available integer;
begin
 perform gf_private.finalize_achievements();
 v_actor:=new.user_id;
 select least(4,count(*)) into v_available from public.gf_daily_releases where published and release_date=v_today;
 if v_available=0 then return new;end if;
 insert into gf_private.achievement_days(day,available) values(v_today,v_available)
 on conflict(day) do update set available=excluded.available where not gf_private.achievement_days.finalized;
 -- Serialize with midnight finalization and with other submissions this day.
 perform 1 from gf_private.achievement_days where day=v_today for update;
 if exists(select 1 from gf_private.achievement_days where day=v_today and finalized) then raise exception 'release_closed';end if;
 delete from gf_private.achievement_entries where day=v_today and user_id=v_actor;
 insert into gf_private.achievement_entries(day,user_id,points,played)
 select v_today,r.user_id,sum(r.points),count(*) from public.gf_results r
 join public.gf_daily_releases d on d.id=r.release_id
 join public.gf_profiles p on p.user_id=r.user_id
 where r.competitive and r.user_id=v_actor and d.published and d.release_date=v_today and p.world_visible and p.name_chosen
 group by r.user_id;
 return new;
end;$$;
