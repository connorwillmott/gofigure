# Completed day and future ordering — December15, 2026

Release approved for production on December15, 2026. No database migration or email send is part of this release. Development checks used isolated account fixtures.

## Player-facing changes

- Completed scored games retain their daily theme, with the same spacing/type treatment as Play for fun. Completed optional games also keep their theme and Review action; an unfinished extra keeps Continue and its partial score. Extras never enter the daily60-point total.
- The shared signed-in finish flow shows the accepted total, exact Global position and a prominent View leaderboard action. The home has the same rank and a quiet shortcut; its Share all scores remains primary. Individual-game sharing stays secondary. Tomorrow’s themes are collapsed on the final scorecard, and its redundant secondary Leaderboard link is hidden when the new action is present.
- The named action deliberately selects Global / All games / Today, opens the existing board inline and highlights/focuses the viewer. It retains the header in view when the viewer already fits; it scrolls to a viewer outside the visible top20 when necessary. Merely displaying a rank does not change saved filter preferences. Closing the board restores the invoking location and refreshes the placement, including a Global opt-out.
- The saved placement is shown only for the current Pacific day, public membership and an exact matching accepted points/played/denominator response. Zero is valid. Ties retain the server competition rank. Pending uploads, unavailable/stale/partial data or private membership show a neutral comparison action without an invented number. Account changes/midnight discard the old rank. Guests keep their existing optional score-saving flow.
- Home rank and compact Global board share a short-lived, account/date/game-keyed read to avoid duplicate lookups. Initial completed-home placeholders reserve the rank/control space; no fake score is inserted. Public action assets and original HTML publisher templates have matching cache versions.

## Schedule

Approved five promotions: Human BodyDec17; Run the Ball and MLB2024 Hit ParadeDec18; America’s FoundingDec20; DreamWorksDec21. Displaced editions swap back; Nature uses a three-day rotation. Today/past and every question payload remain unchanged. No edition is lost, duplicated or added. World stays as scheduled: its later1960 population candidate has a year-visibility concern, and the review explicitly flags existing repeated breakfast/population cohorts.

content/schedule-review-2026-12-15/revision.json archives the original calendars, payload hashes and exact authorized future permutation. Python and Node admission adapters replay older source/approval receipts against the original assignment; the new mandatory CI release gate separately requires the exact new assignment and pins moved payloads. Mutation tests reject old-date/content-path/metadata edits, arbitrary reorders, missing slots and reverting the approved order, while permitting separately validated consecutive appends. The content authoring/admission criteria are unchanged.

## Verification basis

-334 unit/API cases pass.
-38 Python publication/calendar cases pass, including seven new permutation guard cases.
-All relevant publishers, source/catalog checks, protected handoff publication audit and release-schedule check pass. Moved payloads byte-identical; today/past dates preserved.
-Ten full phone/desktop playthroughs through the new dates pass, including server regrading, board completion, persistence, review, expansions and game-specific share links. Existing source evidence is reused unchanged, not relabelled a new factual review.
-The broad browser run exercised654 cases:649 passed initially. Five geometry tests failed because they sampled across asynchronous card replacement/modal repositioning. Card measurements now wait for the attached settled card; the icon and its parent are measured atomically. The same layout/centering assertions remain, and the corrected cases pass focused reruns. Two additional flow cases cover incomplete fourth games and outside-top20/Global-opt-out behavior. Focused combined flow/account/loading/sharing reruns are recorded in the local logs.
-Viewports320/390/1280 checked with Chrome, including touch-sized contexts and reduced motion. No local WebKit executable is installed; this is not a claim of a new physical iPhone Safari session.

Actual shared-UI screenshots with synthetic account data: outputs/daily-standing/. Reproducible isolated capture: tools/mock-completed-leaderboard.cjs. The user approved this implementation and future calendar order for production.

The publication playthrough harness now resolves each admitted edition by its current scheduled identity/date instead of the frozen original admission date. Six correct-path and six mixed-score phone/desktop sessions pass for the three handoff editions whose dates moved. Original source receipts remain unchanged.

Production assets and all six calendars were verified against9ce0e909; phone/desktop rendering passed with synthetic accounts and no account writes. The first GitHub run exposed a direct Nature archival-check caller that did not yet replay the authorized permutation. The Nature adapter now performs that same guarded normalization internally; all eight correction/mutation checks pass without changing their assertions or source data.
