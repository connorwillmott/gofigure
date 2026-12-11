# Friends release notes

Friends is available from the Go Figure home page and at /friends/. Sign-in is optional; guests can keep playing.

## Behavior

- Email-code sign-in with editable display names.
- All games + Today by default, with individual-game and rolling seven-day filters.
- Finished scores, history and streaks sync to a signed-in account across devices.
- Only accepted friends can compare scores. Unplayed is separate from a completed zero; ties share a rank.
- Reusable invitations work for group chats. Each recipient explicitly connects to the sender, links expire after seven days, and senders can revoke them. Recipients are not automatically connected to each other. Removed or blocked friendships cannot be silently restored.
- Account closes using its top button, outside tap or Escape. Its close control remains reachable while scrolling.
- The shared game header keeps its brand on one row, including narrow screens.

## Verification

Unit and browser checks cover scoring, saved progress, account separation, filters, sign-in errors, analytics privacy, invitation acceptance and Account dismissal. Clean database replay and rollback-only hosted tests cover reusable links, expiry, revocation, limits, privacy and immutable scores. A local synthetic capacity check exercises large score history and the maximum friend set. Physical-device email AutoFill and a real two-person, cross-device acceptance journey remain manual checks; browser fixtures do not prove those client behaviors.

Email-delivery status belongs in the email provider logs. Product events distinguish a requested code, provider acceptance, a rejected code, successful authentication and account setup. Event properties exclude email addresses, display names, codes and invite tokens. Private invitation fragments are removed before analytics loads.

Keep detailed operational evidence outside the public source tree. Never include server credentials in website assets. Daily game questions and release schedules are unchanged by this feature.

## Player profiles and experience

Find players by display name or click a leaderboard name to view XP and shared earned badges. Existing badges remain private until the player chooses to share them; progress and locked goals stay private. Lifetime XP appears beneath leaderboard names and does not change daily points or rank. Fresh finished games can show a short inline XP count-up, with no extra popup and an immediate final value for Reduce Motion.

Requests have an in-app inbox, notification count, explicit Accept/Decline and sender cancellation. Blocked players cannot connect. Friend lists refresh after a request response. Transactional email uses a domain-restricted sending-only Resend key stored as a production secret. Its one-time magic link signs in and opens the exact request, with explicit acceptance on the page. Existing group-chat invitations still work.

Release checks include unit/API regression, the full browser suite, narrow-screen compact/expanded XP layouts, account isolation, clean database replay and rollback-only hosted ownership/privacy tests. Saved XP avoids recalculating every friend's history on every refresh. Email has bounded deduplicated retries on involved accounts' inbox visits; an independent scheduled retry worker remains future work.
