# Go Figure roadmap

## Shipped
- Seven curated daily editions and the playtest use two four-option questions, two free-form metrics and one expert ordering challenge.
- Choice order and editable ranking order persist locally per edition. The mixed-format release uses a new save namespace.
- Five shared hints, optional clues on free-form questions, a hint-free star and 25-point results with a spoiler-free share link.
- Four-country ranking supports dragging, move buttons and pairwise partial credit. After submission, the player's order is compared side by side with the correct order, including values and clear placement feedback.
- GitHub source and Vercel deployment are connected.

## Next
- Playtest first-attempt accuracy, conversion use, completion time and ranking difficulty. Replace weak distractors using actual wrong answers.
- Build an editorial queue for fresh editions after the seven-day run. Broaden culture and sports coverage and verify each new dataset.
- Configure a public custom domain.
- Replace the instruction-first landing screen for first-time visitors with a short playable demo. Store a first-visit marker in browser storage so returning visitors proceed directly to the daily game.
- Benchmark a server-side model judge for unfamiliar free-form guesses. Keep common rulings local. Cache by puzzle and rubric version and preserve attempts on request failures.
