begin;
insert into auth.users(id,email,email_confirmed_at,is_anonymous) values('30000000-0000-4000-8000-000000000001','signup-fixture@example.invalid',now(),false);
set local role service_role;
select public.gf_social('30000000-0000-4000-8000-000000000001','profile');
do $$declare actor uuid:='30000000-0000-4000-8000-000000000001';begin
 perform public.gf_profile_setup(actor,'New player',false);
 if not exists(select 1 from public.gf_profiles where user_id=actor and name_chosen and not world_visible and display_name='New player') then raise exception 'unchecked signup published';end if;
 perform public.gf_social(actor,'profile','{"displayName":"Renamed player"}');
 if exists(select 1 from public.gf_profiles where user_id=actor and world_visible) then raise exception 'name edit changed preference';end if;
 perform public.gf_profile_setup(actor,'Global player',true);
 if not exists(select 1 from public.gf_profiles where user_id=actor and name_chosen and world_visible) then raise exception 'checked signup not enrolled';end if;
 perform public.gf_world_preference(actor,false);
 if exists(select 1 from public.gf_profiles where user_id=actor and world_visible) then raise exception 'leaving Global failed';end if;
 begin perform public.gf_profile_setup(actor,'',true);raise exception 'invalid name accepted';exception when raise_exception then if sqlerrm<>'invalid_profile' then raise;end if;end;
end$$;
reset role;
do $$begin if has_function_privilege('anon','public.gf_profile_setup(uuid,text,boolean)','EXECUTE') or has_function_privilege('authenticated','public.gf_profile_setup(uuid,text,boolean)','EXECUTE') then raise exception 'setup RPC exposed';end if;end$$;
rollback;
select 'PASS: checked/unchecked Global signup saved atomically, rename preserves choice, leaving works, service-only setup' as result;
