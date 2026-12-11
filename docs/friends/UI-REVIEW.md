# Player UI review

## Release boundary

Only the user-approved achievement visibility exception is live: all existing profiles now share earned badges, new profiles default to sharing, and Account keeps an opt-out. Hidden badges show only their icon and name publicly. Progress and locked achievements remain private. The hidden presentation was deployed before enabling visibility. Source commits: 200537ee4a3ae2089532dcbc6a71587e3d1f7df3 and fce9d57635bf73b84d28c5d4c9f920a243b375de. Hosted migration: 20261211195754_public_earned_achievements.sql.

The user has approved shipping the reviewed layout changes below. Daily data, scores, publishing schedules and XP rules are unchanged.

## Findings and local fixes

- Expanded mobile standings: Account was absolutely positioned and overlapped Requests. Place all three actions in one wrapping toolbar; remove the unused Account slot beside Friends/Global. Retain 44px toolbar targets and cap the pending-request count at 9+.
- Pending player profile: Cancel request competed with the request status. Use a quiet underlined text action with a 44px touch target. Keep the explicit cancellation action and its error/retry behavior.
- Close control: an outlined box plus a focus ring looked like two nested buttons. Remove the decorative box; keep one visible keyboard focus outline and a 44px target.
- Narrow request lists: long player names and action pairs could crowd each other. Below 360px, put actions on their own line.
- Search result statuses: disabled Friends/Request sent controls should read as status, rather than inviting another click. Remove their border while retaining disabled state.
- Account sharing help: close the small explanation on outside click, Account dismissal or Escape. Escape first closes help and returns focus to its trigger.
- Leaderboard Today label: align it with the filter and use the existing smaller supporting text style.
- XP: retain a small secondary line beneath the name. Permit the score reward text to shrink rather than overflowing at narrow widths. Keep its existing count-up and reduced-motion behavior.

## Review coverage

Reviewed the actual shared player module in the homepage's compact and expanded standings, public profiles, private achievements, settings, search, incoming/outgoing requests and XP feedback. Compared baseline and local code with identical local sample accounts. No emails were sent by these local checks.

Chrome coverage includes 320, 390, 430 and 1280px standings, Friends/Global selection, long names, large request counts, Account access, sign-in/navigation, offline inbox retry, stale responses after logout, earned-only public profiles, XP feedback and reduced motion. The full browser suite additionally exercises the four games, reveals, score sharing and completion flows.

WebKit search, request, public profile, cancellation and dismissal passed at 320x600, 390x420, 390x760 and 1280x800. A 420px-high viewport checks limited available height; this is not a physical iPhone keyboard or Liquid Glass toolbar test.

## Review artifacts

- outputs/player-network/polish-request-before.png
- outputs/player-network/polish-request-after.png
- outputs/player-network/polish-leaderboard-before.png
- outputs/player-network/polish-leaderboard-after.png
- outputs/player-network/polish-settings-after.png
- outputs/player-network/polish-final-walkthrough.mp4
- outputs/player-network/polish-long-requests-320.png

## Remaining notes

- The user approved deploying this layout polish after reviewing the changes.
- The authorized live test email was delivered. Its controlled “Go Figure test” friend request remains pending so the user can try or decline it. No real friendship or score was changed by the test.
- Friend email retries run on request/inbox activity; no independent scheduled retry worker is configured.
- Hosted database checks report no new security/performance/health issue; the existing leaked-password warning is unchanged for this passwordless app.

## Final local verification

- 193 unit/API tests passed.
- Full Chrome pass: 453 passed, 3 failed initially. Focused rerun of all three: 3 passed. The Account test now waits for the rendered board rather than targeting its temporary loading control; email-link and NFL day 26 loading tests passed unchanged on recheck.
- Four additional WebKit viewport walkthroughs passed, including the short-height case.
- Clean database migration replay passed, including existing/private profile backfill, new-profile default and a saved opt-out.
- All five deployed achievement assets matched the reviewed release hashes. Hosted aggregate verification confirmed sharing enabled for all existing profiles and default=true.
- Whitespace/diff checks passed. GitHub's release workflow was still running when these local checks completed.
