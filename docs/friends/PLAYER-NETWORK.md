# Players, XP and friend requests

Player discovery, earned-badge sharing, lifetime XP and explicit friend requests extend the existing Friends feature.

## What players see

- Find players by display name. Global players, existing friends and pending requests are searchable; private strangers and blocked players are excluded. Names can be shared by multiple accounts.
- Click a leaderboard name to see their XP, level and shared earned badges. No locked badges, progress, email, answer history or Auth ID is exposed.
- Existing badges remain private until the player enables **Show my earned badges** in Account. This shares all earned badges, including surprise badges.
- Add friend sends a request. The recipient gets a Requests count and can accept or decline. Reciprocal requests do not silently connect accounts. Existing group-chat invitation links still work.
- **Email me about friend requests** controls transactional request emails.

## XP

Start at 0 XP and Level 1. Earn 10 XP per accepted finished game, 1 XP per point, 10 XP per distinct Pacific day played and 25 XP per earned badge family. Tier upgrades do not farm badge XP. Every 100 XP adds a level. Published, non-future accepted results count; imports and browser-submitted XP do not. XP is computed on the server and stored as a high-water mark.

A newly accepted game can add a short, inline +XP count-up on the score screen (700ms). Level changes say “Level up!” No modal or extra tap. Restored scores and duplicate submissions do not replay it; Reduce Motion uses the final value immediately. XP failure never blocks play.

## Email configuration

The existing Supabase SMTP sender handles sign-in codes. Friend emails use Resend's API separately:

1. Create a **sending-only Resend API key**, restricted to the verified `mail.playgofigure.com` sending domain where supported.
2. Add it as the server-only `RESEND_API_KEY` environment variable. Never put it in dist, Git, browser config, screenshots or chat.
3. Default sender: `Go Figure <hello@mail.playgofigure.com>`. Optional server-only override: `FRIEND_EMAIL_FROM`.
4. Keep the database migration and application code in the same release.
5. With permission, test one request between controlled accounts and confirm delivery, preferences, the signed-out email link, acceptance and no duplicate email. Local tests never send real email; live smoke tests require an explicitly approved recipient.

A new request queues one private email job and attempts delivery immediately. Missing credentials do not break the request. Provider failures retry when either involved account refreshes its inbox; there is **no unattended background retry schedule yet**. Before a broader launch, connect an authenticated scheduled worker if delivery independent of later visits is required. Do not claim guaranteed delivery until that is configured.

Requests and email have separate outcomes: the UI reports request sent, never falsely reports email delivered. The email's Accept request button uses a one-time Supabase magic link to sign in and open that exact incoming request. The recipient confirms Accept on the page; opening the email link never accepts automatically. Tokens stay in the callback fragment and are scrubbed before analytics initializes. Expired links offer the existing code sign-in flow while preserving request intent. The service verifies the generated link belongs to the existing confirmed recipient; it never accepts a recipient email from a browser payload.

## Duplicate and abuse protection

- Private, service-only requests, mail and XP tables; deny browser RPC access.
- Separate random public player IDs; name-only search, at most 20 results.
- One pending request per pair, explicit recipient acceptance, owner-only cancellation and response.
- Block checks in both directions. Max 200 friends, 100 incoming requests and 20 sends per rolling day; seven-day pair cooldown after dismissal/cancellation.
- Database pair/profile locks serialize requests and acceptance. Test coverage checks ownership, duplicates, private strangers, opt-out and deletion.
- Mail claims have leases and skip locked jobs. One immutable payload and one provider idempotency key per request. Resend retains idempotency keys for 24 hours; retries expire at 23 hours, at most five attempts. Sent/cancelled payloads are erased. Deleted accounts cascade through requests, mail and XP.

## Verification

- `node --test tests/*.test.js` — existing unit/API checks plus XP, public-profile privacy, request validation and Resend delivery mocked entirely locally.
- `node tools/test-friends-db.cjs` — clean migration replay and actual PostgreSQL behavior in disposable PGlite, including request/mail ownership, deduplication, acceptance, decline/block protection, sharing defaults, monotonic XP and deletion.
- `tests/browser/players.spec.js` — search, requests, accept, private/shared profiles, phone/desktop layout, sign-out isolation and reward count-up with/without Reduce Motion.
- Existing friends, leaderboard, achievement notices, profile and scorecard browser suites verify shared flows.
- Local sample-server playthrough exercised the actual Auth UI, API and database: sign in, inbox, accept, search, send/cancel, earned profile and account preferences. It cannot send real mail.

Start a fresh sample preview with `node tools/friends-server.js --demo --port=4197`. Sign in as `alex@example.invalid`, code `123456`. Fictional sample state resets when the server restarts. Screenshots/video are in `outputs/player-network/`.

Email typography uses the app’s Avenir Next / Helvetica Neue / Arial stack with bold condensed brand text and inline styles. Both the friend email renderer and saved Supabase sign-in template share the same font/heading/button values, checked by a unit test. Gmail strips imported webfonts, so installed-font fallbacks are intentional (https://developers.google.com/workspace/gmail/design/css). Both hosted sign-in templates use this typography. The XP formula is documented here for maintainers but intentionally omitted from the account UI.

Leaderboards put lifetime XP in a small muted line beneath the player name, keeping today’s points primary. Both Friends and Global use this treatment, in the home preview and expanded table. Authenticated lists calculate XP in bounded batches; anonymous Global shows saved XP only, without exposing underlying statistics. No formula or explanation is shown in Account.
