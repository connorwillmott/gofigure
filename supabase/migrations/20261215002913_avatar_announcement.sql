-- One offer per account. No changes to scores, choices or existing pictures.
create table gf_private.avatar_notices (
 user_id uuid primary key references public.gf_profiles(user_id) on delete cascade,
 offered_at timestamptz not null default now()
);
alter table gf_private.avatar_notices enable row level security;
revoke all on gf_private.avatar_notices from public,anon,authenticated;
grant select,insert on gf_private.avatar_notices to service_role;
create policy avatar_notice_service on gf_private.avatar_notices
 for all to service_role using(true) with check(true);

create function public.gf_avatar_notice(
 p_actor uuid,p_claim boolean default false,
 p_today date default (timezone('America/Los_Angeles',now())::date)
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare p public.gf_profiles; offered integer;
begin
 if p_today is null or p_today<date '2026-12-15' then
  return jsonb_build_object('eligible',false);
 end if;
 if p_claim then
  select * into p from public.gf_profiles where user_id=p_actor and name_chosen for update;
 else
  select * into p from public.gf_profiles where user_id=p_actor and name_chosen;
 end if;
 if not found or p.avatar_preset is not null or p.avatar_path is not null
  or p.avatar_version<>0 or p.avatar_delete_until>now() then
  return jsonb_build_object('eligible',false);
 end if;
 if p_claim then
  insert into gf_private.avatar_notices(user_id) values(p_actor) on conflict do nothing;
  get diagnostics offered=row_count;
  return jsonb_build_object('eligible',offered=1,'claimed',offered=1);
 end if;
 return jsonb_build_object('eligible',not exists(select 1 from gf_private.avatar_notices where user_id=p_actor));
end $$;
revoke all on function public.gf_avatar_notice(uuid,boolean,date) from public,anon,authenticated;
grant execute on function public.gf_avatar_notice(uuid,boolean,date) to service_role;
