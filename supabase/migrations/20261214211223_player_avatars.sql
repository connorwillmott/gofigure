-- Optional profile pictures. Defaults preserve existing profiles and scores.
alter table public.gf_profiles add column avatar_preset text,
 add column avatar_path text, add column avatar_version integer not null default 0, add column avatar_delete_until timestamptz;
alter table public.gf_profiles add constraint gf_avatar_choice check (
 (avatar_preset is null or avatar_preset in ('cool-globe','lucky-duck','space-cadet','good-egg','big-brain','night-owl','ghost-mode','cat-person','hot-dog','double-six'))
 and not(avatar_preset is not null and avatar_path is not null)
 and (avatar_path is null or avatar_path ~ ('^'||player_id::text||'/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.jpg$'))
 and avatar_version>=0);
create function gf_private.avatar_value(p public.gf_profiles) returns jsonb
language sql stable security invoker set search_path='' as $$
 select case when p.avatar_delete_until>now() then jsonb_build_object('kind','initials') when p.avatar_path is not null then jsonb_build_object('kind','photo','path',p.avatar_path)
 when p.avatar_preset is not null then jsonb_build_object('kind','preset','id',p.avatar_preset)
 else jsonb_build_object('kind','initials') end;
$$;
create function public.gf_avatar_preferences(p_actor uuid,p_kind text default null,p_value text default null,p_expected integer default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare p public.gf_profiles; old_path text;
begin
 select * into p from public.gf_profiles where user_id=p_actor and name_chosen for update;
 if not found then raise exception 'profile_required'; end if;
 old_path:=p.avatar_path;
 if p_kind is not null then
  if p.avatar_delete_until>now() then raise exception 'avatar_locked';end if;
  if p_expected is null or p_expected<>p.avatar_version then raise exception 'avatar_conflict';end if;
  if p_kind not in ('initials','preset','photo') or (p_kind='initials' and p_value is not null) or (p_kind<>'initials' and p_value is null) then raise exception 'invalid_avatar';end if;
  update public.gf_profiles set avatar_preset=case when p_kind='preset' then p_value end,
   avatar_path=case when p_kind='photo' then p_value end,avatar_version=avatar_version+1 where user_id=p_actor returning * into p;
 end if;
 return jsonb_build_object('avatar',gf_private.avatar_value(p),'version',p.avatar_version,'locked',coalesce(p.avatar_delete_until>now(),false),'playerId',p.player_id,'name',p.display_name,'previousPath',old_path);
end;
$$;
create function public.gf_player_avatars(p_actor uuid,p_ids uuid[]) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
begin
 if coalesce(cardinality(p_ids),0)>201 then raise exception 'invalid_players';end if;
 if p_actor is not null and not exists(select 1 from public.gf_profiles where user_id=p_actor and name_chosen) then raise exception 'profile_required';end if;
 return coalesce((select jsonb_object_agg(p.player_id,gf_private.avatar_value(p)) from public.gf_profiles p where p.player_id=any(p_ids)
  and p.name_chosen and ((p_actor is null and p.world_visible) or (p_actor is not null and gf_private.player_visible(p_actor,p.user_id)))),'{}');
end;
$$;
revoke all on function gf_private.avatar_value(public.gf_profiles),public.gf_avatar_preferences(uuid,text,text,integer),public.gf_player_avatars(uuid,uuid[]) from public,anon,authenticated;
grant execute on function gf_private.avatar_value(public.gf_profiles),public.gf_avatar_preferences(uuid,text,text,integer),public.gf_player_avatars(uuid,uuid[]) to service_role;
-- Supabase has Storage; the isolated test database deliberately does not.
-- Private bucket, JPEG only, server writes only. No browser upload policies.
do $$begin
 if to_regclass('storage.buckets') is not null then
  insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('gf-avatars','gf-avatars',false,98304,array['image/jpeg']);
  execute 'create policy gf_avatars_server_only on storage.objects as restrictive for all to anon,authenticated using(bucket_id<>''gf-avatars'') with check(bucket_id<>''gf-avatars'')';
 end if;
end$$;

create index gf_avatar_path_idx on public.gf_profiles(avatar_path) where avatar_path is not null;
create table gf_private.avatar_upload_limits(
 user_id uuid primary key references public.gf_profiles(user_id) on delete cascade,
 started_at timestamptz not null,used integer not null check(used between 1 and 5)
);
alter table gf_private.avatar_upload_limits enable row level security;
revoke all on gf_private.avatar_upload_limits from public,anon,authenticated;
grant select,insert,update,delete on gf_private.avatar_upload_limits to service_role;
create function public.gf_avatar_upload_allowed(p_actor uuid) returns boolean
language plpgsql security invoker set search_path='' as $$
declare p public.gf_profiles; used_count integer;
begin
 select * into p from public.gf_profiles where user_id=p_actor and name_chosen for update;
 if not found then raise exception 'profile_required';end if;
 if p.avatar_delete_until>now() then raise exception 'avatar_locked';end if;
 select used into used_count from gf_private.avatar_upload_limits where user_id=p_actor and started_at>now()-interval '10 minutes';
 if used_count>=5 then raise exception 'avatar_limit';end if;
 insert into gf_private.avatar_upload_limits values(p_actor,now(),1)
 on conflict(user_id) do update set used=case when avatar_upload_limits.started_at<=now()-interval '10 minutes' then 1 else avatar_upload_limits.used+1 end,
  started_at=case when avatar_upload_limits.started_at<=now()-interval '10 minutes' then now() else avatar_upload_limits.started_at end;
 return true;
end;
$$;
create function public.gf_avatar_delete_state(p_actor uuid,p_begin boolean) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare p public.gf_profiles;
begin
 select * into p from public.gf_profiles where user_id=p_actor for update;
 if not found then return null;end if;
 update public.gf_profiles set avatar_delete_until=case when p_begin then now()+interval '2 minutes' end,avatar_version=avatar_version+1 where user_id=p_actor;
 return jsonb_build_object('playerId',p.player_id);
end;
$$;
-- Read Storage metadata only. The server deletes bytes through the Storage API.
-- Fresh uploads and every currently selected photo are excluded.
create function public.gf_avatar_orphans() returns jsonb
language plpgsql stable security invoker set search_path='' as $$
begin
 if to_regclass('storage.objects') is null then return '[]';end if;
 return coalesce((select jsonb_agg(name) from (
  select o.name from storage.objects o where o.bucket_id='gf-avatars'
   and o.created_at<now()-interval '24 hours'
   and o.name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
   and not exists(select 1 from public.gf_profiles p where p.avatar_path=o.name)
  order by o.created_at,o.name limit 20
 ) candidates),'[]');
end;
$$;
revoke all on function public.gf_avatar_upload_allowed(uuid),public.gf_avatar_delete_state(uuid,boolean),public.gf_avatar_orphans() from public,anon,authenticated;
grant execute on function public.gf_avatar_upload_allowed(uuid),public.gf_avatar_delete_state(uuid,boolean),public.gf_avatar_orphans() to service_role;

notify pgrst, 'reload schema';
