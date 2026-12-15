# Completed-day leaderboard preview — December 15, 2026

Approved design, implemented in the shared runtime and approved for production. Screenshots use sample account fixtures; no API/schema changes. Reproduce with the installed Node runtime and `node tools/mock-completed-leaderboard.cjs` while the static server runs on4295. Uses the current shared screens with isolated browser fixtures. Every displayed rank, score and player is sample data.

1. Finish the fourth scored game: keep the individual score, emphasize the total, then show “#5 on Global today” and a prominent View leaderboard button. Share all scores stays adjacent but secondary. Collapse tomorrow’s list so it cannot separate rank from the button.
2. Tap View leaderboard: open the existing inline board, explicitly All games / Global / Today, with the viewer highlighted. Retain Friends/Global and the per-game score disclosures. Do not open an account dialog or another page.
3. Return home: repeat the small rank line and direct leaderboard shortcut under the total. Theme subtitles remain visible for both Your four and Play for fun, including completed rows. The share-all action remains the main home button.

Images: outputs/completed-leaderboard-preview/01-finished-{390,1280}.png, 02-leaderboard-{390,1280}.png and 03-home-{390,1280}.png.

The shared rank/CTA flow is implemented in dist/daily-standing.js and consumed by home and all six scorecards. Its guards: use an authoritative accepted four-game total; never include for-fun scores, guess a rank from an incomplete top20 response, or show yesterday’s rank after Pacific midnight. Handle ties, upload pending, public opt-out, loading and unavailable ranks. Guests retain the existing save/sign-in flow with clearly labelled projected ranks. Reuse the shared leaderboard opener and avoid changing saved filter preferences just by displaying a rank; a deliberate View leaderboard click selects its named context. For a viewer outside the visible list, request/anchor the actual viewer row rather than implying it is already on screen.

The independent subtitle fix is implemented locally in game-menu.css. It also governs the layout skeleton, so the two groups keep equal row heights and theme space during loading. The focused phone/desktop checks pass (completed-home plus loading-layout, including completed optional games).
