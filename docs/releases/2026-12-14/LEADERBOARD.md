# Inline game totals and two hidden badges

Additions requested December 14, 2026. The user authorized bringing the release forward after confirming today’s puzzles and scores remain unchanged.

Tap the total/caret in a leaderboard row to show that player's completed scored games and per-game totals directly below it. Tap again to collapse. Several players can stay open for comparison. The compact home preview and full in-page/standalone leaderboards use one shared renderer. Open rows survive refresh and compact/full transitions, with separate state for each scope, filter and date range. Nothing opens a profile or changes the URL. Names still open the existing player profile.

Only competitive completed results are included, so the breakdown sums exactly to the displayed total and retains real zeroes. For-fun results, unfinished private choices, transcripts and round answers are never sent in this disclosure. Last-seven-days Friends views aggregate each game's completed scores and possible points across that period. Per-game filters already show that game's total, so they don't add a redundant caret. Incomplete/old-server detail data falls back to the normal total without inventing a breakdown.

The tap target includes the score and the small caret. Enter/Space work, aria-expanded/controls label each disclosure, multiple rows remain independent, and reduced motion disables the brief content arrival. Achievement popups wait while inline comparisons are open.

## Hidden achievements

- Top Billing — “Not a supporting character in sight.” Find the board's entries1–5, in any order, with five correct guesses. A natural unranked answer set does not have a top five and cannot qualify.
- Other Way Round — “You had a system.” Submit the exact reverse of the correct ranking. Giving up, an almost reversed ranking or a score of zero alone does not qualify.

Both have their own centered SVG artwork and the existing private celebration. Locked goals don't list them. Once earned, owners can read the requirement; other players see the title, subtitle and generic hidden-achievement hint according to the existing sharing preference. Saved earlier games can qualify when their accepted transcript and immutable source snapshot exist. Missing evidence does not earn an award. Existing Board Certified and all prior achievements remain unchanged. For-fun play can earn the badges but cannot enter leaderboard totals.

## Database and release

One additive migration changes only service-role read functions: grouped Global game totals and transcript/snapshot-derived achievement counters. Friends uses the same accepted results it already reads and groups them in the existing server builder. No result, selection, schema table, privacy default, Auth setting or RLS policy is rewritten. Functions remain security invoker; anon/authenticated cannot invoke the privileged RPCs or read raw transcripts.

Hosted read-only inspection confirmed that current function bodies/table shapes match the local baseline. The reviewed migration was subsequently applied under hosted version 20261214202425, with unchanged SQL bytes, matching function hashes and service-only grants. All 246 existing results and 12 selections were preserved; the new counters evaluated successfully for 18 profiles. The migration filename, checksum and expected before/after function-body checksums are recorded in leaderboard-migration.json. At the authorized evening release, verify baseline again, apply the exact additive migration once, then publish clients. Existing clients ignore additional fields; newer clients gracefully show plain totals if details aren't available. A UI rollback can retain the additive database functions.

## Verification

298 unit/API tests pass. New database scenarios13/13 cover unordered top-five guesses, different winning fives, unranked boards, exact/almost/give-up ranking cases, World inferred indices, retry idempotence, legacy/missing evidence, future/unpublished results, imports, other accounts, for-fun privacy, zeroes, opt-out/blocks and browser-role permissions. Existing clean migration replay, thirteen extra-game cases and chosen-four database rules also pass.

Six focused inline browser cases pass at320/390/1280px, including maximum420/420 weekly totals, keyboard, refresh/filter state and compact/full transitions. Existing account/home/leaderboard/guest-save cases87/87 pass. The badge/profile/notice group had43 initial passes; two new hidden-notice assertions were corrected to match existing hidden policy and the new icon centers were measured/refined, then all three affected cases passed. A further test verifies notices wait during inline score comparison. Source publishers and immutable-content audit pass. These are local Chrome tests, not physical iOS Safari tests. No real email, account score or hosted database row was changed.

Screenshots: outputs/leaderboard-score-details/home-390.png, expanded-390.png, top-billing.png and other-way-round.png. Names and scores in the new screenshots are local review fixtures.

## Approved naming/icon follow-up

Game-score rows now include the same six emojis used in score sharing: World🌍, Pop Culture🎬, History🏛️, Nature & Science🌿, NFL🏈 and MLB⚾. Icons are decorative for screen readers, and the text labels remain present. Player-facing World History is now History throughout the UI and share metadata/artwork. Internal route, identity, storage and frozen content remain unchanged. The existing History share image was regenerated from its HTML source and its metadata image URL versioned for preview caches. This does not change the database migration. Latest checks:298 unit tests,7 focused browser scenarios and deterministic publisher/protected-payload checks pass.
