# Go Figure roadmap

## Shipped
- Seven curated daily editions and the playtest use two four-option questions, two free-form metrics and one expert ordering challenge.
- Choice order and editable ranking order persist locally per edition. The mixed-format release uses a new save namespace.
- Free-form rounds can be converted to four options, with a clear three-point penalty that caps the question at two points. Daily results stay out of 25, with a spoiler-free share link.
- Four-country ranking supports dragging, move buttons and pairwise partial credit. After submission, the player's order is compared side by side with the correct order, including values and clear placement feedback.
- Answer reveals clearly label correct, incorrect, partial-credit and give-up outcomes, count earned points up, and use brief, motion-safe paper-color cues. Free-form misses show the point cost and scoring guesses remaining.
- Added Open Graph metadata and a branded preview image so shared Go Figure links render a rich card in Messages and other link previews.
- Scorecard links include `ref=scorecard`; analytics records that referral on app opens, game starts/completions and question events.
- GitHub source and Vercel deployment are connected.
- Instrumented anonymous funnel events for app/game opens, question starts/completions, free-form result categories, choice conversion, give-up, score sharing and restart. Raw guesses, autocapture, pageviews and session recordings are disabled.
- First-time visitors see a brief modal explaining the hidden-statistic question and five-round format, then can try a sourced, unscored sample or skip to the game instructions. A browser-stored marker skips onboarding on later visits.
- Added a custom SVG Go Figure favicon in the Arcade palette.
- Show source units for typed guesses and answer reveals. Hide units while multiple-choice options are active so they cannot rule out options by themselves; hide the fertility-rate unit during its question because it gives away the answer. Keep displayed precision consistent within each metric, including trailing `.0` where needed.
- Added country flag emojis beside country names in question lists, rankings and ranking results.
- Added a Game look picker with an editorial Classic and an Arcade scoreboard in cobalt, cream and yellow. The browser remembers the look independently of game progress.
- Arcade is the default for new players, and the link preview uses the Arcade scoreboard artwork.
- Arcade hides difficulty labels and uses one size and weight for rank, country and value text in each country row.
- Arcade distinguishes correct and missed answers with a brief color flash and a persistent outcome marker. Ranking results align matching positions side by side and mark each submitted placement.
- Expanded the accepted answers for all 14 playable typed-answer metrics with plain-language descriptions and full-sentence guesses; hot/warm/cold feedback now briefly explains how a miss relates to the target.
- The local guess judge normalizes percent wording and typed age cutoffs, recognizes descriptions of the 65+ population share, and prioritizes exact rubric matches over typo matches.
- Reviewed all daily multiple-choice sets and the choice-conversion options against their country rankings and value scales; replaced implausible options and near-sibling distractors. Reworded aquaculture as farmed fish and seafood production and clarified that its figures measure production by weight, not exports.
- PostHog is active on the Vercel deployment. Verified `app_opened`, `game_started` and `game_completed` events, then saved the "Go Figure daily game completion" funnel with a 24-hour window and a filter excluding the `playtest` edition.
- Public custom domain `playgofigure.com` is connected to Vercel production. `www.playgofigure.com` serves the game over HTTPS, and the apex domain redirects to `www`.

## Next
- Extend every non-ranking country list to at least ten verified entries; keep the ranking round's existing four-country challenge unchanged. Keep each list on one cited reference year.
- Review and refresh the current 2022 edition data against the World Bank's newer indicator releases where complete, comparable country coverage is available.
- Use PostHog feature flags and experiments for future A/B tests once a testable hypothesis is chosen.
- Playtest first-attempt accuracy, choice conversion use, completion time and ranking difficulty. Replace weak distractors using actual wrong answers.
- Add calibrated warm/cold/hot feedback for free-form guesses, then award bounded partial credit based on how closely a guess matches the target. Validate the percentage-to-points mapping against curated near misses before launch.
- Build an editorial queue for fresh editions after the seven-day run. Broaden culture and sports coverage and verify each new dataset.
- Benchmark a server-side model judge for unfamiliar free-form guesses. Keep common rulings local. Cache by puzzle and rubric version and preserve attempts on request failures.
