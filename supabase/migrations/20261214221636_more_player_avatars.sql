-- Extend the preset catalog without changing any existing profile.
alter table public.gf_profiles drop constraint gf_avatar_choice,
 add constraint gf_avatar_choice check (
 (avatar_preset is null or avatar_preset in ('cool-globe','lucky-duck','space-cadet','good-egg','big-brain','night-owl','ghost-mode','cat-person','hot-dog','double-six','couch-potato','bookworm','big-cheese','slow-starter','top-banana','small-fry','busy-bee','wild-card','early-bird','coffee-break'))
 and not(avatar_preset is not null and avatar_path is not null)
 and (avatar_path is null or avatar_path ~ ('^'||player_id::text||'/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.]jpg$'))
 and avatar_version>=0);
