-- The second row by points is the highest score other than the winner's.
-- Include ties (margin zero) and the full day (a solo winner has NULL margin).
-- Reuse the ranking window instead of rescanning the day per tied winner.
create or replace function gf_private.finalize_achievements() returns void
language plpgsql security invoker set search_path='' as $$
declare d record;
begin
 for d in select day,available from gf_private.achievement_days where not finalized and day<(now() at time zone 'America/Los_Angeles')::date order by day for update loop
  with ranked as (
   select *,rank() over standings::integer as position,
    count(*) over standings::integer as population,min(points) over standings as lowest,
    nth_value(points,2) over standings as second_score
   from gf_private.achievement_entries where day=d.day
   window standings as (order by points desc rows between unbounded preceding and unbounded following)
  )
  insert into gf_private.achievement_placements(user_id,day,rank,players,points,played,available,last_place,margin)
  select user_id,d.day,position,population,points,played,d.available,points=lowest and position>1,
   case when position=1 then points-second_score end
  from ranked on conflict do nothing;
  update gf_private.achievement_days set finalized=true where day=d.day;
 end loop;
end;$$;
