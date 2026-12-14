# Five-day launch review — December 13, 2026

This release publishes five reviewed History days and five reviewed Nature & Science days for December 14–18, Pacific time. Six previously reviewed World/Pop payloads fill the existing calendars through December 18. No unpublished bulk batches are included.

## What was checked

All 50 History/Nature questions were read against their saved source scopes and review fingerprints. Answer choices, complete boards, candidate lists, aliases, period labels, ranking direction and round-three comparisons were checked. The publishing check compares every payload to the recorded original review hash. Three numeric round-three questions were using categorical exception marks; presentation metadata now orders and labels those answers numerically. All figures, answers, scoring inputs and source references remain unchanged.

Source dates are explicit where relevant: the lake comparison uses the GLWD 2004 dataset and identifies its Huron/Michigan convention; dog registrations use the stated registry year; food comparisons identify prepared portions and a finite 20-food candidate cohort. A top-ten food board describes that cohort, rather than claiming the ten foods with the most nutrients worldwide.

History themes are Cities in Motion, Olympic Games, American Presidents, Big Builds and Japan Then and Now. Nature & Science themes are Everyday Biology, Fruit Bowl, Dog People, Water Wonders and Everyday Chemistry. The first new games deliberately use familiar places, foods, pets and everyday objects instead of obscure terminology. Some early Olympic/President answers are helpful footholds for the final board. These are editorial judgments, not evidence from independent player testing.

The three promoted Pop games are Grammy Night, The Lord of the Rings and Minecraft. They reuse the December 6 source/editorial review and runtime checks. A current review checked the full answer lists and scopes. Minecraft now says block hardness, fixes the Java version before the ranking, and clarifies that tools are ignored. It no longer implies that the numbers directly describe mining time.

## Reuse qualification

The new World days have no exact active country/figure rowset and source-period replay against the dated November 29–December 15 calendar. Related measures and some observations recur: the Europe population board shares eight of ten observations with December 10's multiple-choice question; egg and milk production appeared December 4; grapes and bananas appeared December 8; rainfall normals appeared December 15 with different countries. The approved five-day trial uses those alternative samples and tasks. A broader World library remains worthwhile; these days are not wholly fresh metrics.

## Automated evidence

- `scripts/publish_new_games.py --check`: deterministic assets, original hashes and allowed presentation changes.
- `tests/new-games-launch.test.js`: new routes, complete boards, valid aliases, Pacific boundaries, payload proofs, metadata and within-launch exact repeats.
- `tests/existing-launch-runway.test.js`: unchanged prior schedules/payloads, inverse proof of promotion changes, five days for all six games, active World exact-rowset comparison.
- `scripts/publish_daily_lineups.py --check`, `scripts/catalog.py validate` and `scripts/release_schedule.py check --warning-days 0`: World publication/queue consistency.

The independent actual-browser check played all 16 newly published or promoted editions: 80 rounds through the real combined UI, with the actual choose-four screen and isolated guest fixtures. It checked correct submissions, ranking controls, invalid board input, five board hits, complete board rows, review/back navigation, correct share routes, source links, mobile overflow and JavaScript/HTTP errors. A separate normal-motion run completed both opening games and waited for all board placeholders to disappear and score counters to settle. Evidence is in `outputs/launch-content/results.json` and `motion-results.json`. The final signed-in API/database integration check remains a separate release check. This review does not claim refreshed primary-source research or measured enjoyment for these previously reviewed payloads.
