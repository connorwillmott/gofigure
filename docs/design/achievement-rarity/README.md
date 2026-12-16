# Achievement rarity

Prepared on December 15, 2026 (Pacific). The user approved this combined release. Both database migrations are applied and verified; app deployment follows. No scores or privacy defaults were changed and no emails were sent.

Every known achievement level gets an ownership-based label: Common (at least 50%), Uncommon (20% to under 50%), Rare (5% to under 20%), or Legendary (under 5%). Rates use recorded, server-qualified awards among named players who share achievements and have a recorded first completion. This avoids counting unused signups or treating opt-outs as people missing every badge. It measures recorded ownership, not a hand-assigned difficulty or a rescore of all historical accounts. Labels can change as people play.

Public profile cards sort earned badges by their actual owner count, least first, including differences within a label. Stable ties retain the existing order; unknown counts come last. Each displayed highest earned tier has its own count, while all lower qualifying tiers stay in the ledger. Own-profile featured badges use the same ordering. The collection keeps its familiar groups and shows the earned requirement separately from the next-level goal. Within reach uses the next tier's rarity. Achievement celebrations also show the earned tier's label without changing unlock criteria, XP or acknowledgement.

Labels use existing blue, paper and yellow, with no new badge artwork or animations. The supplementary “Rarest first” line and About rarity disclosure were removed in the follow-up copy cleanup. Unknown/zero-population/malformed counts get no invented label. A newly earned badge absent from a stale snapshot stays neutral until counted. Hidden locked badges stay out of goals and rarity responses. Other players' earned hidden badges keep their description and italic hidden hint; their unlock method remains private. Your own earned method remains visible.

## Server and privacy

Migration: `supabase/migrations/20261216060114_achievement_rarity.sql`. Apply the preceding local `20261216060054_player_summary_and_active_streaks.sql` first, then this migration before an approved API/assets release. Both have now been applied to the hosted project, with filenames aligned to the recorded migration versions.

The new RPC and private cache are service-only, invoker-secured and have an empty search path. Existing profile visibility/block rules gate target access. Browser roles cannot seed awards or access the cache. The API derives qualifying IDs from server statistics and the saved ledger; request bodies cannot supply them. Public responses whitelist earned IDs only; own responses include visible normal goals/tiers and earned hidden badges, never locked hidden goals or raw identities.

A global snapshot refreshes at most every five minutes during ordinary reads. An advisory transaction lock prevents duplicate refreshes. Small communities can refresh after a target's newly recorded awards. Sharing/name eligibility changes and account deletion invalidate the snapshot. An invalidated snapshot is not served while another refresh owns the lock. The query reads the existing award ledger, not every player's game history. A dedicated 1.5-second fetch timeout keeps optional rarity failures bounded. Picture and rarity enrichment run concurrently; failures omit their optional data and leave the rest of the profile usable. No extra browser request or persisted client cache is introduced.

Saving a missing, trusted award leaves it unacknowledged for the owner's existing notice flow. The migration does not change scores, schedules, consent defaults, award qualification or XP. Existing profiles may only get a label after their recorded awards are synced. No claim is made that inactive accounts' unrecorded historical badges have been backfilled.

## Verification

- All 348 unit/API cases pass, including exact boundaries, malformed/empty snapshots, independent tiers, stable ordering, nonmutation, earned/next requirements, response whitelisting and optional-service failure.
- 148 distinct related browser cases pass in local Chrome. This includes profile widths 320, 390 and 1280; labels/order within a tier; own versus public hidden rules; unknown-data fallback; tiered notices; keyboard acknowledgement; reduced motion; account, avatar and leaderboard regressions. Tests use synthetic account fixtures, not hosted accounts. These are responsive Chrome checks, not a real iPhone Safari claim.
- 14 isolated PostgreSQL rarity scenarios pass from clean migrations, including cohort exclusions, deduplication/tier counting, cache reuse/expiry, small/large cohort refresh rules, opt-out/deletion, blocked targets, private owners, rejected input, service-role execution, RLS and browser privilege checks. All seven existing database replay suites also pass with the new migration present.
- History/Nature and Pop Culture publisher checks pass with matching asset references. JavaScript syntax and whitespace checks pass. No game questions or calendars changed.

Synthetic screenshots: `outputs/achievement-rarity/profile-{320,390,1280}.png`, `own-profile-390.png` and `notice-320.png`. Rarities in these images are sample rates, not live-player statistics.

## Release and rollback

Release approved: both migrations are applied in order. Ship the matching API/UI assets, then verify a populated and a fresh profile, sharing off/on, a hidden earned badge, and a tiered badge. Existing clients ignore the additive metadata. If rarity needs rolling back, remove the optional service calls and labels (or restore the previous code); leave the award ledger untouched. Remove only the new rarity function/trigger/cache if a database rollback is needed. Never delete earned-award rows or replay older creation migrations over a populated database.

Hosted checks: transactional verification passed for the new aggregate fields, category totals, best-day calculation, active streak bounds and rarity snapshot; all test writes were rolled back. Both functions use invoker rights, the cache has RLS, and browser execute/table grants are absent. Security/performance/health advisors were checked before and after. The new [RLS-without-policies notice](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy) is intentional on the private service-only cache; adding a browser policy would weaken isolation. The existing [password-protection notice](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) and unused-index notices are unchanged. Sign-in uses email codes; this release does not change authentication settings.
