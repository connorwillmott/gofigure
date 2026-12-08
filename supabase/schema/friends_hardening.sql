-- Explicit deny policies make intended service-only access visible to advisors.
create policy gf_no_browser_releases on public.gf_daily_releases for all to anon,authenticated using(false) with check(false);
create policy gf_no_browser_friends on public.gf_friendships for all to anon,authenticated using(false) with check(false);
create policy gf_no_browser_blocks on public.gf_blocks for all to anon,authenticated using(false) with check(false);
create policy gf_no_browser_invites on gf_private.invites for all to anon,authenticated using(false) with check(false);
create policy gf_no_browser_details on gf_private.result_details for all to anon,authenticated using(false) with check(false);
create table gf_private.rate_limits (
 user_id uuid primary key references auth.users(id) on delete cascade,
 window_start timestamptz not null default now(),requests integer not null default 0
);
alter table gf_private.rate_limits enable row level security;
create policy gf_no_browser_limits on gf_private.rate_limits for all to anon,authenticated using(false) with check(false);
revoke all on gf_private.rate_limits from public,anon,authenticated;
grant all on gf_private.rate_limits to service_role;
create function public.gf_rate_limit(p_actor uuid) returns boolean language sql security invoker set search_path='' as $$
 insert into gf_private.rate_limits(user_id,requests) values(p_actor,1)
 on conflict(user_id) do update set
 requests=case when gf_private.rate_limits.window_start<now()-interval '1 minute' then 1 else gf_private.rate_limits.requests+1 end,
 window_start=case when gf_private.rate_limits.window_start<now()-interval '1 minute' then now() else gf_private.rate_limits.window_start end
 returning requests<=120;
$$;
revoke all on function public.gf_rate_limit(uuid) from public,anon,authenticated;
grant execute on function public.gf_rate_limit(uuid) to service_role;
-- Auth getUser validates a token, but a revoked session must also be rejected.
-- A narrow private SECURITY DEFINER lookup avoids granting access to Auth tables.
-- Only the verified server service role can invoke it; no client role has EXECUTE.
create function gf_private.session_active(p_actor uuid,p_session uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select current_setting('role',true)='service_role' and exists(
  select 1 from auth.sessions s join auth.users u on u.id=s.user_id
  where s.id=p_session and s.user_id=p_actor and (s.not_after is null or s.not_after>now())
  and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
  and (u.banned_until is null or u.banned_until<=now())
 );
$$;
revoke all on function gf_private.session_active(uuid,uuid) from public,anon,authenticated;
grant execute on function gf_private.session_active(uuid,uuid) to service_role;
create function public.gf_session_active(p_actor uuid,p_session uuid) returns boolean
language sql stable security invoker set search_path='' as $$select gf_private.session_active(p_actor,p_session);$$;
revoke all on function public.gf_session_active(uuid,uuid) from public,anon,authenticated;
grant execute on function public.gf_session_active(uuid,uuid) to service_role;
-- Published grading identity cannot change after anyone has a result.
create function gf_private.release_immutable() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if exists(select 1 from public.gf_results where release_id=old.id) and new is distinct from old then raise exception 'release_has_results';end if;
 return new;
end;$$;
revoke all on function gf_private.release_immutable() from public,anon,authenticated;
create trigger gf_release_immutable before update on public.gf_daily_releases for each row execute function gf_private.release_immutable();
