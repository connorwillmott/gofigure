# Daily Global leaderboard podium XP

1st earns **500 XP**, 2nd **300 XP**, and 3rd **150 XP**. Qualification is the
existing finalized **overall Global** board, not Friends, a category, or the
live Today board. Competition ranking is unchanged: tied players receive the
same points rank and prize, and a tie can skip the next rank. This does not
apply the five-player threshold used by some badge achievements.

The next complete Los Angeles calendar day after migration is the first
eligible competition. It settles after Pacific midnight when the existing
finalizer runs on the next score, profile/achievement visit, or preference
change. This means no mass historical backfill or separate cron. A player need
not be online at settlement, nor press a Claim button.

The settlement trigger runs after the day’s immutable placements are written
and the date is finalized, inside the same transaction. An account/date ledger
with a unique key ensures a reward cannot be paid twice. The fixed rank/XP
schedule lives in SQL, not in the client. Changing eligibility or scores after
finalization does not change an earned prize.

Podium XP adds to lifetime XP/level and becomes spendable once. Existing wallet,
quote and purchase calculations continue reading the same lifetime XP total;
they do not add a second bonus. Gameplay recomputation uses the tracked podium
subtotal exactly once. A private notice can be dismissed across devices, but
dismissing it has no effect on the XP. Clients never supply rank or XP.

Rollout: apply the reviewed migration before or alongside the API/client
deployment; before migration the optional notice read fails softly. Validate
rollout using non-mutating readbacks, never by crediting a real player for a
test. The configured first eligible date is recorded privately.
