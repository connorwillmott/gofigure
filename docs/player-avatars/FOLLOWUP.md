# Avatar additions and alignment

The user approved ten new illustrations and production release after reviewing the refined artwork and simplified banana. The original ten remain unchanged. The additions are Couch potato, Bookworm, Big cheese, Slow starter, Top banana, Small fry, Busy bee, Wild card, Early bird and Coffee break.

The shared catalog serves the editor, profiles and all leaderboard views. Its database constraint now accepts all twenty IDs, preserving the existing mutually exclusive photo/preset, owner-folder, UUID, literal JPEG-extension and version conditions. No roles, grants, functions, upload settings or profile values are changed. Production migration `20261214221636_more_player_avatars` is applied and validated; all 18 profile, 248 result and 12 daily-selection hashes are preserved. The receipt records the exact SQL hash. No real account was changed for testing.

Initials use an SVG text anchor and capital-height baseline instead of a centered HTML line box; tracking is removed. This fixes the visible letter offset across profile, account, picker and leaderboard sizes. The sharing-information icon is a single 18px SVG, so its dot, stem and circle cannot separate through Safari font layout. Its existing accessible label, disclosure, keyboard behavior and privacy copy are retained. Updated asset versions reach every public page, source template and inline leaderboard.

314 unit/API tests and 51 focused browser checks pass. The six visual-alignment cases cover 320/390/1280px with Avenir Next and Arial; info-icon tests check circle alignment, disclosure and keyboard dismissal. Clean database replay verifies all twenty choices, previous presets/photos, ownership, invalid IDs/extensions, version conflicts, quotas, Storage restrictions and private visibility. The isolated SDK/API/database session saves a new avatar, reloads it, checks cancellation, crops/uploads a photo, returns to an existing illustration and verifies photo cleanup on account deletion. No hosted Auth, Storage or email test writes.

Chrome phone/desktop viewports were verified. The pinned WebKit remains unsupported on this host; this is not a claim of a physical iPhone test. Source and schedule data are unchanged.

The security advisor reports no new findings. Its existing private-table default-deny informational notices and password-check warning are unchanged; sign-in uses email codes. References: [RLS notice](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy), [password check](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

`node tools/avatar-review/render.cjs` renders the additions from the single shared catalog for future visual review. Screenshots are local under `output/player-avatars/`; generated images are excluded from deployment.
