# Friends leaderboard handoff

Updated December 7, 2026. Planning complete; initial calculation helper and local prototype started.

## Cloud handoff

Repository: https://github.com/connorwillmott/gofigure
Branch: `feature/friends-leaderboard`
Entry file from repository root: `docs/friends/RESUME.md`. The `work/friends-leaderboard` path below is a Mac checkout location, NOT a Git branch or a path inside the GitHub repository. Cloud sessions should check out this branch (or read its files using GitHub tools), then use repository-relative paths. Do not look for these new files on main.

The user's Cloud chat successfully accessed Supabase and reported zero visible projects. Verify intended account/organization and project visibility before creating anything; an empty list is not proof the user has no project elsewhere. This Mac session still has no Supabase database tools.

Vercel automatic deployment is explicitly disabled for this feature branch. Do not remove that guard, merge into main, or deploy without authorization.

## First action next session

1. Read this file, [IMPLEMENTATION.md](IMPLEMENTATION.md) and [TEST-MATRIX.md](TEST-MATRIX.md), plus the Supabase skills. Check git status before edits.
2. Work in `/Users/connorwillmott/Documents/Codex/2026-11-28/continue-building-my-game-go-figure-2/work/friends-leaderboard`, branch `feature/friends-leaderboard`, based on production `e8732da8b338ec9e4d67f259df02946a2a51ec0c`. Fetch latest main before implementation and reconcile approved changes; do not overwrite unrelated work.
3. Discover Supabase tools again. In the planning session, no Supabase MCP tools appeared in ALL_TOOLS despite the user connecting the integration. Do not assume the project is empty or authenticated, create a replacement project, read broad credential files, or ask for a service key in chat. If tools are available, inventory projects and non-secret settings read-only; select the user's intended project, asking only if actually ambiguous.
4. Record actual project refs, tier/region, schema inventory, exposed schemas, grants/RLS, enabled Auth methods, SMTP readiness and installed CLI/version. This inventory is pending. Never output secrets or customer rows.
5. Start M1's local click-through while hosted setup is unresolved. M2 uses an isolated local database; public rollout waits for all release gates and explicit deployment authorization.

## Settled requirements

- Shared Friends feature and optional verified-email code sign-in. Guests keep playing.
- Default **All games + Today**; order All games, World, Pop Culture, NFL, MLB.
- Total points across games, not a per-game-only leaderboard. Four games currently total 60; derive actual daily/weekly possible points from published releases.
- Last 7 days is rolling Pacific time, not Monday–Sunday. Ties share rank; unplayed is not a zero score.
- Direct accepted friends only. Explicit invite acceptance, remove/block, no public directory or email exposure.
- Cloud sync finished scores/streaks/history; private legacy imports do not retroactively create competitive results or invent dates.
- Use the current Arcade visual identity, shared code and routes; `/world/` and legacy redirects remain intact.

## Important implementation choices still proposed

- Supabase Auth + Postgres; small Vercel server APIs; retain static app.
- Recompute sanitized results server-side, first accepted result immutable, transactional invite redemption.
- Single-use seven-day invites, configurable 200 friends / 10 active invitations per account; these are suggested launch defaults, not user-approved immutable rules.
- Decide the late/offline/midnight competitive deadline before release. Current proposal excludes late historical submissions from competition and retains them privately; any grace period needs trusted start evidence.
- Configure production SMTP and decide transcript/import retention/deletion policies. User previously accepted planning around Free development and Pro from $25/month plus mail, but no purchase/upgrade was authorized or performed.

## Progress and checks

| Item | Status | Evidence |
|---|---|---|
| Existing app/scoring/history/deployment inspected | Complete | Production checkout, shared modules and existing test workflow read |
| Current docs/changelog and Supabase skills reviewed | Complete | Sources linked in IMPLEMENTATION.md, including CLI v3/config changes |
| Architecture, constraints, safety and rollback plan | Complete | IMPLEMENTATION.md |
| Test design | Complete | TEST-MATRIX.md; execution pending |
| Supabase connection/project inventory | Pending | Tools unavailable in planning session |
| M1 interactive UI | Pending | Static visual reference exists only; no working Auth/UI flow |
| M2–M7 schema, Auth, scoring, friends, staging, release | Pending | No code, migrations, project changes or deployment |

Static design reference: parent chat `outputs/friends-leaderboard-proposal.html`; default updated to All games, with a prior World-only screenshot. Recapture before reviewing the updated visual. Copy into a local-only prototype during M1, not into production as if functional.

The separate content batch lives in `work/motion-audit` on `feature/thirty-day-runway` and is not deployed. Production release checkout is `work/daily-habit-release`; it is separate. Do not merge either branch wholesale to start this feature.

The prior UI release's GitHub run https://github.com/connorwillmott/gofigure/actions/runs/47911577086 completed successfully. Its test counts are historical baseline evidence, not new-feature passes.

## Checkpoint format for every implementation session

Append: date, milestone, branch/commit, actual environment/project, changed files/migrations, exact tests run and results, artifact/log paths, deployment/flags state, blockers and the single next step. Store no credentials. Mark tests not run explicitly. Commit coherent local work before a usage interruption; leave hosted mutations and deployment off unless the user has authorized them.

## Safety boundary

The current user request authorized a detailed plan and test/safety design. It did not authorize creating a billable project, changing a connected schema/Auth configuration, sending emails/invitations, or publishing this feature. Prepare implementation locally; present concrete staged results before any new approval that is actually needed. Never reset, migrate or seed a database until its environment has been positively verified.

## Scheduled kickoff

User requested December 7, 2026 at 5:00 p.m. America/Los_Angeles (December 8 at 01:00 UTC). An anchored one-time scheduling card was rendered with automation_update suggested_create. Activation is pending confirmation in the app; no automation ID was returned. Do not assume it is active until that card is confirmed. The prompt points to this checkout and these plans, limits work to local development/testing, requires checkpointing, and deletes the one-time automation after processing.

## Development started
- Added lib/leaderboard.js with combined/per-game/window aggregation, dynamic denominators, zero/unplayed distinction, shared ranks and duplicate/invalid-result rejection. Three focused unit tests pass. This helper assumes the server supplies an authorized friend set; it is not an authorization boundary.
- tools/friends-preview contains a local-only interactive filter prototype with sample data. Auth/invitation controls are not implemented; browser validation is pending. No production files or hosted database changed. Supabase tools and local supabase/docker binaries remain unavailable in this session.
- Next: inspect prototype in browser, finish sign-in/invite/error states, then establish local Supabase tooling for M2.
