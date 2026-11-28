# Go Figure roadmap

## Shipped
- Seven curated daily editions and the playtest use two four-option questions, two free-form metrics and one expert ordering challenge.
- Choice order and editable ranking order persist locally per edition. The mixed-format release uses a new save namespace.
- Free-form rounds can be converted to four options, with a clear three-point penalty that caps the question at two points. Daily results stay out of 25, with a spoiler-free share link.
- Four-country ranking supports dragging, move buttons and pairwise partial credit. After submission, the player's order is compared side by side with the correct order, including values and clear placement feedback.
- Answer reveals clearly label correct, incorrect, partial-credit and give-up outcomes, count earned points up, and use brief motion-safe paper-color cues. Free-form misses show the point cost and scoring guesses remaining.
- Added Open Graph metadata and a branded preview image so shared Go Figure links render a rich card in Messages and other link previews.
- Scorecard links include `ref=scorecard`; analytics records that referral on app opens, game starts/completions and question events.
- GitHub source and Vercel deployment are connected.
- Instrumented anonymous funnel events for app/game opens, question starts/completions, free-form result categories, choice conversion, give-up, score sharing and restart. Raw guesses, autocapture, pageviews and session recordings are disabled.
- First-time visitors see a brief modal explaining the hidden-statistic question and five-round format, then can try a sourced, unscored sample or skip to the game instructions. A browser-stored marker skips onboarding on later visits.
- Added a custom SVG Go Figure favicon using the game's newspaper palette.
- PostHog is active on the Vercel deployment. Verified `app_opened`, `game_started` and `game_completed` events, then saved the "Go Figure daily game completion" funnel with a 24-hour window and a filter excluding the `playtest` edition.
- Public custom domain `playgofigure.com` is connected to Vercel production. `www.playgofigure.com` serves the game over HTTPS, and the apex domain redirects to `www`.

## Next
- Use PostHog feature flags and experiments for future A/B tests once a testable hypothesis is chosen.
- Playtest first-attempt accuracy, choice conversion use, completion time and ranking difficulty. Replace weak distractors using actual wrong answers.
- Add calibrated warm/cold/hot feedback for free-form guesses, then award bounded partial credit based on how closely a guess matches the target. Validate the percentage-to-points mapping against curated near misses before launch.
- Build an editorial queue for fresh editions after the seven-day run. Broaden culture and sports coverage and verify each new dataset.
- Benchmark a server-side model judge for unfamiliar free-form guesses. Keep common rulings local. Cache by puzzle and rubric version and preserve attempts on request failures.
