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

## Resend email setup checkpoint — December 7 evening

- User authorized release after final tests; the earlier no-deploy instructions describe the development checkpoint, not a permanent prohibition. Real backend/email validation still must pass before release.
- Official Resend setup instructions followed. Resend MCP OAuth succeeded, but tools did not hot-load in this session; signed-in browser used for setup.
- `mail.playgofigure.com` domain ID `486deefb-83cf-4820-858a-3dd41c218ab2`, us-east-1, is VERIFIED and Ready. Four explicitly approved additive Porkbun DNS records: TXT `resend._domainkey.mail` (generated public key), CNAME `rsend.mail` → `rsend.forge.rmta.net`, CNAME `send.mail` → `send.forge.rmta.net`, TXT `_dmarc.mail` → `v=DMARC1; p=none;`. Public DNS confirmed. Root website, forwarding MX/SPF and ACME records untouched. Receiving stays disabled.
- User created the prepared sending-only key restricted to this domain and entered it directly into Supabase SMTP. Saved/enabled SMTP observed: sender `Go Figure <hello@mail.playgofigure.com>`, host `smtp.resend.com`, port 465, username `resend`, stored password hidden. No secret copied to files/chat by agent.
- Both Confirm sign up and Magic link or OTP templates now saved with subject `Your Go Figure sign-in code`, body `docs/friends/email/sign-in.html`, token instead of clickable login link. Preview verified. Email provider enabled, email confirmation on, OTP enabled, existing expiry 3600 seconds and length 8 unchanged. App supports 6–8 digits.
- Real app email delivery/sign-in has NOT yet been verified. Waiting for user-selected test inbox. Server secret remains unconfigured; no production deploy yet. No marketing/receiving/billing changes.

## Backend release preparation

- User completed real email-code entry; authentication succeeded but the local API reported missing server configuration. This was expected from the absent local secret, not an email delivery failure.
- User saved `SUPABASE_SECRET_KEY` as a Production Secret in Vercel project `go-figure2/gofigure`. Agent verified its presence, never revealed its value. Added Production Config values for project URL/publishable key, `GOFIGURE_SOCIAL_ENABLED=true`, and exact origins `https://www.playgofigure.com,https://playgofigure.com`. These require a new deployment. Current frontend flag remains false.
- Added local-only review `--hosted-api` mode: reuses local signed-in session against the fixed canonical Go Figure API, so no server secret needs to be downloaded to the workstation. Never configurable to an arbitrary host; no credentials logged. This mode changes real account data and must not be confused with `--demo`.
- Final rerun: 138/138 unit tests and clean database migration/privacy/session/rate-limit checks pass. Initial browser rerun could not launch because bundled Chromium is absent; rerun using installed Chrome is in progress. Source/browser artifact secret scan passes. Full production API smoke remains pending deployment.
- Both hosted sign-up and returning-user templates now use the revised verification wording and domain footer. Real email was delivered; physical device AutoFill remains unverified.
