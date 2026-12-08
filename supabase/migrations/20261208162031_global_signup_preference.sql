-- Save the name and the visible signup choice together. Unchecked never appears publicly.
create function public.gf_profile_setup(p_actor uuid,p_name text,p_global boolean) returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
 if p_actor is null or not exists(select 1 from public.gf_profiles where user_id=p_actor) then raise exception 'profile_required';end if;
 if p_name is null or char_length(btrim(p_name)) not between 1 and 30 or p_name ~ '[[:cntrl:]]' or p_global is null then raise exception 'invalid_profile';end if;
 update public.gf_profiles set display_name=btrim(p_name),name_chosen=true,world_visible=p_global where user_id=p_actor;
 return jsonb_build_object('id',p_actor,'name',btrim(p_name),'needsName',false,'globalVisible',p_global);
end;$$;
revoke all on function public.gf_profile_setup(uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.gf_profile_setup(uuid,text,boolean) to service_role;

-- One-time enrollment of the existing accounts, requested by the site owner.
update public.gf_profiles set world_visible=true;
