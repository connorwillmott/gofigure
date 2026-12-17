# Perfect daily scores

Approved release, December 17, 2026. Hosted migration is applied; website rollout is in progress.

Clean Sweep already exists; clarify its requirement as **Score 60/60 in your four games in one day**. Retain the existing badge ID, artwork, award history and cumulative tiers. The verified count now requires four competitive completions totaling 60. Extra games cannot contribute or spoil the score, and fewer-game legacy days cannot count as 60/60.

**First to Sixty** — *There. Now we know it’s possible.*

One lifetime winner, not the first winner each day. Its Ultra Legendary label is a fixed exclusive distinction, separate from the existing ownership-based Common/Uncommon/Rare/Legendary bands. It does not invent an ownership percentage. The trophy follows the current blue/cream/yellow SVG system, with tested alignment. The first badge leads public earned-badge sorting and its own celebration; simultaneous ordinary badges are summarized beneath it. Normal account privacy settings apply.

It never appears as a locked achievement or Within reach goal for other players. Only the verified winner sees it in their earned collection; their shared earned badges can still show it on their public profile when sharing is enabled. Clean Sweep remains a visible goal for everyone.

## Award rules

- Only accepted published results count. Four distinct competitive games for one Pacific release date must total 60/60. Browser scores, imports, profile reads, extras and future releases cannot claim it.
- The trigger runs on accepted-result insertion. A private primary key and transaction-scoped lock allow one claim. Repeated saves do not award another badge. Rollback rolls back the claim; deleting the winner clears the private user reference but reserves the claim forever.
- The migration checks existing complete days once. Historical ordering uses the recorded fourth-completion timestamp, then release date and user UUID for an exact tie. During normal play the first successful server claim wins. Unsaved guest play cannot be verified until account saving, consistent with other account achievements.
- The API exposes only the owner's verified counter or their earned badge through existing profile rules. No public endpoint enumerates claims, user IDs, dates or competing players' progress. Browser roles cannot read/write the table or execute the trigger function. Service access uses invoker rights; only SELECT/INSERT are granted on the claim table.
- The existing notice ledger handles cross-device acknowledgment; normal XP calculations award the same badge credit as other achievements. Gameplay points and the XP formula are unchanged.

## Release and rollback

Apply `20261217152710_first_perfect_daily_score.sql` before releasing the shared achievement definitions/notice UI. At deployment, inspect current eligible totals and verify claim count is at most one, invoker rights, RLS, grants and unchanged accepted scores. Hosted migration 20261217152710 is applied. All 433 existing result rows match the pre-migration checksum exactly. No fixture scores were written; the exclusive claim is still unclaimed. RLS is enabled, browser grants are absent and both functions retain invoker rights.

If the frontend is rolled back, preserve the private claim and all earned records. Do not clear/reissue the lifetime claim or modify accepted results. Older clients can ignore the new ID while existing Clean Sweep continues to work.

## Checks

`node tools/test-first-perfect-day-db.cjs` replays migrations in a disposable PostgreSQL runtime, covering eligibility, chosen fours, extras, first/second owners, retry, rollback, deletion, future dates, shorter legacy days, historical backfill and role permissions. CI runs it with the existing database checks. Other achievement, streak and rarity replay suites remain required.

Unit tests cover explicit 60/60 wording and preserved tiers, verified-counter-only qualification, one-person rarity, public privacy and the unchanged experience path. Browser tests cover single/batched celebrations, collection rendering at 320/390/1280px, acknowledgment and precise badge alignment. Screenshots are in `outputs/perfect-day/`.
