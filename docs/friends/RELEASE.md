# Friends release verification

December 7, 2026, Pacific time. Work is isolated from the unpublished content batch. The first deployment keeps the public client disabled while validating the configured server. Do not enable it based solely on this file: record the actual hosted checks below.

## Passed before backend deployment

- 138 unit tests, including server grading and account storage separation.
- Clean migration replay; private friends and result access; denied client/anonymous writes; single-use, self and revoked invitations; immutable/idempotent scores; private imports; deletion cascade; active/revoked/wrong-owner session checks; persistent request limits.
- Nine focused Friends browser cases, including first-time display name, invalid-code recovery, invitation acceptance, phone/desktop layout, and all four queued offline results draining without crossing accounts.
- Full 322-case browser suite: 318 passed on the initial run. Four cases had trace-file cleanup errors caused by overlapping local Playwright processes; all four passed in an isolated serial rerun. This was a test artifact collision, not a gameplay assertion failure. Subsequent focused runs use a separate output directory.
- Actual Supabase OTP email delivered through Resend to the user-selected inbox. User entered the code; hosted Supabase confirms one verified account. The original post-login configuration error was the absent API server secret, now saved by the user in Vercel.
- Confirm-sign-up and returning-user email templates saved with verification wording, contiguous token digits and canonical-domain footer. Website input already supports one-time-code AutoFill and 6–8 digits. Physical Gmail/Apple recognition is not verified and cannot be forced with an invented metadata schema.
- Server secret is a Vercel Production Secret. Project URL, publishable key, enable flag and exact production origins are saved. No server secret was copied into source/browser artifacts. Existing daily payloads and calendars are unchanged.
- Local PGlite capacity check: 10,000 synthetic accounts and 1,000,000 results across 100 releases; 12 samples each for 0/10/50/200 direct friends. Seven-day database-call p95 was 8.3/2.4/5.2/7.2 ms respectively. Query plan uses `gf_results_pkey`; no global result-table scan. These are local warm database measurements, not hosted/API/mobile-network latency. Evidence: parent workspace `outputs/friends-review/capacity-local.log`.
- Hosted security advisor has no database/RLS finding. Its remaining Auth warning concerns leaked-password checks, a paid-plan feature; the app offers email codes, not password creation. No plan change made.

## Product defaults for initial release

Use the implemented defaults: competition closes at the end of the release's Pacific day; up to seven-day-late regraded results are private history; 200 direct friends; ten active invitations; single-use links expire after seven days. Guests remain fully playable. Older browser history without reliable dates stays private and does not invent streaks or past competitive results.

## Hosted checks still to record

- Exact GitHub/deployed revisions and successful CI.
- Real-session profile creation, display name, All games and per-game filters, rolling week, refresh and invalid-session/origin rejection.
- Own invite creation/revocation without sending an invitation or exposing its token.
- Rollback-only hosted grading/score constraints and permission check; do not record test scores against the user's real account.
- Public enablement and guest gameplay smoke.

Physical iPhone/Android email AutoFill, two-person invitation acceptance and multi-device sessions remain human acceptance checks. Local real-API/database-backed playthrough and browser fixtures cover these mechanics, but are not evidence of two real external inboxes. Observe initial usage and latency before claiming broad production capacity. Keep rollback available by disabling the public client and server flags; never reset the hosted database to roll back.

## Hosted verification and public enablement

- GitHub PR #2 passed the complete catalog validation workflow at `e60dc5095626d0a0c752702f3e08ce6786f87e36`; merged as `c29465a87125117021b8221f19b3169d42159772`. Vercel confirmed Ready for that exact main revision (deployment `bgqVUCRMCwXto7jeBVpFXxaq7Gcf`).
- Deployed API returns 401 to unsigned requests and 403 for an unapproved Origin. Real verified account reached name setup and the live leaderboard through the local review proxy. Set reversible display name Connor for the test; All games, Last 7 days, NFL filtering and refresh work. No scores submitted to the user's account.
- User explicitly approved creating/revoking a live invitation without sending it. Creation and Account → Revoke succeeded. Database confirms one profile, zero results, zero active invites and one revoked test invitation. No invitation was sent.
- Hosted rollback-only privacy/score/invitation tests passed and retained no synthetic identities or results.
- Public launch explicitly authorized. Final public-enabled frontend and analytics changes pass 12 focused browser cases and the unit suite; final deployed revision to be recorded after publication.

## Sign-in observability

Resend is the source of delivery/bounce status. Supabase Auth logs authentication. PostHog events distinguish `friends_opened`, `sign_in_code_requested`, `sign_in_code_accepted`, `sign_in_code_request_failed`, `sign_in_code_submitted`, `sign_in_failed`, `sign_in_succeeded`, `account_setup_failed`, and `account_setup_completed`. Accepted means the provider accepted the request, not proven delivery. No email, name, code, user-entered error message or invitation token is included in event properties. Invitation context is captured and removed from the URL before the analytics SDK loads. Browser tests check URL ordering, payload privacy, invalid code, rate-limited request and successful authentication followed by an API failure. Provider-delivery webhooks into PostHog are not configured; use Resend for delivery evidence.
