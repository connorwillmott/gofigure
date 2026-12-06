# MLB daily games

Thirty games, one at each Pacific midnight. Play the current game at `/mlb/`. Locally, use `/mlb/?review=1&day=1` (through 30); public edition overrides are disabled.

## Sources and rebuilding

`observations/` preserves raw source field values in compressed JSON, with the complete query URLs and original response digests. `sources.json` records retrieval time and official season dates. `player-names.json` sources accepted common nicknames. `qualification-checks/` keeps separate MLB qualified-leader responses for the average boards. `live-verification.json` records a fresh replay of all 74 core queries. Source content belongs to MLB Advanced Media; the API response copyright/terms link is preserved.

Build/check: `python3 scripts/build_mlb_games.py [--check]`. Independent replay: `python3 scripts/audit_mlb_games.py`. Fresh official verification: `python3 scripts/verify_mlb_live.py` (network required; leaves published games unchanged). Release dates are fixed; adding or editing future games must preserve already-published payloads. See `editorial-review.md` for the question-by-question judgments.

## Queue

- 2026-12-06: MLB-001 — The 2026 season
- 2026-12-07: MLB-002 — Red Sox, 2004
- 2026-12-08: MLB-003 — The summer of 2001
- 2026-12-09: MLB-004 — The 2024 season
- 2026-12-10: MLB-005 — Cubs, 2016
- 2026-12-11: MLB-006 — Back to 1990
- 2026-12-12: MLB-007 — The 2022 season
- 2026-12-13: MLB-008 — Yankees, 2009
- 2026-12-14: MLB-009 — Back to 1995
- 2026-12-15: MLB-010 — The 2018 season
- 2026-12-16: MLB-011 — Dodgers, 2020
- 2026-12-17: MLB-012 — The summer of 1998
- 2026-12-18: MLB-013 — The 2025 season
- 2026-12-19: MLB-014 — Braves, 2021
- 2026-12-20: MLB-015 — Astros, 2017
- 2026-12-21: MLB-016 — The 2023 season
- 2026-12-22: MLB-017 — Giants, 2014
- 2026-12-23: MLB-018 — Back to 1993
- 2026-12-24: MLB-019 — The 2016 season
- 2026-12-25: MLB-020 — Royals, 2015
- 2026-12-26: MLB-021 — Back to 2002
- 2026-12-27: MLB-022 — The 2019 season
- 2026-12-28: MLB-023 — Phillies, 2008
- 2026-12-29: MLB-024 — Back to 1984
- 2026-12-30: MLB-025 — The 2021 season
- 2026-12-31: MLB-026 — Rangers, 2023
- 2027-01-01: MLB-027 — Back to 1989
- 2027-01-02: MLB-028 — White Sox, 2005
- 2027-01-03: MLB-029 — The 2017 season
- 2027-01-04: MLB-030 — Back to 1986

## Season-specific team logos

`player-teams.json` links each shown player to their regular-season club(s) by MLB ID, year and stat group. Multi-club seasons are checked against official year-by-year splits; club-scoped questions retain only the selected club. `team-logo-sources.json` records the official historical/current asset URLs and hashes; repeated SVGs are deduplicated. Refresh explicitly with `scripts/fetch_mlb_player_teams.py` and then `scripts/fetch_mlb_team_logos.py`. Hidden board slots have no logos; found and revealed names do.
