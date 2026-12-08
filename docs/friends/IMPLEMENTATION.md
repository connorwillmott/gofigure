# Friends leaderboard implementation plan

Status: planning only, December 7, 2026. No Supabase project, schema, Auth setting, email, application code or production deployment was changed while preparing this plan.

## Resume and scope

Start with [RESUME.md](RESUME.md), then implement one milestone at a time. Run the relevant rows of [TEST-MATRIX.md](TEST-MATRIX.md) before recording a milestone complete. A written checklist is not a passed test.

Base: production `e8732da8b338ec9e4d67f259df02946a2a51ec0c`. Working branch: `feature/friends-leaderboard`, checkout `work/friends-leaderboard`. The unrelated thirty-day content batch is still in `work/motion-audit` on `feature/thirty-day-runway`; do not merge it or publish its calendars as part of this work.

The Supabase skills were available and read, but this session's tool catalog exposed no Supabase MCP tools, even when searching tool descriptions. Project reference, organization, region, tier, tables, grants, Auth settings and SMTP therefore remain **unverified**. Connection discovery is the first implementation step; no project identifier or key should be guessed.

## Agreed product behavior

- Playing stays available without an account. Sign-in is optional and is offered from Friends, the account control, and a finished scorecard.
- One account/friends list covers World, Pop Culture, NFL and MLB, in that order. Internal World identity remains `country`; `/world/` stays canonical and old Country links keep redirecting.
- `/friends/` defaults to **All games + Today**. Individual game filters remain available. The other period is **Last 7 days**, inclusive of today, using Pacific dates.
- All-games points are the sum of completed games. Four currently scheduled 15-point games give 60 possible points today. Compute denominators from the actual published releases: never hardcode 60 or 420, especially around launch dates, unscheduled games or future additions.
- In-progress scores remain private in v1 and do not enter rankings until all five rounds are submitted/given up. An all-games row can show `32/60 · 3 of 4 played` as completed games arrive.
- A completed zero is a real result and is ranked. Someone with no completed games in the selected window shows `Not played` without a rank. Missing/unavailable data is an error state, not zero.
- Sort by total points descending. Equal totals share a place, using competition ranks such as 1,2,2,4. Use a stable secondary display ordering without changing the shared rank. No speed or streak tie-breaker.
- Last-seven-days rows show points, games completed and distinct days played. Missing games contribute no points; averages do not replace the requested total ranking.
- A viewer sees themself and directly accepted friends only. Friends-of-friends and strangers are excluded. Joining a friendship is explicit. Only display names and permitted score summaries appear; no email addresses, online-presence status, guesses or answer transcripts.
- Completing any one eligible daily game maintains the global streak; multiple games do not add multiple days. The rolling seven-day markers retain played days across gaps. Current and longest streaks stay independent of game-category score distributions.
- Finished scores and personal history sync between devices. Unfinished round-by-round cross-device play is out of scope for v1; make that distinction clear in UI help.

## Current code to extend

| Existing file | Current responsibility | Planned integration |
|---|---|---|
| `dist/games.js` | Registry, Pacific date, release lookup, home totals, sharing | Keep one registry; add account-aware progress/history adapters and Friends entry points |
| `dist/game.js` | Local attempts, final result and analytics | Queue a sanitized result after final submission; make submission idempotent |
| `dist/state.js` | Save restoration and scoring-version migration | Preserve legacy rules; add explicit owner/scope handling without destroying guest saves |
| `dist/scoring.js` | Pure caps/choice scoring | Reuse on server; never reimplement a second points formula |
| `dist/formats.js` | Ranking pairs, entity/answer helpers and round state | Extract only necessary pure normalization/ranking logic for shared server use, protected by golden fixtures |
| `dist/history.js` | Browser-local scores, unlimited streak and seven-day strip | Keep guest implementation; cloud-backed signed-in history uses same view-model shape |
| `dist/history-ui.js`, `dist/history.css` | Stats dialog and compact streak UI | Reuse typography, colors and shared history views |
| `dist/share.js` | Clipboard plus native full-text sharing | Reuse for invitations; send only when the user taps Share |
| `dist/url-context.js` | URL cleanup and referral handling | Capture an invitation before cleanup; prevent token leakage to analytics/referrers |
| `content/pop-culture/public-index.html` | Source of published Pop entry HTML | Update with shared assets whenever the generated entry is changed |

Do not change question data, difficulty, scoring rules, content calendars, current game routes or existing guest save keys merely to add accounts.

## Architecture

Keep the static Vercel site and shared JavaScript engine. Add:

1. Supabase Auth for verified-email OTP sign-in, sessions and account recovery. Pin `supabase-js` and its lockfile after checking the current release and docs. Use a short email code so users remain on the same browser page with an invitation or finished game intact.
2. Supabase Postgres for profiles, friendships, authoritative release metadata and results.
3. Small same-origin Vercel APIs for score acceptance, friendship operations and leaderboard queries. Use the existing JavaScript runtime; no framework rewrite. Keep endpoints grouped into a small number of handlers to fit the verified Vercel plan's function limits.
4. A shared social client with explicit `disabled`, `signed_out`, `signing_in`, `signed_in`, `syncing`, `offline` and `error` states. Gameplay must not wait on a social request.

The public runtime configuration contains only feature availability, Supabase URL and publishable key. Secret/service-role credentials stay in server environment variables. Browser authorization is a bearer token from the supported Auth SDK. Verify it server-side using the documented server verification API; never trust a locally decoded JWT or a submitted `user_id`. Use authenticated IDs for writes and scopes. Keep database calls parameterized; never interpolate names, tokens or filters into SQL.

Supabase's server key bypasses RLS: each API must perform its own identity/relationship checks before using it. Shared middleware must not be optional. Database grants/RLS also protect direct browser Data API access. No global public ranking or Realtime subscription is needed in v1; fetch on opening Friends, after own sync, on foreground return, and explicit refresh.

## Data model and invariants

Names below are proposed, not applied SQL. Prefix app-owned public objects `gf_`; private storage belongs in a non-exposed `gf_private` schema. Inspect the actual project before creating anything to avoid collisions or touching unrelated applications.

| Object | Essential fields and constraints |
|---|---|
| `gf_profiles` | `user_id` references Auth ID, escaped display name (1–30 visible characters), created/deleted timestamps. Email stays in managed Auth, never in this table. Display names need not be globally unique. |
| `gf_daily_releases` | Stable release ID, internal game ID, Pacific release date, edition ID, payload revision, SHA-256 content hash, scoring version/caps, availability window, published status. Unique `(game_id, release_date)`. Immutable once competition results exist. |
| `gf_results` | `user_id`, release ID, server-recomputed total, round points, accepted timestamp, validation method/version. Unique `(user_id, release_id)`, foreign keys and 0–15 total/caps constraints. First accepted result is immutable through ordinary user APIs. |
| `gf_friendships` | Canonically ordered distinct user pair, created timestamp. Unique pair. An accepted connection is symmetric. No pending or accepted connection can be manufactured with direct client writes. |
| `gf_blocks` | Blocker ID, blocked ID, created timestamp; unique ordered directed pair, self-block prohibited. Either direction excludes scores/invites. |
| `gf_private.invites` | Inviter, SHA-256 hash of cryptographically random token, expiry, revoked/used timestamps and redeemer. Store no plaintext token. Single-use acceptance, transactionally enforced. |
| `gf_private.result_details` | Sanitized submitted choice/ordering/board identifiers and scorer version, owned by a result. Available to its owner only through an API; never in a leaderboard response. No arbitrary typed text. Define a retention period before launch. |
| `gf_private.personal_imports` | Owner, local edition identity, score, nullable trustworthy date, origin and import digest. Personal statistics only; never a competitive result. Deduplicate and prefer an authoritative result when the same release is later accepted. |

A release is identified by game + date, not just edition text: a dataset may intentionally be held across two dates. Never infer a finish date solely from an edition's scheduled date. Validate sums and referential integrity on the server and database, not only with form controls.

Indexes: results `(user_id, release_id)` unique plus `(user_id, release_date/game join)` as supported by the actual schema/query; release `(game_id,release_date)` unique; both endpoints of friendships; blocker and blocked lookups; inviter/expiry plus token-hash unique; foreign-key indexes. Use a bounded viewer friend set and date range. Run EXPLAIN with representative seeded data rather than creating redundant indexes blindly. Initial suggestion: page 50 friends, cap 200 connections per account and 10 active invites; keep limits configurable and document them as v1 defaults.

## Database access policy

| Data | Signed out | Owner | Accepted friend | Stranger / removed / blocked |
|---|---|---|---|---|
| Profile | None | Read; limited display-name edit | Display name through authorized leaderboard | None |
| Own completed result | None | Read | Summary only through leaderboard API | None |
| Transcript / personal import | None | Authorized personal-history API | None | None |
| Friend list | None | Read own connections | Cannot browse another person's list | None |
| Invite state | No table access | Issue/list/revoke own via API | Redemption by explicit authenticated POST | No token lookup/search |
| Releases | Existing public game files stay public | Minimum published metadata through API | Same | No private snapshots/functions |

Enable RLS on every new exposed table, plus private tables where applicable. Explicitly revoke new-object grants from `anon`/`authenticated` except the required reads/column-limited edits. Use `(select auth.uid()) = user_id` ownership predicates, `USING` and `WITH CHECK` for any allowed update. Do not use editable user metadata for authorization. Prefer invoker functions; any privileged helper needs a documented reason, locked search path, private placement and explicit grants. Service-only transaction wrappers must revoke `EXECUTE` from PUBLIC, anon and authenticated. Test raw REST/RPC access as well as the app.

Never revoke permissions across the project's entire existing public schema without knowing what else it contains. Inspect views for security-invoker behavior or keep them unexposed. Do not add buckets/uploads for avatars in v1.

## Score acceptance and sync

1. Build an authoritative server catalog from published calendars and exact payloads, including Country's actual five-round transformation. Keep grading snapshots outside `dist/`. A release's dataset/scoring snapshot cannot silently change with a later deploy.
2. On final round submission, the game still saves locally immediately. A signed-in user also queues a result bound to the account that played it. Use a release/user idempotency key and bounded retry with backoff. Network failure must not erase the score or make the player replay.
3. The server verifies the active user and release. Ignore submitted totals, caps, owner IDs and client timestamps. Resolve the snapshot on the server, sanitize the transcript and recompute all five rounds using shared pure logic.
4. Rounds 1–3: correct IDs, no repeated/unknown choices, at most two accepted attempts; award 2,1,0 under current rules. Respect a supported legacy scoring snapshot when applicable. Ranking: valid permutation, six relative pairs, exactly the existing credit formula. Board: at most five unique canonical guesses, one point per hit; unknown free text is represented as a miss sentinel rather than being stored. Explicit give-up earns the existing value; require all rounds to be terminal.
5. Persist result and private details in one transaction. Identical replay returns the existing result; conflicting replay returns a conflict without overwriting the first score. Concurrent devices cannot add points or choose the higher score later.
6. Update the leaderboard and account history after acknowledgment. Clearly show `Saved on this device · Sync pending` when the server has not accepted it. Account history merges official results with private imports without double-counting.

This validates the arithmetic and shape of a casual friends competition. Public answer data and client-provided transcripts mean it is **not proof of an honest first attempt**: a modified client could omit misses or inspect answers. Do not market it as cheat-proof or use it for prizes. A server-side attempt ledger is a separate future hardening step, not something client hashing can provide.

Timing proposal requiring confirmation before launch: competitive submissions count for the release's Pacific day; late/offline historical submissions are retained privately, not backdated onto the leaderboard. Decide whether to allow a short after-midnight grace window. A grace rule must use server-issued start evidence and server time; a client clock is not proof. Test the chosen rule before enabling competition. Keep currently shipped guest streak semantics until that decision is explicit.

## Guest history and account switching

- Before importing, preview what will be saved and explain that unverified historical dates cannot restore competitive standings or invent streak days. Never upload all localStorage.
- Existing completed results with a sufficient current-day transcript may be server-recomputed once on sign-in under the chosen timing rule. Date-unknown history becomes a private import. A local total alone cannot become a competitive result.
- Maintain separate guest and account-scoped caches/queues. Resolve game storage scope in one shared adapter, not ad hoc in each game. Preserve existing guest keys and record ownership when they are claimed.
- Mark a migration batch as claimed by its first account; do not silently offer account A's scores to account B. Never drain A's queued submissions with B's token. In-flight responses include an auth-generation guard so they cannot render after a switch.
- Sign-out clears account caches/tokens/private UI and detaches account queues; it does not delete cloud scores or erase unrelated guest progress. A new user on the same browser must not see the prior account's scores, display name or friends.
- Signing in elsewhere restores finished scores/statistics/streaks. Unfinished game state stays device-specific in v1. A server-completed game is not offered as a new competitive attempt on another device; reconstruct its owner's review view from safe stored details.
- Account deletion revokes sessions, removes profile/results/friendships/invites/imports and clears browser caches. Test still-valid access tokens: deleting an Auth user alone is not immediate token revocation. Avoid PII/retained full IPs in logs; write a concise privacy notice and retention policy before launch.

## Friendship and invitation flow

Invite a friend → generate a 256-bit random, single-use seven-day token → share the link through the existing native/clipboard helper. A GET preview never creates a connection. A signed-out recipient sees generic invite text, enters an email code, sees the inviter display name after authentication, and explicitly accepts. Redemption locks the invite, validates expiry/revocation/block/self/limits, creates one canonical friendship, then marks it used in one transaction. Repeat acceptance by the same recipient is idempotent; a second recipient cannot reuse it.

Capture the token before `url-context.js` removes query parameters. Remove it from the visible URL before analytics and subsequent navigation; hold it briefly in memory/session-scoped storage only. Invitation pages use generic OG text and `Referrer-Policy: no-referrer`. No email, token, code, JWT, or transcript reaches PostHog, logs or shared OG images. Link scanners must not consume invitations. A remove/block action prevents future leaderboard reads immediately; re-adding requires a new explicit acceptance.

## Proposed API contract

Implement same-origin routes under `/api/social/*`, grouped if function-count limits require. All requests have schema validation, bounded bodies, rate limits and safe errors. Use `Cache-Control: private, no-store` on account data.

| Route | Contract |
|---|---|
| `GET/PATCH /profile` | Own minimal profile; PATCH can change display name only |
| `GET /history` | Own finished results/imports, paginated, never another user's ID |
| `POST /history/import` | Private legacy import, validated cap/digest/ownership; no competition write |
| `POST /results` | Release ID + sanitized transcript; server identity/points; accepted/existing/conflict/late statuses |
| `GET /leaderboard?game=all&period=today` | Server-resolved viewer + accepted friends; authorized minimal summaries and dynamic denominator |
| `POST/GET/DELETE /invites` | Issue/list/revoke own invitations; return plaintext only once on issue |
| `POST /invites/accept` | Explicit acceptance of token by current user; transactional, no arbitrary pair IDs |
| `GET/DELETE /friends` | List own accepted friends; remove connection involving self |
| `POST/DELETE /blocks` | Manage own blocks; exclude either-direction blocks from score visibility |
| `DELETE /account` | Recent-auth confirmation, session revocation and deletion workflow |

No arbitrary return URLs, queryable user directory, public email search, friend-of-friend endpoints, unauthenticated score writes or client-granted roles. Restrict request origins; bearer validation is still mandatory. Invalid/expired auth triggers reauthentication without erasing a local result. Retry transient errors only; do not retry a conflict or authorization error forever.

## UI and delivery stages

Visual reference: `outputs/friends-leaderboard-proposal.html` and its screenshot in the parent chat folder. It is a static design with sample data, not a working auth/leaderboard implementation. Its default was updated to All games; recapture before the next UI review.

| Milestone | Deliverable | Exit condition |
|---|---|---|
| M0 | Confirm project/environment, docs/versions and pending product defaults | Inventory recorded; no production mutation; local/staging/prod IDs cannot be confused |
| M1 | Local click-through: signed out, code entry, display name, empty board, total/per-game/week boards, invite/accept/remove/errors | 320px/390px/desktop review; keyboard/VoiceOver states; no production assets or analytics |
| M2 | Local DB schema, grants/RLS, transactional wrappers, fixtures and migrations | All authorization/atomicity tests pass; advisors reviewed; clean rebuild from migrations |
| M3 | Optional Auth + own profile/history sync | OTP lifecycle, account switching, private migration and offline recovery pass |
| M4 | Server scorer + immutable results | Golden vectors match all four games, retries/concurrency/date/version rules pass |
| M5 | Invite friendships + default combined leaderboard | Privacy matrix, block/remove, totals/ties/missing-data tests pass |
| M6 | Isolated staging, real email delivery, performance and human review | Two real users/devices complete, connect, compare and revoke; staging security review passes |
| M7 | Controlled production release and monitoring | Feature-disabled deploy first, then explicit enable after all gates; smoke/rollback documented |

Suggested files: `dist/auth.js`, `dist/social.js`, `dist/social-config.js`, `dist/friends/index.html`, `dist/friends/friends.js`, `dist/friends/friends.css`; server handlers in `api/social/`; pure scoring/catalog modules in `lib/`; `supabase/` local configuration/tests/migrations; new deterministic unit/API/browser tests. Extend current shared history/UI rather than duplicating four versions.

Each milestone ends with a saved status/evidence update in RESUME.md. Commit a coherent local checkpoint after checks; do not push merely to checkpoint. No milestone authorizes billing, email sends, production schema changes or deployment by itself.

## Rollout, operations and costs

- Develop against local Supabase, then a separate staging project; never point test fixtures/reset commands at production. Verify current CLI help and pin its version. CLI v3 changed remote targeting and newer init defaults can produce config.jsonc; do not assume config.toml or obsolete flags.
- Use CLI-generated migrations after inspecting commands; follow the Supabase skill's local iteration/advisor/diff process. No hand-invented timestamps and no applying experimental migrations to the hosted project. Review generated diffs for unrelated drops/grants and apply staging before production.
- Production uses its own URL/publishable/server secrets in the correct Vercel environment. Preview deployments must not inherit production write credentials. Fork PRs receive no hosted secrets. Keep server secrets out of dist, screenshots, command output and build logs.
- Before storing any credentials, add appropriate ignores for local .env files and Supabase local secret/output files; provide a placeholder-only .env.example. Configure verified custom SMTP and sending-domain DNS before public OTP launch. Test delivery to a non-team inbox; built-in Supabase mail is restricted testing infrastructure. Configure the Auth email template to send the OTP code (the default template sends a magic link), verify allowed site/return URLs and anonymous-sign-in settings, and configure OTP expiry, resend/verify limits and CAPTCHA where needed. Do not send test invitations to real friends without explicit authorization.
- Verify actual plan quotas. Free is suitable for development; proposed public budget is a single Pro project from $25/month plus mail delivery and any Vercel server usage. This is a starting configuration, not a promise of million-player capacity. Monitor auth MAUs, database size, egress, query latency and email sends; avoid unbounded fetches and full refresh on every keystroke.
- Use additive migrations and server/client feature flags. A disabled/unavailable social feature leaves all guest games playable and shareable. Test rollback before enablement: disable writes/social UI, retain scores/backups, and restore the prior app if necessary. Do not use a destructive schema rollback on collected user results.
- New analytics: sign-in outcome, result-sync outcome, invite created/accepted, leaderboard viewed and period/game selection, without emails/tokens/friend names. Keep identifiers policy documented; do not merge old anonymous IDs across shared-device accounts blindly. PostHog remains analytics, not the score database.

## Documentation verified for this plan

Checked December 7, 2026; re-check relevant changes before installation or schema work.

- [Supabase changelog](https://supabase.com/changelog.md), including [CLI v3 targeting](https://supabase.com/changelog/supabase-cli-v3) and [configuration-file defaults](https://supabase.com/changelog/supabase-cli-config-jsonc-default).
- [Passwordless email](https://supabase.com/docs/guides/auth/auth-email-passwordless) and [production SMTP](https://supabase.com/docs/guides/auth/auth-smtp).
- [Row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) and [API grants/exposure](https://supabase.com/docs/guides/api/securing-your-api).
- [Pricing](https://supabase.com/pricing). Limits and prices are not hardcoded into app behavior.

Open decisions before public enablement: actual project/environment and region; public email provider/sender; competitive late-submission/grace policy; invite/connection limits; private transcript/import retention and account-deletion policy. Proposed UI/data defaults above let local work proceed without guessing credentials or spending money.
