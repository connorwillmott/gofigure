-- Product preference: show all existing and new players' earned badges by default.
-- Progress/locked goals remain private; hidden earned badges reveal names only in UI.
-- Users can turn sharing off in Account at any time after this one-time update.
alter table public.gf_profiles alter column share_achievements set default true;
update public.gf_profiles set share_achievements=true where not share_achievements;
