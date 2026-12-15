# Picture introduction

Starts December15,2026 Pacific after a player finishes their four scored games. Only signed-in accounts that have never chosen a photo or avatar qualify. It appears on the final scorecard or completed home and waits behind achievements, other dialogs and focused inputs.

The approved New! / Add your picture modal opens the existing picker directly. Dismissing via Not now, X, Escape or outside tap consumes the offer. A service-only atomic database claim prevents repeat offers across devices; the browser also remembers the account locally. Network failures do not block the game. Players can always open the picker from Achievements.

Hosted migration:20261215002913_avatar_announcement. Before/after hashes confirm all18 profiles,248 results and12 selections unchanged. No live notice claims, profile edits or email sends in testing. RLS and service-only function/table permissions verified; security advisors show no new findings.

Verification:14 isolated phone/desktop browser scenarios (320,390,1280), including direct picker saving, existing pictures and intentional resets, account changes, before-launch and incomplete-day exclusions, once across devices, achievement/dialog priority, offline retry and final-scorecard delivery. Clean PostgreSQL replay covers atomic claims, role denial, exclusions, cascade cleanup and existing-data preservation. Complete combined suite:328 unit/API cases,616 browser cases plus the additional scorecard case.

The account-wide claim precedes display. If a tab is closed during that response, the one-time offer may be consumed; the permanent picture entry remains available.
