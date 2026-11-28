# Go Figure roadmap

## Shipped
- Seven curated daily editions and the playtest use two four-option questions, two free-form metrics and one expert ordering challenge.
- Choice order and editable ranking order persist locally per edition. The mixed-format release uses a new save namespace.
- Free-form rounds can be converted to four options, with a clear three-point penalty that caps the question at two points. Daily results stay out of 25, with a spoiler-free share link.
- Four-country ranking supports dragging, move buttons and pairwise partial credit. After submission, the player's order is compared side by side with the correct order, including values and clear placement feedback.
- GitHub source and Vercel deployment are connected.
- Instrumented anonymous funnel events for app/game opens, question starts/completions, free-form result categories, choice conversion, give-up, score sharing and restart. Raw guesses, autocapture, pageviews and session recordings are disabled.
- First-time visitors can play a sourced, unscored sample question. A browser-stored marker skips the demo on later visits.
- PostHog is active on the Vercel deployment using the project token. Event delivery is awaiting a visit from the live game.

## Next
- Confirm live game events arrive in PostHog, create the first completion funnel, and prepare the first A/B experiment.
- Playtest first-attempt accuracy, choice conversion use, completion time and ranking difficulty. Replace weak distractors using actual wrong answers.
- Add calibrated warm/cold/hot feedback for free-form guesses, then award bounded partial credit based on how closely a guess matches the target. Validate the percentage-to-points mapping against curated near misses before launch.
- Build an editorial queue for fresh editions after the seven-day run. Broaden culture and sports coverage and verify each new dataset.
- Configure a public custom domain.
- Replace the instruction-first landing screen for first-time visitors with a short playable demo. Store a first-visit marker in browser storage so returning visitors proceed directly to the daily game.
- Benchmark a server-side model judge for unfamiliar free-form guesses. Keep common rulings local. Cache by puzzle and rubric version and preserve attempts on request failures.
