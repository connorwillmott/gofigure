# Friends leaderboard handoff

Updated December 7, 2026. The implementation is ready for **local product review**. Real-project Auth/email and staging release gates remain open. Nothing was deployed to the live site.

## Cloud handoff

Repository: https://github.com/connorwillmott/gofigure
Branch: `feature/friends-leaderboard`
Read this file from the repository root. `work/friends-leaderboard` is a Mac checkout location, not a Git ref or a path inside GitHub.

Read [REVIEW.md](REVIEW.md) for how to play the review build and its exact verification limits, then [IMPLEMENTATION.md](IMPLEMENTATION.md) and [TEST-MATRIX.md](TEST-MATRIX.md). Check git status and preserve unrelated work. Do not merge, deploy, remove the Vercel branch deployment guard, purchase services or send emails.

The Supabase integration now works in this session. The user created GoFigure; use the exact project below. Do not create a replacement project. Credentials stay out of Git, screenshots, output and chat.

## Settled requirements

- Shared Friends feature and optional verified-email code sign-in. Guests keep playing.
- Default **All games + Today**; order All games, World, Pop Culture, NFL, MLB.
- Total points across games, not a per-game-only leaderboard. Four games currently total 60; derive actual daily/weekly possible points from published releases.
- Last 7 days is rolling Pacific time, not Monday–Sunday. Ties share rank; unplayed is not a zero score.
- Direct accepted friends only. Explicit invite acceptance, remove/block, no public directory or email exposure.
- Cloud sync finished scores/streaks/history; private legacy imports do not retroactively create competitive results or invent dates.
- Use the current Arcade visual identity, shared code and routes; `/world/` and legacy redirects remain intact.

## December 7 implementation checkpoint

The earlier “tools unavailable / planning only” status above is historical. The user created **GoFigure** and explicitly authorized development through a production-review candidate, without a production deployment.

- Project: `aqjekzbyzlfxpvmsjvnx`, organization `xrchyeekilsejygtulie`, Ohio `us-east-2`, healthy Postgres 17.12. Initially zero public tables and zero Auth users. Treated as the isolated development backend; **not connected to the live website**. Plan/tier and SMTP settings are not verified. No billing change or email send occurred.
- Branch remains `feature/friends-leaderboard`; main remains `e8732da8b338ec9e4d67f259df02946a2a51ec0c`. The branch's Vercel deployment guard remains in place. Public social config is disabled and `.env.local` is ignored. Never put a secret in `dist/`.
- Added the shared optional Supabase client, separate guest/account storage, `/friends/` UI, one same-origin API, server grading using the existing scoring/ranking functions, immutable first results, private grading snapshots, accepted-friend-only totals, rolling week filter, explicit single-use invites, revoke/remove/block, private historical imports, account deletion with fresh-session verification, and safe cross-device finished-game review.
- Real Auth verification checks the user and the still-active Auth session. Database-backed rate limiting and explicit service-only RPC grants protect privileged routes. Narrow private session lookup functions are the only SECURITY DEFINER exceptions; see MIGRATIONS.md.
- Hosted additive migrations are recorded exactly in `supabase/migrations/`, matching the actual hosted migration IDs. `supabase/schema/` is a review copy. Do not reset the hosted project. Clean replay and synthetic Auth/permission checks run in ephemeral PGlite; stubs are **not** a substitute for real Supabase Auth/email testing.
- Local sample review: `npm run review:friends -- --demo`, URL `http://127.0.0.1:4186/friends/`. Use `alex@example.invalid` or `sam@example.invalid`, code `123456`. This mode uses an in-memory database and a local-only Auth adapter in `tools/`; deployed API code does not import it. No email is sent. The sample state disappears on server restart.
- Real local mode: add server secret only to ignored `.env.local`, then `npm run review:friends` without `--demo`. Public URL/key are supplied by the local server. The requested credential file is not present at checkpoint time. No secret was requested in chat.
- Review and release gates: read `docs/friends/REVIEW.md`. **Do not call real email sign-in or production release complete.** SMTP/OTP template, two real accounts, Vercel staging secrets/origins, rate/latency checks on hosted data, and the strict Pacific-day submission policy still need validation/confirmation before launch.
- Pre-existing deletion of `tools/friends-preview/index.html` was found before implementation and deliberately left untouched/uncommitted. The new review UI is `dist/friends/`, not that obsolete prototype.
- Mac native build tools stall under the protected Documents path. `tools/build-social.js` copies sources/dependencies into a temporary directory, builds there, and copies only the browser bundle back. Node is available at `/Applications/ChatGPT.app/Contents/Resources/node` in this session; npm was bootstrapped under `/tmp/gofigure-npm/`. CLI-generated skeletons were reconciled to actual hosted migration IDs. No user-wide runtime was modified.

Next step: review the local sample UI, then finish the real-project Auth/email/staging gates from REVIEW.md once the credential and email sender are available. Preserve all existing gameplay/content/calendar changes and keep production off.
