# Friends: review candidate

December 7, 2026. Local review only; production is unchanged.

## Open it

```sh
npm ci
npm run build:social
npm run review:friends -- --demo
```

Open http://127.0.0.1:4186/friends/ . Sample accounts: `alex@example.invalid` and `sam@example.invalid`; code `123456`. Nothing is emailed and the database is temporary. Restarting the server resets the sample accounts and scores. Use another browser/profile to act as the other player.

In this Mac session Node is `/Applications/ChatGPT.app/Contents/Resources/node`; the running review server is already available. Port 4190 is intentionally avoided because WebKit blocks it.

## Try these

1. Sign in. All games and Today are selected. Try each game and Last 7 days. A finished zero is ranked; Not played is separate. Ties share rank.
2. Open any game from the logo/home page and play. Results save locally immediately; signed-in, complete results sync after server grading. Reloading and a second device show the first accepted score and let you review its answers. An edited puzzle gets an update notice rather than mismatched historic answers.
3. Open Account. Change the display name; review optional guest scores and private past-score imports. Importing past scores cannot create leaderboard results or invented streak dates.
4. Create an invite, then tap Share invite. Another signed-in player must accept explicitly. Opening/scanning the link alone changes nothing. Each link works once and expires after seven days; Account can revoke active links.
5. Remove or block a friend, refresh the board, and verify their row disappears. Unblocking does not recreate the friendship; a new accepted invite is needed.
6. Sign out and switch accounts. Guest data stays separate, and the prior account's scores/queue must not transfer. Try an incorrect sign-in code and a network interruption; the form/game should remain usable.

## Verification recorded

- All 138 current unit tests pass, including grading every scheduled dataset, first/second choices, give-up and account storage separation.
- Existing 314 browser scenarios were run. 311 passed first run; three catalog-load timeouts passed the six-scenario single-worker recheck. No gameplay assertion failed in those three runs.
- New Friends CI browser scenarios cover 320px, 390px and desktop, zero/unplayed, total/week filters, name edits, remove, explicit invite acceptance, invalid-code recovery and separated header links.
- The local database-backed browser playthrough completed all four games, reached 60/60, restored all home totals in a second browser, and reopened a finished NFL game for answer review. This uses the real API/grader/SQL with a **local fake Auth service**, not real email delivery.
- Separate touch-sized WebKit checks pass at 320px and 390px for code entry, the account modal, filters and overflow. Desktop browser tests are not a physical iPhone keyboard test.
- Clean ephemeral Postgres migration replay, RLS/grants, accepted-friend privacy, single-use/self/revoked invites, zero/idempotent/immutable results, block, private imports, deletion cascade, revoked-session rejection and persistent rate limit pass. Hosted synthetic permission tests were rolled back; no fixture users remain.
- Supabase security advisor reports no findings. Pinned dependency audit reports zero vulnerabilities.
- Generated Pop Culture, country daily lineups and MLB publication checks remain unchanged. No new daily content was merged here.

Logs and screenshots from this session live in the parent workspace's `outputs/friends-review/`. Never commit tokens or `.env.local`.

## Gates before production

This is ready for local product review, **not a claim that live Auth/email has been validated**.

- Save the GoFigure secret server key in ignored `.env.local` for a real local check. Do not paste secrets in chat, put them in dist, or give production credentials to previews. The actual public project URL and publishable key are already configured.
- Configure a verified email sender/SMTP in Supabase and change the Magic Link email template to show `{{ .Token }}`. Built-in mail is restricted test infrastructure; validate delivery and code recovery with two real accounts/devices. Configure OTP expiry/resend limits and CAPTCHA before opening public sign-ups. No test email was sent by the agent.
- Use separate staging environment values: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `GOFIGURE_SOCIAL_ENABLED`, and exact `SOCIAL_ALLOWED_ORIGINS`. The shipped static config also stays disabled until an authorized release. Node 24 is pinned in package.json and CI. Verify deployed function file inclusion, sessions, rate limits, response times and concurrent result/invite requests in staging.
- Confirm the proposed timing rule: competition counts only during the release's Pacific day. Recomputed submissions up to seven days late are private history, never backdated competition. Older/unsupported saves remain local. There is no midnight grace period. Confirm the 200-friend / 10-active-invite defaults before launch.
- Verify the practical retention/deletion notice, monitor signup/sync errors without personal details, and choose a production plan based on real usage. No plan upgrade or paid service was authorized.
- Test additive migrations in staging, enable the client/server flags only after review, then do a small live smoke check. To roll back, disable both flags and retain the database. Do not drop tables or reset collected scores.

Source references: [Supabase OTP](https://supabase.com/docs/guides/auth/auth-email-passwordless), [SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).
