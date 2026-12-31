-- Check one Friends week without sending puzzle payloads. A release without
-- a saved snapshot must still go through gf_publish_release to create one.
create function public.gf_published_week(p_end date)
returns table(id text, hash text)
language sql stable security invoker set search_path='' as $$
 select d.id,d.content_hash
 from public.gf_daily_releases d
 join gf_private.release_snapshots s on s.release_id=d.id
 where d.published and d.release_date between p_end-6 and p_end
$$;
revoke all on function public.gf_published_week(date) from public,anon,authenticated;
grant execute on function public.gf_published_week(date) to service_role;
