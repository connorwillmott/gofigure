begin;
insert into auth.users(id,email,email_confirmed_at,is_anonymous)
 select md5('world-fixture-'||i)::uuid,'world-'||i||'@example.invalid',now(),false from generate_series(1,26) i;
insert into public.gf_profiles(user_id,display_name,name_chosen,world_visible)
 select md5('world-fixture-'||i)::uuid,'Player '||i,true,i<=25 from generate_series(1,26) i;
insert into public.gf_daily_releases(id,game_id,release_date,edition,content_hash,scoring_version,maximum,published)
 values('world-fixture:country','country',(now() at time zone 'America/Los_Angeles')::date,'fixture',repeat('a',64),2,15,true),
 ('world-fixture:pop','pop',(now() at time zone 'America/Los_Angeles')::date,'fixture',repeat('a',64),2,15,true);
insert into public.gf_results(user_id,release_id,points,round_points,transcript_hash)
 select md5('world-fixture-'||i)::uuid,'world-fixture:country',case when i=25 then 0 else 14 end,
 case when i=25 then array[0,0,0,0,0] else array[2,2,2,3,5] end,repeat('b',64) from generate_series(1,26) i;
set local role service_role;
do $$declare data jsonb;actor uuid:=md5('world-fixture-25')::uuid;d date:=(now() at time zone 'America/Los_Angeles')::date;begin
 data:=public.gf_world_leaderboard(null,d,'all');
 if (data->>'totalPlayers')::integer<>25 or (data->>'possible')::integer<>30 or jsonb_array_length(data->'rows')<>20 then raise exception 'wrong public limits/denominator';end if;
 if data::text like '%example.invalid%' or data::text like '%user_id%' or data::text like '%'||actor::text||'%' or data::text like '%Player 26%' then raise exception 'private information leaked';end if;
 if exists(select 1 from jsonb_array_elements(data->'rows') r where r->>'rank'<>'1') then raise exception 'ties must share rank';end if;
 data:=public.gf_world_leaderboard(actor,d,'country');
 if jsonb_array_length(data->'rows')<>21 or (data->>'possible')::integer<>15 or not exists(select 1 from jsonb_array_elements(data->'rows') r where (r->>'isYou')::boolean and r->>'points'='0' and r->>'rank'='25') then raise exception 'outside-top20 zero score missing';end if;
 insert into public.gf_blocks(blocker,blocked) values(actor,md5('world-fixture-1')::uuid);
 data:=public.gf_world_leaderboard(actor,d,'all');if (data->>'totalPlayers')::integer<>24 then raise exception 'blocked player visible';end if;
 perform public.gf_world_preference(actor,false);
 data:=public.gf_world_leaderboard(null,d,'all');if (data->>'totalPlayers')::integer<>24 then raise exception 'opt-out retained';end if;
 data:=public.gf_world_leaderboard(null,d,'pop');if jsonb_array_length(data->'rows')<>0 then raise exception 'game filter ignored';end if;
 begin perform public.gf_world_leaderboard(null,d+1,'all');raise exception 'future accepted';exception when raise_exception then if sqlerrm<>'invalid_filter' then raise;end if;end;
 begin perform public.gf_world_leaderboard(null,d,'invalid');raise exception 'invalid game accepted';exception when raise_exception then if sqlerrm<>'invalid_filter' then raise;end if;end;
end$$;
reset role;
do $$begin
 if has_function_privilege('anon','public.gf_world_leaderboard(uuid,date,text)','EXECUTE') or has_function_privilege('authenticated','public.gf_world_preference(uuid,boolean)','EXECUTE') then raise exception 'browser RPC bypass';end if;
end$$;
rollback;
select 'PASS: World explicit opt-in, private-by-default, ties, bounded rows, viewer, blocks, game/date filters and service-only access' as result;
