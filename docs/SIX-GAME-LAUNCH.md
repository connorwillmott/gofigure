# Six-game launch — December 14, 2026 Pacific

History and Nature & Science launch alongside World, Pop Culture, NFL and MLB. Players lock four before opening questions. Their four count toward the 60-point total, combined share, competitive standings and full-day awards. Extras are labeled For fun; personal results, history, streaks and XP still save. A thin rule separates the two score groups.

All six have dated games December 14–18. World, Pop, History and Nature need replenishment before December 19. Earlier editions and date assignments are unchanged. Source/review fingerprints and related World metric reuse are documented in `content/new-games-launch/REVIEW.md`; this is a small feedback launch, not evidence of independent player enjoyment.

## Verification

- 236 unit/API tests passed; deterministic publication, saved-source audits, catalog and release checks passed.
- Clean SQL migration replay and launch-clock tests passed: immutable account selections, concurrency, service-only access, six personal results/four competitive results, maximum60, legacy dates, XP and selected-four awards.
- Combined Chrome fixture playthrough passed: all six scored15, personal90, competitive60, account choice/review recovered in a second context, extras excluded from combined sharing, correct route links and no mobile overflow.
- Independent mobile content walkthrough:16 editions/80 actual rounds. Separate normal-motion checks verified complete ten-answer reveals and placeholder removal. iPhone-sized WebKit passed all five rounds of both new games with no JS errors or horizontal overflow. Browser accounts/APIs were isolated fixtures; no real emails or user results were created.
- Full local regression:468 of469 passed initially; the one preview failure was an asset connection reset from Python's default small HTTP accept queue. An improved static test server and a51-scenario follow-up passed, including that preview, Friends/Global, profiles and both new filters. A follow-up added a permanent filter persistence scenario. CI uses the improved server, one worker and its existing bounded retry.
- Additive live migration applied December13. Historical daily result counts/point totals matched before and after, all remained competitive. Private selection RLS enabled; browser table/RPC access denied; service-role RPC granted. Hosted security checks introduced no new findings; the existing password-only advisory is unrelated to this email-code application.

## Deployment checks

Deploy from the isolated release branch based on the latest production commit. Keep unfinished authoring batches and generated review fixtures out of the commit. Verify GitHub validation and Vercel status, today's unchanged four-game menu, tomorrow's six-game calendar, public new routes/OG assets and the geolocation-denying Permissions-Policy. Production checks must not insert test scores into real accounts.

If a rollout problem occurs, preserve the additive database tables and accepted selections/results. Fix the client/API together; do not delete selection history or retroactively change competitive flags. The four-game rules become active at2026-12-14 midnight America/Los_Angeles.
