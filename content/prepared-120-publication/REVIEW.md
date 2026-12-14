# Prepared 120 publication review

Reviewed December 13, 2026. **80 selected; 40 held.** These come from the existing batch of 30 drafts per game.

| Game | Added | First new day | Through |
|---|---:|---|---|
| World | 14 | 2026-12-19 | 2027-01-01 |
| Pop Culture | 11 | 2026-12-19 | 2026-12-29 |
| NFL | 26 | 2027-01-08 | 2027-02-02 |
| MLB | 29 | 2027-01-05 | 2027-02-02 |

The existing 116 dated game payloads, their dates and the current app remain unchanged. New games append to each calendar and release at Pacific midnight. History and Nature & Science are outside this older batch and retain their December 14–18 launch calendar.

## Why 40 were held

World holds 16 for repeated data, unclear geography, technical wording or weak themes. Pop holds 19 for repeated TV chronology, arbitrary album cutoffs, minor-character boards or unhelpful memory tests. Sports holds five for flat comparisons, an overexposed board or an obscure final board. Per-edition reasons are in the three current-review reports.

All exact repeated numeric datasets were excluded from the selected 80. Some retained World questions reuse individual facts within a different cohort or task; those decisions are explicit in world-current-review.json.

## Review and verification

- Read all 600 active rounds against the current flow and saved evidence. Prefer everyday concepts, useful clues, distinguishable choices and complete final boards. Edits cover supported metadata, picker alternatives, canonical aliases and two whole-question swaps.
- Played all 120 drafts on phone and desktop through the current UI: 240 passes.
- Played all 80 selected games through their actual future daily routes on phone and desktop: 160 passes, including browser/server hashes, server scores, saved progress, review and share URLs. Another 32 give-up and mixed-result cases passed.
- Full regression covered 565 scenarios. Two short-animation timing assertions raced under load; corrected event-based checks passed all 12 motion cases. No animation or runtime changes.
- 245 Node unit checks, publication mutation tests, source replays, source-catalog validation and deterministic publishers passed. Permanent CI protects published content and the planned release prefix while allowing future UI work and later calendar additions.
- Original fact checks are carried forward from checksum-matching frozen December 9 evidence. This pass is not a fresh web check of every source or measured player enjoyment.

## Review locally

Run `python3 scripts/build_prepared_120_review.py`, then `python3 tools/static-server.py --port 4252`. Open http://127.0.0.1:4252/prepared-review/. Selected games show their release dates; held games show the reason. This local-only view does not write account scores and is excluded from deployment.

Run `python3 scripts/audit_prepared_120_publication.py` for the permanent content gate; use `--release-lock` only for this release’s full preservation check. See FINAL-VALIDATION.json for browser receipts and source checks.

## Selected calendar

### World

| Pacific date | Edition | Theme |
|---|---|---|
| 2026-12-19 | RUNWAY-extra-011 | Getting Online, 1995 |
| 2026-12-20 | RUNWAY-extra-015 | An African Road Trip |
| 2026-12-21 | RUNWAY-extra-010 | The Mediterranean Menu |
| 2026-12-22 | RUNWAY-extra-024 | The Americas in 1995 |
| 2026-12-23 | RUNWAY-extra-008 | Northern Skies |
| 2026-12-24 | RUNWAY-extra-004 | South American Summer |
| 2026-12-25 | RUNWAY-extra-030 | A Grown-Up World |
| 2026-12-26 | RUNWAY-extra-020 | From Trees to Tables |
| 2026-12-27 | RUNWAY-extra-016 | The World in 2010 |
| 2026-12-28 | RUNWAY-extra-021 | Electric Evenings |
| 2026-12-29 | RUNWAY-extra-009 | The World in 1970 |
| 2026-12-30 | RUNWAY-extra-005 | A Day at the Beach |
| 2026-12-31 | RUNWAY-extra-027 | Wild Spaces of Africa |
| 2027-01-01 | RUNWAY-extra-002 | The World in 1980 |

### Pop Culture

| Pacific date | Edition | Theme |
|---|---|---|
| 2026-12-19 | POP-035 | Jurassic Park · Welcome to the Park |
| 2026-12-20 | POP-036 | Batman · The Dark Knight |
| 2026-12-21 | POP-049 | Bruno Mars |
| 2026-12-22 | POP-045 | James Bond · Skyfall |
| 2026-12-23 | POP-048 | The Hunger Games · The First Arena |
| 2026-12-24 | POP-060 | The Muppets · A Christmas Carol |
| 2026-12-25 | POP-052 | Lady Gaga |
| 2026-12-26 | POP-051 | Pirates · The Black Pearl |
| 2026-12-27 | POP-064 | Mamma Mia! · At the Movies |
| 2026-12-28 | POP-057 | Back to the Future · Hill Valley |
| 2026-12-29 | POP-063 | Rocky and Creed · In Your Corner |

### NFL

| Pacific date | Edition | Theme |
|---|---|---|
| 2027-01-08 | NFL-043 | The 2011 season |
| 2027-01-09 | NFL-050 | 2013 season · Broncos |
| 2027-01-10 | NFL-049 | The 2006 season |
| 2027-01-11 | NFL-048 | 2021 season · Bengals |
| 2027-01-12 | NFL-055 | The 2003 season |
| 2027-01-13 | NFL-070 | 2015 season · Jets |
| 2027-01-14 | NFL-046 | 2014 season · Seahawks |
| 2027-01-15 | NFL-045 | The 2009 season |
| 2027-01-16 | NFL-044 | 2018 season · Saints |
| 2027-01-17 | NFL-059 | The 2005 season |
| 2027-01-18 | NFL-064 | 2016 season · Falcons |
| 2027-01-19 | NFL-057 | The 2010 season |
| 2027-01-20 | NFL-056 | 2019 season · Titans |
| 2027-01-21 | NFL-061 | The 2000 season |
| 2027-01-22 | NFL-042 | 2017 season · Steelers |
| 2027-01-23 | NFL-065 | The 2001 season |
| 2027-01-24 | NFL-058 | 2011 season · Giants |
| 2027-01-25 | NFL-051 | The 2012 season |
| 2027-01-26 | NFL-062 | 2016 season · Raiders |
| 2027-01-27 | NFL-053 | The 2008 season |
| 2027-01-28 | NFL-068 | 2015 season · Panthers |
| 2027-01-29 | NFL-069 | The 2019 season |
| 2027-01-30 | NFL-052 | 2017 season · Vikings |
| 2027-01-31 | NFL-063 | The 2002 season |
| 2027-02-01 | NFL-047 | The 2015 season |
| 2027-02-02 | NFL-067 | The 2014 season |

### MLB

| Pacific date | Edition | Theme |
|---|---|---|
| 2027-01-05 | MLB-032 | The 2010 season |
| 2027-01-06 | MLB-041 | 2015 season · Blue Jays |
| 2027-01-07 | MLB-046 | The 1992 season |
| 2027-01-08 | MLB-033 | 2011 season · Cardinals |
| 2027-01-09 | MLB-040 | The 2000 season |
| 2027-01-10 | MLB-043 | 2018 season · Brewers |
| 2027-01-11 | MLB-056 | The 1985 season |
| 2027-01-12 | MLB-049 | 2001 season · Mariners |
| 2027-01-13 | MLB-038 | The 2013 season |
| 2027-01-14 | MLB-035 | 2006 season · Mets |
| 2027-01-15 | MLB-044 | The 2003 season |
| 2027-01-16 | MLB-047 | 2019 season · Nationals |
| 2027-01-17 | MLB-054 | The 1988 season |
| 2027-01-18 | MLB-051 | 2007 season · Rockies |
| 2027-01-19 | MLB-036 | The 1997 season |
| 2027-01-20 | MLB-059 | 2008 season · Rays |
| 2027-01-21 | MLB-048 | The 2006 season |
| 2027-01-22 | MLB-037 | 2002 season · Angels |
| 2027-01-23 | MLB-058 | The 1987 season |
| 2027-01-24 | MLB-045 | 2019 season · Twins |
| 2027-01-25 | MLB-042 | The 1996 season |
| 2027-01-26 | MLB-055 | 2002 season · Athletics |
| 2027-01-27 | MLB-060 | The 1994 season |
| 2027-01-28 | MLB-053 | 2001 season · Diamondbacks |
| 2027-01-29 | MLB-034 | The 2007 season |
| 2027-01-30 | MLB-057 | 2013 season · Pirates |
| 2027-01-31 | MLB-050 | The 1991 season |
| 2027-02-01 | MLB-039 | 2012 season · Tigers |
| 2027-02-02 | MLB-052 | The 1999 season |

