# Referral and activity badges

Added December 10, 2026.

Visible in the existing achievement collection:

| Badge | Requirement |
| --- | --- |
| Plus One | 1 referred signup |
| Group Chat | 3 referred signups |
| Recruiting Department | 10 referred signups |

An account qualifies after accepting a valid friend invite, if it was created after that invite link was created. The account must have a verified email and cannot be anonymous. A link preview does not count. Each distinct new account credits only its first qualifying inviter, across every reusable link. Friend removal or link expiry does not remove earned referral credit. Account deletion removes its personal records.

Existing redemption history is backfilled only when Auth creation timestamps prove the same conditions. It is not a count of current friends. No email or invite is sent by the migration.

Surprises have no locked tiles, progress goals or hints in the collection:

| Badge | Requirement | Duplicate protection |
| --- | --- | --- |
| Still Looks Good | Reopen the same finished score twice in a Pacific day | Only restored accepted results; first 30 seconds after completion excluded; 5 minutes between counts |
| Any Movement? | Check the full leaderboard 5 times in a Pacific day | Successful explicit openings or Refresh; 30 seconds between counts; previews, filters and account refreshes excluded |
| Just Being Thorough | Review all 5 rounds of one finished game | Distinct round bitmask; repeating a round adds nothing |

All six badges use the shared private collection and unlock celebration. New activity notifications wait through active gameplay, typing or an expanded leaderboard. Counters work across signed-in devices. Guests and local content-review mode do not report activity.

## Storage and access

`gf_private.referrals` stores one qualifying inviter per referred account. `gf_private.achievement_activity` stores bounded daily counters/round masks, not page-by-page event logs, guesses or share contents. Neither changes competitive points or standings.

Both tables have RLS and no browser-role grants. The existing authenticated server API derives the actor from the verified session; submitted actor IDs are ignored. `gf_achievement_activity` is service-only and checks score ownership, published release, dates and round range. `gf_private.new_referral` is a narrowly scoped, service-only SECURITY DEFINER predicate for Auth timestamps, with an empty search path. It does not grant the application role general Auth-table access.

Activity badges reflect a user's own interactions, rather than anti-cheat evidence. They have no effect on leaderboards. Counts stop at their threshold; account deletion cascades through both tables.

## Checks and release

The repository’s checks are:

```sh
npm run test:unit
npm run test:social-db
```

The database suite replays all migrations into disposable PGlite, tests actual historical referral backfill, duplicate/group-link acceptance, ownership, cooldowns, distinct rounds, account isolation, grants/RLS, deletion and unchanged points. Browser cases cover private goals, hidden-before-earned behavior, 320/390/1280px, celebrations, centering, deliberate board visits, first completion versus revisits, and round reviews.

For a fresh deployment, apply `20261210183423_referral_and_activity_achievements.sql` before deploying the new API/client, then verify hosted grants/advisors and the usual release checks. The migration precedes the matching client/API release.

Review images: `outputs/achievement-mockups/new-achievements.png`, `still-looks-good-320.png`, and `referrals-profile-390.png`.
