-- One read-only snapshot for today's Global board. Only the server can
-- supply the viewer and release hashes or see the unsigned avatar paths.
create function public.gf_global_board_snapshot(
 p_actor uuid,p_date date,p_game text,p_expected jsonb
) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare
 actual jsonb;
 board jsonb;
 pictures jsonb;
 ids uuid[];
begin
 select jsonb_object_agg(d.id,d.content_hash) into actual
 from public.gf_daily_releases d
 join gf_private.release_snapshots s on s.release_id=d.id
 where d.published and d.release_date=p_date and (p_game='all' or d.game_id=p_game);
 -- Missing or changed games must go through ordered publication first.
 if actual is null or actual is distinct from p_expected then return null;end if;

 board:=public.gf_world_leaderboard(p_actor,p_date,p_game);
 select array_agg((r->>'playerId')::uuid) into ids from jsonb_array_elements(board->'rows') r;
 if ids is not null then
  begin
   pictures:=public.gf_player_avatars(p_actor,ids);
  exception when others then
   -- Profiles without a chosen name can still read the scores.
   pictures:=null;
  end;
 end if;
 return jsonb_build_object('board',board,'pictures',pictures);
end;
$$;
revoke all on function public.gf_global_board_snapshot(uuid,date,text,jsonb) from public,anon,authenticated;
grant execute on function public.gf_global_board_snapshot(uuid,date,text,jsonb) to service_role;
