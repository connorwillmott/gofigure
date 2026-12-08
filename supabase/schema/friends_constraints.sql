alter table public.gf_results add constraint gf_round_points_complete check(cardinality(round_points)=5 and array_position(round_points,null) is null);
-- Protect first accepted result from accidental ordinary server updates too.
create function gf_private.result_immutable() returns trigger language plpgsql security invoker set search_path='' as $$
begin raise exception 'result_immutable';end;$$;
revoke all on function gf_private.result_immutable() from public,anon,authenticated;
create trigger gf_result_immutable before update on public.gf_results for each row execute function gf_private.result_immutable();
