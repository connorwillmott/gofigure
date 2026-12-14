# Final sports source and editorial review — December 9, 2026

All 60 sports drafts and 300 rounds received an independent player-POV inspection. Source/editorial work is complete. Current shared UI phone/desktop playtests and the MLB logo/catalog metadata layer remain separate root-owned checks; this report does not certify those.

## NFL board freshness

Eight league-wide boards now ask for genuinely different positional or defensive leader cohorts. Among these eight, no pair shares more than one answer. Fifteen club-board intents/cohorts remain preserved, with proven numerical corrections where necessary.

| Edition | Final complete board |
|---|---|
| NFL-041 | 2007 tight ends, receiving yards |
| NFL-043 | 2011 quarterbacks, passing yards |
| NFL-045 | 2009 quarterbacks, rushing yards |
| NFL-047 | 2015 running backs, receptions |
| NFL-049 | 2006 defensive sacks |
| NFL-053 | 2008 running backs, receiving yards |
| NFL-055 | 2003 quarterbacks, completed passes |
| NFL-057 | 2010 defensive sacks, nine players including cutoff ties |

These retain familiar stars and complete contiguous top-seven-to-ten cohorts. Both defensive boards have distinct answer sets, as do the two receiving-back boards. Earlier samples/rank measures were adjusted where needed to keep the finish from being disclosed. Public club captions use names such as Steelers and Raiders; canonical PIT/LV codes remain internal scope identifiers.

## Editorial improvements

NFL samples now use stable recognizable player identities, excluding the Bears Adrian Peterson and the other Steve Smith when familiar spelling would suggest the wrong star. MLB recognition requires a meaningful batting/pitching season as well as familiar spelling, preventing the other Pedro Martinez and the pitcher Jose Bautista from being mistaken for better-known names.

NFL comparisons avoid injury cameos and near-zero rankings, and older Cordarrelle Patterson seasons are excluded from RB MC samples. Club openings use a recognizable productive club anchor. MLB Cardinals, Blue Jays, Brewers, Rockies and Rays openings have manually selected stars. Pitcher MC samples compare appropriate roles and distinct real measures. Integer sack MC samples avoid an automatic half-sack decimal giveaway. The two unsupported quarterback-hit MC answers were replaced with rushing-touchdown comparisons.

Exact repeated 2013 saves samples were diversified. Related-year ranking cohorts avoid excessive shared names. These are editorial judgments about recognizable clues and fair distinctions; selection scores are not a certification of enjoyment.

## NFL primary-source check

Frozen nflverse replay initially exposed genuine differences from official totals; replaying a CSV alone did not establish correctness. These were corrected through the separately saved primary-source crosscheck.

All 753 displayed NFL values now match frozen primary evidence: 711 NFL.com career/season observations and 42 ESPN observations. There are zero mismatches and zero missing displayed claims. The original 22 numerical corrections are preserved in `nfl-source-corrections-initial.json`. All 21 additionally requested first-excluded board observations were verified, supplementing already available boundary evidence.

ESPN fallback is explicit in question attribution and per-observation URLs. NFL career pages omit receiving targets and some older profiles expose no usable table; the report does not label these ESPN facts NFL-verified. Franchise claims use exact printed team stints. Percy Harvin's 2014 Seattle catches remain 22, rather than the combined Seattle/New York season total 51.

Official corrections are applied after editorial sample selection so a one-yard correction does not reroll the players. Corrected values are re-sorted, board cutoffs/ties are regenerated, and every displayed player and first-excluded boundary requires a primary proof. Original CSV bytes remain unchanged. `nfl_official_overrides.py` implements scoped corrections; explicit club values take precedence over aggregate values, and generic whole-season values cannot overwrite traded-player club stats.

## Reproducible checks

`python3 scripts/audit_extra_sports.py` independently reconstructs raw values, applies frozen primary corrections, and validates all 60 games / 300 rounds / 1,490 displayed values. It verifies complete top-seven-to-ten boards, correct competition ranks, all cutoff ties, no more than three earlier board answers, explicit seasons, round order, distinct MC alternatives, unique ranking/comparison values, and no exact unordered row/metric/year repeats against saved sports past/queued library usage or within the new 60.

The MLB source replay reconstructs 64 new official API responses, including raw SHA-256 and team IDs, and matches 14 reused official queries to their frozen archive. All 33 NFL CSV receipts and all 11 complete weekly seasons pass, with 256 or 272 regular-season games as appropriate. Blank opponent metadata is omitted only from the coverage count, never from player totals.

A clean temporary-directory NFL-only rebuild reproduces the final 30 NFL payloads exactly. The original 60-game rebuild receipt is retained separately in `sports-rebuild.json`; its MLB portion predates the root's verified metadata layer. No MLB rebuild was performed during the final NFL revision. Python compilation passes for the changed scripts.

The final per-round inventory and payload hashes are in `sports-review.json`; machine checks are in `sports-audit.json`; primary NFL checks are in `nfl-official-profile-crosscheck.json` and `nfl-boundary-source-replay.json`.

## Definitions and remaining limits

NFL identity/position cohorts are frozen nflverse REG rows; club cohorts aggregate REG weekly rows. Public yards lost to sacks use the absolute value of negative raw sack yardage. Scrimmage yards add rushing and receiving yards. The complete raw source is retained, but this review does not claim every unused CSV observation was independently official-verified. Historical fields with known coverage problems are not silently accepted as proven zero.

MLB uses official Stats API regular-season requests with `playerPool=ALL`; club queries use `teamId` and exclude production elsewhere. ERA comparisons require 162 innings. The 1994 questions use counts and disclose the shortened season. Complete counting-stat cohorts can include pitchers who batted.

The root separately handles MLB season-team logos, nickname aliases and normalized picker identity collisions. The independent scan found 17 MLB catalogs with same-normalized-name groups that represent distinct source IDs, not mere accent variants; no normalized NFL catalog duplicates or missing board names were found. The metadata layer must preserve that distinction while accepting the intended board name.

All eight revised NFL boards and final MC/ranking samples have been inspected from player-facing names, values and alternatives. Actual audience enjoyment, phone/desktop interaction, source panels and typed-answer acceptance still depend on the root's current UI playthroughs and later player feedback. No calendars, published payloads, library manifest/index or deployment were changed by this reviewer.

## Final receiving-yard distractor polish

Seven MC rounds (041R2,046R2,052R1,058R1,064R2,068R2,070R1) now use Carries instead of Yards after the catch. This deterministic patch runs after selection and source corrections: every chosen player, correct figure and row order is unchanged. Stale YAC alternative arrays were removed. Carries arrays are retained only where all four values have pinned primary proofs; otherwise no replacement numeric array is invented. The dedicated structural/source audit checks all seven changes. Per-round notes and final payload hashes were refreshed. NFL041R2 retains its tightly grouped correct figures; no sample reselection was performed.

All seven revised MCs have complete four-player Carries proofs (28 alternative values total); the optional-array omission path was not needed in the final payloads.
