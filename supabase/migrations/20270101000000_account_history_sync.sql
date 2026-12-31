-- Only the history_page LIMIT changes relative to 20261214044423.
-- Do not supersede a different installed definition, even if the change
-- would affect only an older result or a non-history operation.
do $guard$
declare
 -- Require the exact clock expression separately. Date-frozen DB fixtures
 -- substitute this same literal in both migrations before replay.
 clock_source constant text := $date$(now() at time zone 'America/Los_Angeles')::date$date$;
begin
 if not exists (
  select 1 from pg_catalog.pg_proc p join pg_catalog.pg_language l on l.oid=p.prolang
  where p.oid='public.gf_social(uuid,text,jsonb)'::regprocedure
   and l.lanname='plpgsql' and p.prokind='f' and p.prorettype='jsonb'::regtype
   and not p.proretset and not p.prosecdef and not p.proisstrict and not p.proleakproof
   and p.provolatile='v' and p.proparallel='u' and p.proconfig=array['search_path=""']
   and p.proargnames=array['p_actor','p_action','p_data']
   and pg_catalog.pg_get_expr(p.proargdefaults,0)='''{}''::jsonb'
   and not pg_catalog.has_function_privilege('anon',p.oid,'execute')
   and not pg_catalog.has_function_privilege('authenticated',p.oid,'execute')
   and pg_catalog.has_function_privilege('service_role',p.oid,'execute')
   and pg_catalog.strpos(p.prosrc,clock_source)>0
   and pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
    pg_catalog.replace(p.prosrc,clock_source,'@clock@'),'UTF8')),'hex')
    ='dd2c1a22f55bf372c3d4ae49120be31cd875865050b77cc6f8b547dc92ababe1'
 ) then raise exception 'Unexpected gf_social definition. Review history sync before applying.';end if;
end;
$guard$;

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
   order by r.accepted_at desc,r.release_id desc limit case when p_data->'sync'='true'::jsonb then 2000 else 100 end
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
