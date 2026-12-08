# Friends leaderboard verification matrix

Status: tests specified, **not implemented or passed** by this planning task. Implement against local Supabase first. Use the milestone IDs in [IMPLEMENTATION.md](IMPLEMENTATION.md) and record outcomes in [RESUME.md](RESUME.md).

## Test environments and fixtures

- `guest`: no account; preserves existing local gameplay.
- Accounts A/B: accepted friends. C: unrelated stranger. D: blocked in either direction. E: previously accepted, then removed. Use two separate browser contexts for A/B and two devices for A during staging.
- Local Auth users have fixture addresses in a local mail catcher, never real customer emails. Hosted staging mail tests use explicitly authorized inboxes. Production smoke tests block analytics and use designated test accounts excluded from player reports.
- Published release fixtures for each game, old/current scoring versions, a genuine zero, partial rank credit, a five-hit board, missing release, changed revision, delayed release and a launch week with fewer than four games on earlier dates.
- A mock is useful for UI states; it does not establish Auth, grants, RLS, transactions or real email delivery. Those tests need the actual local stack and isolated staging.

## Unit and server-scoring checks

| ID | Scenario | Required result |
|---|---|---|
| U01 | All current scoring paths across four games | Server/client golden vectors agree; maximum 15; 2/1/0 for opening rounds |
| U02 | Old scoring-version save | Original caps and earned result preserved; no accidental rescoring |
| U03 | Six ranking pairs: all right, adjacent swap, reversed and invalid permutations | Existing formula retained; duplicates/missing/foreign entries rejected |
| U04 | Board aliases, surnames, country names, unknown text, duplicate guesses and >5 attempts | Same accepted identities as app; no duplicate credit; invalid payload rejected or valid unknown recorded as miss |
| U05 | Client supplies 999 points, altered cap, owner ID or timestamp | Ignored/rejected; server derives score, identity and dates |
| U06 | Public content hash or revision is forged / snapshot changed | Server chooses authoritative release; stale/unknown mismatch does not enter wrong contest |
| U07 | Incomplete five-round result or null points after give-up | Incomplete rejected; terminal give-up handled as existing rules specify, not null |
| U08 | Daily and rolling seven-day totals | All-games default; dynamic denominators, distinct days and completed game counts; no average ranking |
| U09 | 0-point completion versus unplayed | Zero ranked and counted; unplayed has no rank; missing metadata has explicit error |
| U10 | Equal totals | Same rank; stable display order independent of that rank |
| U11 | Pacific midnight, DST, leap/year boundary and late/offline result | Selected timing policy applied by server; never UTC-day grouping or client backdating |
| U12 | 1–7, 8, 800-day streak; gap; today unfinished | Unlimited count; seven markers end today; previous activity survives gap; full missed day resets current only |
| U13 | Guest import repeated, revisions, malformed/out-of-range/future dates, preview saves | Deduplicated private stats; no invented dates, competition points or preview import |
| U14 | Account A → logout → B; request in flight / queued offline | No A state/identity/result is displayed, imported or submitted as B |
| U15 | Display-name HTML/control characters/very long Unicode | Escaped, bounded and accessible; no executable markup |
| U16 | Client errors, auth expiry, 401/403/409/429/5xx and retry | Explicit states; only transient failures retry; bounded queue; local play preserved |

Golden fixtures must include real source examples from each game's current formats and fixed scorer outputs, not assertions that reproduce the same formula under test. Explicitly document the limit: recomputation cannot prove a client did not omit a miss or inspect public answers.

## Database grants, RLS and transactional safety

Run SQL assertions and direct Data API/RPC tests with actual fixture sessions. An API returning 403 is insufficient if direct REST can read/write the same rows.

| ID | Caller/action | Required result |
|---|---|---|
| D01 | `anon` reads new tables, invite hashes or result details | No rows / permission denied; no anonymous directory |
| D02 | A reads A profile/results | Allowed minimal own data |
| D03 | C reads or updates A rows by known UUID | Denied even with valid authenticated JWT |
| D04 | B directly reads A transcript/imports/email/friend list | Denied; friendship does not grant private history access |
| D05 | A updates own `user_id`, score, release, validation state or friendship endpoints | Denied by column grants, policy and API validation |
| D06 | A changes display name | Only permitted column changes, ownership remains A |
| D07 | Client directly inserts/deletes a competitive score or accepted friendship | Denied; server-only transaction path required |
| D08 | Client invokes service-only RPC; role via editable user metadata is forged | Denied; metadata never grants authorization |
| D09 | New view/function/default grants/advisors | No view-based RLS bypass, exposed definer helper or PUBLIC execute leak; findings resolved/documented |
| D10 | Same result sent twice / simultaneous devices submit different totals | Exactly one immutable result; identical replay returns it, conflict cannot replace it |
| D11 | Invite redeemed concurrently by B/C | One eligible recipient succeeds; other denied; one pair, one redemption |
| D12 | Self-accept, expired/revoked/replayed invite, block either direction | Denied without token/user enumeration or relationship creation |
| D13 | Simultaneous invite creation at quota | Configured limit remains enforced transactionally |
| D14 | Duplicate/crossed connections and reversed canonical pair | Single symmetric connection; self pair rejected |
| D15 | B removed/blocked, then fresh leaderboard/invite request | No future access or reconnection without permitted explicit acceptance |
| D16 | A deleted while session token still exists | Account data and connections removed; sensitive requests denied, sessions revoked |
| D17 | Fresh database built solely from migrations | Schema/grants/indexes identical; no untracked manual dependencies |
| D18 | Migrations run against populated staging backup | Existing data preserved; constraints and queries work; unrelated tables/grants unchanged |

Test SELECT, INSERT, UPDATE and DELETE independently. Verify both `USING` and `WITH CHECK` where updates exist. Test the actual database role as well as the JWT claims. Database access for leaderboards must constrain the viewer's accepted, non-blocked friend set in the query; never fetch all scores and filter them in browser code.

## Authentication, invitation and privacy checks

| ID | Scenario | Required result |
|---|---|---|
| A01 | First email code, resend, wrong/expired/reused code | Correct lifecycle, rate limit and expiry; no account-enumeration messaging |
| A02 | Code entry on iPhone/Android | Paste, keyboard, autofill where supported and validation usable without obscuring CTA |
| A03 | Reload, session refresh, another tab signs out, revoked session | Correct auth state; no stale account UI or lost local result |
| A04 | Email or invite includes external `returnTo` / crafted origin | Same-origin allowlist; no open redirect or token forwarding |
| A05 | Invite opened by crawler/OG fetch / GET / prefetch | No acceptance, no invite consumption; generic share preview |
| A06 | Signed-out invited friend signs in and explicitly accepts | Invitation survives safely; correct inviter; no automatic acceptance |
| A07 | Invite token in URL | Captured before cleanup; absent from subsequent URLs, referrers, analytics and logs |
| A08 | New account claims browser history; second account later signs in | First claim recorded; no automatic transfer to second account |
| A09 | Sign-out then ordinary guest play | Account cloud data remains private; guest play/share works; account queue cannot submit as guest |
| A10 | Direct auth requests bypass UI controls | Auth-provider rate limits/CAPTCHA still work; client debounce is not the security boundary |
| A11 | Real staging non-team email delivery | Verified sending domain, OTP template, SPF/DKIM/DMARC and delivery/spam checks pass |
| A12 | Log/bundle/analytics inspection | No server key, JWT/code, invite plaintext, email or typed guesses in public assets or logs |

Auth keys intended to be publishable are not secrets. Check for actual secret/service-role keys, including a decoded legacy JWT's role; do not misclassify a legitimate public key. Email code length/expiry and resend UX must match the verified project configuration, not an assumed default magic-link template.

## Browser end-to-end acceptance

Run Chromium automation at 320px, 390px and desktop for changed screens, plus mobile WebKit and real iPhone/Android staging tests for keyboard/email/native sharing. Preserve existing motion and reduced-motion behavior.

| ID | Journey | Required result |
|---|---|---|
| B01 | Guest opens each game, completes, shares, reloads and reviews | Existing behavior and `/world/` share URL preserved; Auth outage does not block play |
| B02 | Finish as guest → sign in → save | One eligible competitive result or clear private-import outcome; no double counting |
| B03 | A invites B → B accepts → both finish different games | Each sees correct All-games totals; no answers or private transcript shown |
| B04 | Switch All / World / Pop / NFL / MLB and Today / Last 7 days | Selected filter, rows, ranks, denominator and played counts update together |
| B05 | Signed-in zero, partial all-games total, tied scores, unplayed friend | Correct distinct labels and ranking; no null/15 or fabricated 0 |
| B06 | Third account C and blocked D open a guessed leaderboard/result URL | No private data; error state does not expose membership |
| B07 | Remove friend, revoke invite, block/unblock, then refresh other context | Reads reflect new permissions; no stale shared cache/Realtime subscription |
| B08 | Submit offline, refresh, reconnect, switch account before retry | Result retained; retries idempotent and owner-bound; no cross-account upload |
| B09 | Complete five rounds before clicking See score | Save/sync occurs once at completion, not only after scorecard navigation |
| B10 | Repeated taps, Back, reload, share while sync pending | No duplicate results; sharing uses real local score; clear sync status |
| B11 | First user, empty friend list, one friend, 200-friend seed, long names/streak | Useful empty states; no overflow or unreadable chart/table |
| B12 | Keyboard-only and screen reader | Named controls, focus return, modal trapping, errors announced; ranks/played markers not color-only |
| B13 | Supabase unavailable, slow fetch, lost session, missing game calendar | Clear retry state; stale data labeled; no misleading rank/denominator; guest game remains usable |
| B14 | Device A finishes, device B signs in | Finished score/history/streak sync; no new competitive retry; unfinished-device-only limitation explicit |
| B15 | Pacific day changes while app/tab is open | New release selection, period/date label and denominator coherent; old results preserved |
| B16 | Re-enter through legacy `/country` and shared URLs | Permanent World redirects preserve relevant referral state without exposing invite tokens |

## Performance and capacity checks

- Seed at least 10,000 synthetic accounts and 1 million synthetic result rows locally/staging; no real player data required. Measure representative friend sets of 0,10,50,200. Inspect query plans and buffer/row counts, not merely one fast warm request.
- Initial targets to verify rather than promises: leaderboard API warm p95 under 500ms for 200 friends and seven days; cold p95 under 2s in the chosen regions; page usable under 2s on an agreed mobile network profile. Record environment and samples. If targets fail, profile before adding caches or compute.
- Load simultaneous result retries and invite redemptions; verify unique constraints and no lock/deadlock surprises. A global result-table scan for every request is a failure even if tiny fixture data runs quickly.
- Bound every list, body and date range; paginate friends/history. Test requested windows/IDs cannot cause an unbounded scan. Verify caching is private and invalidated by friendship changes.
- Record database size/egress, Auth/SMTP limits, function duration/error rates and PostHog volume. No stress test against the production project without explicit authorization and a budget.

## CI and commands

Existing regression commands, run from this checkout:

```sh
npm run test:unit
python3 scripts/publish_daily_lineups.py --check
python3 scripts/publish_pop_culture.py --check
python3 scripts/build_mlb_games.py --check
python3 scripts/audit_approved_country_editions.py
python3 scripts/audit_mlb_games.py
python3 scripts/catalog.py validate
python3 scripts/release_schedule.py check --warning-days 0
npm run test:browser
```

The existing workflow also generates ignored local Country/assist fixtures before browser tests. Retain that preparation. Do not re-research unchanged question data for an Auth/UI change. Baseline release evidence was 124 unit checks, 314 browser scenarios, four WebKit flows and green GitHub CI; it is a baseline, not evidence that the new feature passes.

During implementation, add scripts such as `test:social:unit`, `test:social:api`, `test:social:browser`, `test:secrets` only once their real tests exist. Local database tests should run through the verified CLI's `supabase test db` workflow; inspect `--help` and exact version first. Start local services with confirmed commands. A clean migration rebuild may reset **only the isolated local test database**, never the linked/hosted project.

CI should use a local database/mail catcher for required PR tests, no production credentials. Stage Auth/email/device smoke tests run separately with explicit staging configuration. Pin package/CLI/action versions and lockfiles. Avoid `latest` in production migrations and never allow a fork PR to execute with privileged hosted secrets.

## Launch and rollback gates

All are release blockers until recorded as passed or explicitly deferred with a reason and owner:

- [ ] Connected project inventory and local/staging/production boundaries verified.
- [ ] Displayed flows approved: All-games default, individual filters, invites, sign-in, sync errors and privacy.
- [ ] Product defaults settled: late submissions, invite limits, data retention/deletion.
- [ ] All applicable U/D/A/B cases implemented and passed against real local services.
- [ ] Fresh and populated-staging migrations pass; no unintended grants/drops; advisors reviewed.
- [ ] Anonymous/stranger/removed/blocked direct API tests pass; no secret in browser assets.
- [ ] Old saves, account switch, logout, cross-device finished history, retry and midnight tests pass.
- [ ] Actual external-inbox OTP delivery and iPhone/Android human journeys pass.
- [ ] Capacity targets measured; quotas/spend alerts and error monitoring configured.
- [ ] Feature-off deploy preserves guest games; feature-on staging checked; disable/rollback drill succeeds without deleting data.
- [ ] Production target/project reviewed; additive migration applied once; deployed build hash, API version and catalog version match.
- [ ] Small authorized production smoke test passes, then wider enablement; invite acceptance, sync success and return-player impact monitored.

On a usage interruption, stop at a coherent checkpoint, save the last passing command/output location and actual environment, and leave public flags off. Never mark an unrun security test green to finish a milestone.
