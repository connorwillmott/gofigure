create table gf_private.release_snapshots (
 release_id text primary key references public.gf_daily_releases on delete restrict,
 payload jsonb not null check(jsonb_typeof(payload)='object')
);
alter table gf_private.release_snapshots enable row level security;
create policy gf_no_browser_snapshots on gf_private.release_snapshots for all to anon,authenticated using(false) with check(false);
revoke all on gf_private.release_snapshots from public,anon,authenticated;
grant select,insert on gf_private.release_snapshots to service_role;
create function public.gf_publish_release(p_data jsonb) returns void language plpgsql security invoker set search_path='' as $$
declare stored_hash text;begin
 insert into public.gf_daily_releases(id,game_id,release_date,edition,content_hash,scoring_version,maximum,published)
 values(p_data->>'id',p_data->>'game',(p_data->>'date')::date,p_data->>'edition',p_data->>'hash',2,15,true) on conflict do nothing;
 select content_hash into stored_hash from public.gf_daily_releases where id=p_data->>'id' for share;
 if stored_hash is distinct from p_data->>'hash' then raise exception 'release_conflict';end if;
 insert into gf_private.release_snapshots(release_id,payload) values(p_data->>'id',p_data->'payload') on conflict do nothing;
end;$$;
revoke all on function public.gf_publish_release(jsonb) from public,anon,authenticated;
grant execute on function public.gf_publish_release(jsonb) to service_role;
create function public.gf_release_snapshot(p_id text) returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',d.id,'game',d.game_id,'date',d.release_date,'edition',d.edition,'hash',d.content_hash,'payload',s.payload)
 from public.gf_daily_releases d join gf_private.release_snapshots s on s.release_id=d.id where d.id=p_id and d.published;
$$;
revoke all on function public.gf_release_snapshot(text) from public,anon,authenticated;
grant execute on function public.gf_release_snapshot(text) to service_role;
create function gf_private.session_recent(p_actor uuid,p_session uuid) returns boolean language sql stable security definer set search_path='' as $$
 select current_setting('role',true)='service_role' and exists(select 1 from auth.sessions where id=p_session and user_id=p_actor and created_at>=now()-interval '10 minutes');
$$;
revoke all on function gf_private.session_recent(uuid,uuid) from public,anon,authenticated;
grant execute on function gf_private.session_recent(uuid,uuid) to service_role;
create function public.gf_session_recent(p_actor uuid,p_session uuid) returns boolean language sql stable security invoker set search_path='' as $$select gf_private.session_recent(p_actor,p_session);$$;
revoke all on function public.gf_session_recent(uuid,uuid) from public,anon,authenticated;
grant execute on function public.gf_session_recent(uuid,uuid) to service_role;
