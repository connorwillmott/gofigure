begin;
insert into auth.users(id,email,email_confirmed_at,is_anonymous)
select ('40000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'group-'||i||'@example.invalid',now(),false from generate_series(1,4)i;
set local role service_role;
select public.gf_social(('40000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'profile',jsonb_build_object('displayName','Group player '||i)) from generate_series(1,4)i;
select public.gf_social('40000000-0000-4000-8000-000000000001','invite_create',jsonb_build_object('hash',repeat('e',64)));
select public.gf_social('40000000-0000-4000-8000-000000000002','invite_accept',jsonb_build_object('hash',repeat('e',64)));
select public.gf_social('40000000-0000-4000-8000-000000000003','invite_accept',jsonb_build_object('hash',repeat('e',64)));
select public.gf_social('40000000-0000-4000-8000-000000000002','invite_accept',jsonb_build_object('hash',repeat('e',64)));
do $$begin
 if (select count(*) from gf_private.invite_redemptions where token_hash=repeat('e',64))<>2 then raise exception 'duplicate or missing redemption';end if;
 if exists(select 1 from public.gf_friendships where user_low='40000000-0000-4000-8000-000000000002' and user_high='40000000-0000-4000-8000-000000000003') then raise exception 'recipients auto-connected';end if;
 if jsonb_array_length(public.gf_social('40000000-0000-4000-8000-000000000001','invites'))<>1 then raise exception 'used group link hidden from owner';end if;
end$$;
select public.gf_social('40000000-0000-4000-8000-000000000001','friend_remove','{"id":"40000000-0000-4000-8000-000000000002"}');
do $$begin
 begin perform public.gf_social('40000000-0000-4000-8000-000000000002','invite_accept',jsonb_build_object('hash',repeat('e',64)));raise exception 'removed friend restored';exception when raise_exception then if sqlerrm<>'invite_unavailable' then raise;end if;end;
end$$;
select public.gf_social('40000000-0000-4000-8000-000000000001','invite_revoke',jsonb_build_object('hash',repeat('e',64)));
do $$begin
 begin perform public.gf_social('40000000-0000-4000-8000-000000000004','invite_accept',jsonb_build_object('hash',repeat('e',64)));raise exception 'revoked group link accepted';exception when raise_exception then if sqlerrm<>'invite_unavailable' then raise;end if;end;
end$$;
select public.gf_social('40000000-0000-4000-8000-000000000001','invite_create',jsonb_build_object('hash',repeat('d',64)));
update gf_private.invites set created_at=now()-interval '8 days',expires_at=now()-interval '1 day' where token_hash=repeat('d',64);
do $$begin
 begin perform public.gf_social('40000000-0000-4000-8000-000000000004','invite_accept',jsonb_build_object('hash',repeat('d',64)));raise exception 'expired group link accepted';exception when raise_exception then if sqlerrm<>'invite_unavailable' then raise;end if;end;
end$$;
reset role;
insert into auth.users(id,email,email_confirmed_at,is_anonymous) select md5('group-limit-'||i)::uuid,'cap-'||i||'@example.invalid',now(),false from generate_series(1,199)i;
insert into public.gf_profiles(user_id,display_name) select md5('group-limit-'||i)::uuid,'Capacity fixture' from generate_series(1,199)i;
insert into public.gf_friendships(user_low,user_high) select least('40000000-0000-4000-8000-000000000001'::uuid,md5('group-limit-'||i)::uuid),greatest('40000000-0000-4000-8000-000000000001'::uuid,md5('group-limit-'||i)::uuid) from generate_series(1,199)i;
set local role service_role;
select public.gf_social('40000000-0000-4000-8000-000000000001','invite_create',jsonb_build_object('hash',repeat('c',64)));
do $$begin
 begin perform public.gf_social('40000000-0000-4000-8000-000000000004','invite_accept',jsonb_build_object('hash',repeat('c',64)));raise exception 'friend limit bypassed';exception when raise_exception then if sqlerrm<>'friend_limit' then raise;end if;end;
 if exists(select 1 from gf_private.invite_redemptions where token_hash=repeat('c',64)) then raise exception 'failed acceptance recorded';end if;
end$$;
reset role;
set local role authenticated;
do $$begin
 begin perform * from gf_private.invite_redemptions;raise exception 'redemption history exposed';exception when insufficient_privilege then null;end;
end$$;
reset role;
rollback;
select 'PASS: reusable group links, per-person idempotence, direct friendships only, owner revocation after use, expiry, removal protection, friend limit and private redemption history; fixtures rolled back' as result;
