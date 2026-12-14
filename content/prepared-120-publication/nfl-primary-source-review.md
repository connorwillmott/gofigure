# NFL primary-source crosscheck — December 9, 2026

The final 30 NFL payloads have **753 displayed numeric claims**, including odd-out entries. Every claim now matches a frozen primary record: **711 NFL.com career/season observations and 42 explicitly attributed ESPN regular-season observations**. The final replay reports zero missing values and zero mismatches. All 21 additional first-excluded boundary requests are also source-backed.

The source author did not edit NFL payloads or the builder. `official-nfl-overrides.json` supplies source-linked observations to the Sports owner's builder. The final NFL payloads were rebuilt by that owner, then independently reopened and compared with the saved source tables. No production calendars or published files were changed by this work.

## Evidence and replay

Run `python3 scripts/crosscheck_extra_nfl_profiles.py` to replay the current payloads against the frozen career-page records and the root agent's ESPN verification files. It reopens each used NFL HTML file, checks its request receipt's SHA-256 and reparses its season tables before comparing numeric claims. ESPN raw-file hashes are checked when the root-verified records are imported; the separate athlete identity and regular-season response checks are recorded in the root's verification files.

- `sources/nfl-official-players/`: original NFL career HTML, URL/time/hash receipts, parsed profile index and season observations. Some valid NFL page shells contain no season tables; those shells are not treated as numeric evidence.
- `sources/nfl-official-crosscheck/`: official league season HTML and receipts. Only distinct pages were retained. These supplement career fields and provide league-table context.
- `sources/nfl-targets-verified.json`, `nfl-fallbacks-verified.json`, `nfl-boundaries-verified.json`: root-checked ESPN observations with separate athlete identity links and saved season/team references. The underlying responses are under `sources/nfl-espn-targets/`.
- `nfl-official-profile-crosscheck.json`: final 753-claim replay, each claim's source and proof path, plus provider/identity limitations.
- `nfl-boundary-source-replay.json`: all 21 requested first-excluded observations with primary proof.
- `nfl-source-corrections-initial.json`: the 22 discrepancies found before the full correction pass; this preserves the original imported value and replacement source value.
- `official-nfl-overrides.json`: canonical player-ID observations, with exact source URLs and explicit team scopes where required.

The earlier `nfl-official-crosscheck.json` is an exploratory league-table scan, superseded by the complete career/ESPN replay. Its initially unresolved fields are not remaining failures of the final payloads.

## Corrections and definitions

The import contained real numeric differences. Examples include Stafford's 2011 passing yards (5,091 to the NFL's 5,038), Rodgers' 2011 passing yards (4,636 to 4,643), Adrian Peterson's 2008 rushing yards (1,757 to 1,760), and Calvin Johnson's 2011 receptions (97 to 96). Four receiving-target corrections came from ESPN because the NFL career tables do not expose targets. Earlier official sack-leader corrections were handled by the Sports owner and remain separate source observations.

Franchise rounds use the explicitly printed team stint. Percy Harvin's 2014 career page prints 22 Seattle receptions and 29 Jets receptions: 22 is correct for the Seahawks board; 51 is correct only for an NFL-wide season total. The exporter preserves both scopes, and the builder rejects full-season corrections for traded players unless the matching team-specific observation is supplied.

Official profile slugs are taken from NFL player-table links where available. Distinct profile candidates are preserved for same-name players; season/statistical fingerprints resolve the one ambiguous Michael Pittman mapping. Raw HTML and all candidate results remain available for inspection. This does not assign a namesake's statistics merely because the display names match.

## Limits

This pass verifies all displayed numbers and the requested cutoff controls. It does not independently certify every lower-ranked, undisplayed number in the original season CSVs. Positional identities, club membership, complete-board sorting, tie boundaries, scoring and variety have a separate Sports-owner audit. ESPN-backed observations retain ESPN attribution; they are not described as NFL career-page verification.

The source pass does not certify player enjoyment or the current UI. The root agent handles the shared phone/desktop playthroughs after content is stable. No approval or deployment is implied by this source review.
