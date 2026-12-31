-- Service-only opt-in for account sync. Always run the original first page,
-- including the actor/profile checks and transaction-scoped actor lock.
create function public.gf_history_sync(p_actor uuid,p_data jsonb default '{}') returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 first_page jsonb := public.gf_social(p_actor,'history_page',p_data);
 batch jsonb;
begin
 if jsonb_typeof(first_page) is distinct from 'array' then raise exception 'invalid_history_page';end if;
 if jsonb_array_length(first_page)<100 then return first_page;end if;
 if jsonb_array_length(first_page)<>100 then raise exception 'invalid_history_page';end if;

 -- Match gf_social history_page, including its actor predicate and keyset.
 -- Use the same snapshot for the full batch. Fail closed if the first 100
 -- rows disagree, e.g. after an incompatible projection or ordering change.
 select jsonb_agg(row_to_json(x)) into batch from (
  select r.release_id as id,d.game_id as game,d.edition,d.release_date as date,
   r.points,r.competitive,not r.competitive as "forFun",r.accepted_at as "acceptedAt"
  from public.gf_results r join public.gf_daily_releases d on d.id=r.release_id
  where r.user_id=p_actor and (p_data->>'before' is null or
   (r.accepted_at,r.release_id)<((p_data->>'before')::timestamptz,p_data->>'beforeId'))
  order by r.accepted_at desc,r.release_id desc limit 2000
 ) x;
 if first_page is distinct from (
  select jsonb_agg(item order by i) from jsonb_array_elements(batch) with ordinality as t(item,i) where i<=100
 ) then raise exception 'invalid_history_page';end if;
 return batch;
end;$$;
revoke all on function public.gf_history_sync(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.gf_history_sync(uuid,jsonb) to service_role;
