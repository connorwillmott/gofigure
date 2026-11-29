# Go Figure roadmap

## Shipped
- The production game is fixed to Arcade and Country games. Its five rounds are two multiple-choice questions, odd one out, country ranking, and a five-guess Top 5–7 country board. The board uses spelling-tolerant typeahead suggestions from a full country list without revealing answers; odd-one-out choices use a single aligned list on desktop and mobile.
- Arcade question banners state the action for every round; category context and supporting instructions sit directly below for odd-one-out, country-board and ranking rounds.
- Choice order and editable ranking order persist locally per edition. The mixed-format release uses a new save namespace.
- Country games scores increase with each round: 1, 2, 3, 4, and 5 points, for a daily maximum of 15. The ranking round awards one point for each country in the correct position; the country board awards one point per country found. Saved progress migrates to the new scoring rules.
- Free-form rounds can be converted to four options, with a clear three-point penalty that caps the question at two points. Daily results include a spoiler-free share link.
- Four-country ranking supports pointer-based dragging on touch screens and desktop, move buttons and one point per country in the correct position. After submission, the player's order is compared side by side with the correct order, including values and clear placement feedback.
- Answer reveals clearly label correct, incorrect, partial-credit and give-up outcomes, count earned points up, and use brief, motion-safe paper-color cues. Free-form misses show the point cost and scoring guesses remaining.
- Added Open Graph metadata and a branded preview image so shared Go Figure links render a rich card in Messages and other link previews.
- Scorecard links include `ref=scorecard`, display the Pacific date the game was served, and analytics records that referral on app opens, game starts/completions and question events.
- Public visits ignore legacy `?game=...` overrides and immediately clean query parameters from the address bar after reading referral attribution, so the homepage always serves the edition scheduled for the current Pacific date. Fixed-edition links work only on localhost for the review desk (`review=1`).
- GitHub source and Vercel deployment are connected.
- The reviewed daily release schedule is live, beginning November 29, 2026, with 14 games scheduled through December 12.
- Instrumented anonymous funnel events for app/game opens, question starts/completions, free-form result categories, choice conversion, give-up, score sharing and restart. Raw guesses, autocapture, pageviews and session recordings are disabled.
- First-time visitors land directly on the instructions page; the practice-question intro and demo flow have been removed.
- Added a custom SVG Go Figure favicon in the Arcade palette.
- Show source units for typed guesses and answer reveals. Hide units while multiple-choice options are active so they cannot rule out options by themselves; hide the fertility-rate unit during its question because it gives away the answer. Keep displayed precision consistent within each metric, including trailing `.0` where needed.
- Added country flag emojis beside country names in question lists, rankings and ranking results.
- Removed the public edition, theme, and question-style pickers so everyone gets the production Arcade + Country games experience. The local review desk retains edition navigation.
- Arcade is the default for new players, and the link preview uses the Arcade scoreboard artwork.
- Arcade hides difficulty labels and uses one size and weight for rank, country and value text in each country row.
- Arcade distinguishes correct and missed answers with a brief color flash and a persistent outcome marker. Ranking results align matching positions side by side and mark each submitted placement.
- Clarified gross school enrollment and primary completion questions that can validly exceed 100%, and show the explanation before the player answers.
- Standardized familiar country-picker names with alternate names in parentheses, including DR Congo, Turkey, Côte d’Ivoire, and Palestine. The game displays Palestine instead of West Bank and Gaza, and Vietnam instead of Viet Nam.
- Reworked country-picker matching to use ISO country codes for selected suggestions and board flags. China is shown as “China” across browsers; common name variants remain accepted, and existing saved guesses are reconciled so accepted aliases do not cost an extra guess.
- Audited repeated metrics across all 100 editions. Replaced RF-008 Q1, RF-009 Q5, and RF-012 Q2 and Q5 with different sourced categories. The existing 100-indicator pool still repeats metrics across distant editions; expanding the source pool is needed to remove those remaining repeats.
- Swapped Country games rounds 4 and 5 so ranking comes before the final country-finding board. Existing saved Country games progress migrates to the new order.
- Reviewed all daily multiple-choice sets and the choice-conversion options against their country rankings and value scales; replaced implausible options and near-sibling distractors. Reworded aquaculture as farmed fish and seafood production and clarified that its figures measure production by weight, not exports.
- Systematically reviewed all 100 daily editions for sources and dates, round order, metric wording, visible country patterns, choice similarity, scale leaks, and ranking/odd-one-out integrity. Curated recurring distractor sets in `content/distractors.tsv` and edition-specific fixes in `content/edition-choice-overrides.tsv`; the validator compares RF-008–RF-100 country ranks and values, including odd-one-out decoys, with the saved World Bank snapshots.
- Added a local play-through review desk. It records completed question styles, requires the default Country games run before approval, queues approved editions in order, and prepares dated releases. Review-mode play suppresses analytics. The first release schedule requires a 14-game runway; new approvals append after scheduled games.
- Added the Monday release-runway check and catalog CI. GitHub Actions opens a reminder issue below 14 scheduled days and closes it when the queue is replenished; Vercel still deploys only when reviewed schedule changes reach `main`.
- PostHog is active on the Vercel deployment. Verified `app_opened`, `game_started` and `game_completed` events, then saved the "Go Figure daily game completion" funnel with a 24-hour window and a filter excluding the `playtest` edition.
- Public custom domain `playgofigure.com` is connected to Vercel production. `www.playgofigure.com` serves the game over HTTPS, and the apex domain redirects to `www`.

## Next
- After launch, approve a seven-game batch each Monday to keep the schedule replenished.
- Expand and rebalance the metric pool to reduce repeated country-stat categories across editions; the current 100 indicators support 100 daily games but recur across the 500 round appearances.
- Playtest the reviewed catalog for clarity, difficulty, and variety. Automated source and structure checks do not establish question quality; keep tuning options from real wrong answers. The new editions use World Bank indicators throughout; add other trusted sources for future culture, sports, and everyday-life topics.
- Review and refresh legacy datasets that still use 2022 values when a newer complete, comparable release is available. Every country list now has at least ten entries outside the four-country ranking challenge, with the source year and citation shown in the reveal.
- Use PostHog feature flags and experiments for future A/B tests once a testable hypothesis is chosen.
- Playtest first-attempt accuracy, choice conversion use, completion time and ranking difficulty. Replace weak distractors using actual wrong answers.

## Daily catalog
- There are 100 daily editions, RF-001 through RF-100, plus the separate original playtest. Each edition retains five source rounds. Production presents two multiple-choice rounds, a unique sourced odd-one-out round, the four-country ranking, and a five-to-seven-country finder board.
- `content/catalog.sqlite` is the editorial database. It stores edition payloads, indicator metadata, and 15,000+ underlying country observations. `content/metrics.tsv` is the editable list of 100 plain-language metric definitions, units, and accepted aliases. `content/distractors.tsv` curates reusable choices for repeated sourced indicators; `content/edition-choice-overrides.tsv` handles edition-specific choices; `content/edition-metric-overrides.tsv` keeps the two saturated electricity-access rounds on distinct, more informative metrics. `content/wdi-metadata.json` keeps the official World Bank indicator names.
- Vercel serves `dist/content/manifest.json` and one small JSON file per edition. The browser picks the edition by Pacific date and fetches only that day's payload. Once `releaseSchedule` begins, only approved date assignments are released and the app never cycles back through old daily games. The full question bank is not embedded in JavaScript.
- All daily questions have citations, attribution, a reference year, and at least ten country values, except the four-country ranking challenge. Odd-one-out decoys in RF-008 through RF-100 use their actual source rank between 6 and 50. The validator checks the 100-edition sequence, five-round type order, sources, country counts, multiple-choice answers, unique categories, and decoy ranks.
- To refresh the WDI snapshot and rebuild the files: run `python3 scripts/fetch_worldbank_snapshots.py`, `python3 scripts/build_wdi_editions.py`, `python3 scripts/repair_legacy_editions.py`, `python3 scripts/catalog.py import`, `python3 scripts/catalog.py validate`, then `python3 scripts/catalog.py export`. The World Bank API is public and requires no API key.
