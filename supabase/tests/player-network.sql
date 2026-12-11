begin;
insert into auth.users(id,email,email_confirmed_at,is_anonymous)
select ('73000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'player'||n||'@example.invalid',now(),false from generate_series(1,7)n;
insert into public.gf_profiles(user_id,display_name,name_chosen,world_visible,share_achievements)
select id,'Player '||right(id::text,1),true,right(id::text,1) not in ('1','3'),right(id::text,1) in ('2','5') from auth.users;
set local role service_role;
do $$declare a uuid:='73000000-0000-4000-8000-000000000001';b uuid:='73000000-0000-4000-8000-000000000002';c uuid:='73000000-0000-4000-8000-000000000003';d uuid:='73000000-0000-4000-8000-000000000004';e uuid:='73000000-0000-4000-8000-000000000005';f uuid:='73000000-0000-4000-8000-000000000006';bp uuid;cp uuid;dp uuid;ep uuid;fp uuid;rid uuid;x jsonb;y jsonb;job jsonb;payload jsonb;begin
 select player_id into bp from public.gf_profiles where user_id=b;select player_id into cp from public.gf_profiles where user_id=c;select player_id into dp from public.gf_profiles where user_id=d;select player_id into ep from public.gf_profiles where user_id=e;select player_id into fp from public.gf_profiles where user_id=f;
 if bp=b then raise exception 'Auth ID reused publicly';end if;
 x:=public.gf_players(a,'search','{"q":"Player"}');if jsonb_array_length(x)<>5 or x::text like '%'||c::text||'%' then raise exception 'Private search scope failed';end if;
 if jsonb_array_length(public.gf_players(a,'search','{"q":"%%"}'))<>0 then raise exception 'Wildcard lookup';end if;
 begin perform public.gf_players(a,'profile',jsonb_build_object('id',cp));raise exception 'Private stranger visible';exception when raise_exception then if sqlerrm<>'player_unavailable' then raise;end if;end;
 begin perform public.gf_players(a,'request',jsonb_build_object('id',b));raise exception 'Auth ID accepted';exception when raise_exception then if sqlerrm<>'player_unavailable' then raise;end if;end;
 x:=public.gf_players(a,'settings');if (x->>'sharing')::boolean then raise exception 'Existing badges shared by default';end if;
 x:=public.gf_players(a,'request',jsonb_build_object('id',bp));rid:=(x->>'id')::uuid;
 y:=public.gf_players(a,'request',jsonb_build_object('id',bp));if x->>'id' is null or y->>'relationship'<>'outgoing' or (select count(*) from gf_private.friend_mail)<>1 then raise exception 'Duplicate request/email';end if;
 y:=public.gf_players(b,'request',jsonb_build_object('id',(select player_id from public.gf_profiles where user_id=a)));
 if y->>'relationship'<>'incoming' or exists(select 1 from public.gf_friendships) then raise exception 'Reciprocal request auto-accepted';end if;
 x:=public.gf_players(b,'inbox');if jsonb_array_length(x->'incoming')<>1 then raise exception 'Inbox lost request';end if;
 begin perform public.gf_players(c,'accept',jsonb_build_object('id',rid));raise exception 'Third party accepted';exception when raise_exception then if sqlerrm<>'request_unavailable' then raise;end if;end;
 perform public.gf_players(b,'accept',jsonb_build_object('id',rid));perform public.gf_players(b,'accept',jsonb_build_object('id',rid));
 if (select count(*) from public.gf_friendships)<>1 or (select status from gf_private.friend_mail where request_id=rid)<>'cancelled' then raise exception 'Acceptance not idempotent or mail still queued';end if;
 x:=public.gf_players(b,'profile',jsonb_build_object('id',(select player_id from public.gf_profiles where user_id=a)));if x->>'relationship'<>'friends' or (x->>'sharing')::boolean then raise exception 'Friend privacy failed';end if;
 perform public.gf_players(a,'settings','{"sharing":true,"email":false}');
 if not (public.gf_players(a,'settings')->>'sharing')::boolean or (public.gf_players(a,'settings')->>'email')::boolean then raise exception 'Own preferences failed';end if;
 x:=public.gf_players(a,'experience',jsonb_build_object('id',(select player_id from public.gf_profiles where user_id=a),'xp',125));
 y:=public.gf_players(a,'experience',jsonb_build_object('id',(select player_id from public.gf_profiles where user_id=a),'xp',30));if (y->>'xp')::int<>125 then raise exception 'XP decreased';end if;
 x:=public.gf_players(a,'summaries',jsonb_build_object('ids',jsonb_build_array((select player_id from public.gf_profiles where user_id=a))));if (x->0->>'cachedXp')::int<>125 or x->0->>'stats' is not null then raise exception 'Fresh XP cache missed or private stats redundantly computed';end if;
 update gf_private.player_experience set updated_at=now()-interval '6 minutes' where user_id=a;
 x:=public.gf_players(a,'summaries',jsonb_build_object('ids',jsonb_build_array((select player_id from public.gf_profiles where user_id=a))));if x->0->>'cachedXp' is not null or x->0->>'stats' is null then raise exception 'Expired XP cache was not refreshed';end if;
 x:=public.gf_players(a,'request',jsonb_build_object('id',dp));rid:=(x->>'id')::uuid;perform public.gf_players(d,'decline',jsonb_build_object('id',rid));
 begin perform public.gf_players(a,'request',jsonb_build_object('id',dp));raise exception 'Decline spam allowed';exception when raise_exception then if sqlerrm<>'request_wait' then raise;end if;end;
 perform public.gf_social(a,'block',jsonb_build_object('id',e));
 begin perform public.gf_players(a,'profile',jsonb_build_object('id',ep));raise exception 'Blocked player visible';exception when raise_exception then if sqlerrm<>'player_unavailable' then raise;end if;end;
 perform public.gf_social(a,'unblock',jsonb_build_object('id',e));x:=public.gf_players(a,'request',jsonb_build_object('id',ep));rid:=(x->>'id')::uuid;
 job:=public.gf_friend_mail(a,'claim');if job is null or (job->>'id')::uuid<>rid then
  -- The earlier declined request must not be claimable; the current request is the only live job.
  raise exception 'Mail claim failed';end if;
 if public.gf_friend_mail(a,'claim') is not null then raise exception 'Concurrent duplicate claim';end if;
 payload:=public.gf_friend_mail(a,'prepare',jsonb_build_object('id',rid,'lease',job->>'lease','payload',jsonb_build_object('to','email@example.invalid','subject','original')));
 y:=public.gf_friend_mail(a,'prepare',jsonb_build_object('id',rid,'lease',job->>'lease','payload',jsonb_build_object('subject','changed')));if y<>payload then raise exception 'Retry envelope changed';end if;
 perform public.gf_friend_mail(a,'settle',jsonb_build_object('id',rid,'lease',job->>'lease','outcome','retry'));
 update gf_private.friend_mail set available_at=now() where request_id=rid;
 job:=public.gf_friend_mail(e,'claim');if job->>'payload' is null then raise exception 'Retry payload lost';end if;
 perform public.gf_friend_mail(e,'settle',jsonb_build_object('id',rid,'lease',job->>'lease','outcome','sent'));
 if (select status from gf_private.friend_mail where request_id=rid)<>'sent' or (select m.payload from gf_private.friend_mail m where request_id=rid) is not null then raise exception 'Mail not settled or personal payload retained';end if;
 x:=public.gf_players(a,'request',jsonb_build_object('id',fp));perform public.gf_players(f,'settings','{"email":false}');
 if public.gf_friend_mail(a,'claim') is not null then raise exception 'Opt-out ignored';end if;
 perform public.gf_social(f,'block',jsonb_build_object('id',a));
 if exists(select 1 from gf_private.friend_requests where sender=a and recipient=f and status='pending') then raise exception 'Blocked request remained active';end if;
 if exists(select 1 from gf_private.referrals) then raise exception 'Existing accounts got referral signup credit';end if;
end$$;
reset role;
insert into auth.users(id,email,email_confirmed_at,is_anonymous)
 select ('73000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'limit'||n||'@example.invalid',now(),false from generate_series(1000,1199)n;
insert into public.gf_profiles(user_id,display_name,name_chosen,world_visible)
 select id,'Limit fixture',true,true from auth.users where id::text like '73000000-%' and right(id::text,12)::bigint>=1000;
set local role service_role;
do $$declare a uuid:='73000000-0000-4000-8000-000000000001';c uuid:='73000000-0000-4000-8000-000000000003';g uuid:='73000000-0000-4000-8000-000000000007';gp uuid;begin
 select player_id into gp from public.gf_profiles where user_id=g;
 insert into gf_private.friend_requests(sender,recipient,status) select a,user_id,'cancelled' from public.gf_profiles where right(user_id::text,12)::bigint>=1000 limit (20-(select count(*) from gf_private.friend_requests where sender=a));
 begin perform public.gf_players(a,'request',jsonb_build_object('id',gp));raise exception 'Daily request cap ignored';exception when raise_exception then if sqlerrm<>'request_limit' then raise;end if;end;
 insert into public.gf_friendships(user_low,user_high) select least(c,user_id),greatest(c,user_id) from public.gf_profiles where right(user_id::text,12)::bigint>=1000;
 begin perform public.gf_players(c,'request',jsonb_build_object('id',gp));raise exception 'Friend cap ignored';exception when raise_exception then if sqlerrm<>'friend_limit' then raise;end if;end;
end$$;
reset role;
do $$begin
 if has_function_privilege('anon','public.gf_players(uuid,text,jsonb)','execute') or has_function_privilege('authenticated','public.gf_friend_mail(uuid,text,jsonb)','execute') or has_table_privilege('authenticated','gf_private.friend_requests','select') then raise exception 'Browser grants leaked';end if;
end$$;
delete from auth.users where id::text like '73000000-%';
do $$begin if exists(select 1 from gf_private.friend_requests) or exists(select 1 from gf_private.friend_mail) or exists(select 1 from gf_private.player_experience) then raise exception 'Network data survived account deletion';end if;end$$;
rollback;
select 'PASS: public identifiers, scoped search, sharing consent, explicit/idempotent requests, ownership, block/decline protection, monotonic XP, durable private email jobs and deletion' as result;
