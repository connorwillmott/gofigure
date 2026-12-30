# Thirty more days per game

Thirty editions per category, each with two choices, one odd one out, one ranking and a five-guess board. All dates are Pacific. The schedule preserves the existing 416 assignments and all previously approved games. Game IDs are stable identifiers, not dates or titles.

## What changed during review

- The first editorial pass revised 600 rounds across 173 editions. That included 37 different final answer sets. The 180 resulting boards have distinct answer sets.
- The release pass checked the five rows in each odd-one-out result as a comparison. All writers now have a book, all trail landmarks have a state, and the Southeast Asian sites each have a country. The pen name explanation is separate from the book list. Blood vessels now show oxygen level, and the sea animals show how they breathe.
- Rewrote all 150 Pop Culture detail panels. They now give context such as which movies the clues refer to, how far apart two films finished, or why a chart covers only part of a film’s theatrical run. The 2019 distributor chart puts Dumbo at $114,766,307 and Maleficent at $113,294,737. Source figures are in the archived The Numbers extract for POP-93025, round one.
- Made open-ended final boards answerable from the clues. The caffeine board asks for six specific sources and explains that other plants qualify in nature. The other boards include a defined set, ranked cutoff, or clues that identify the intended answers. The France board uses its actual eight neighbors and the geographic reference year.
- Added context on what sports statistics count, how single-game marks differ from totals, and what the figures mean in World. Preserved score rules and the full sports pickers.
- Spread out World Cup, farm, pet and theme-park topics. Placed the halftime edition on February 14 and lined up the named NFL weekday themes with their days of the week where possible.

## Reproducing the release

The schedule and game checksums are in [release.json](../release.json). The compressed game archive contains the exact public files. The source manifest maps each of the 900 question keys to its SHA-256 version. Decompress library/evidence.json.gz to read the JSON object keyed by version. Each value is the original UTF-8 evidence record for that version. These are evidence extracts, not full copies of websites.

Run from the repo root.

- Run `node content/weekly/2026-12-29/review/score.cjs` to check the server scorer, aliases, decoys and all 24 permutations per ranking.
- Serve the local dated calendars with `PORT=4371 node content/curated-2026-12-20-publication/server.cjs`. Run `PORT=4371 GF60_MODE=correct GF60_LABEL=final30 node content/weekly/2026-12-29/review/run.cjs` and repeat using `mixed`. Each execution plays both widths. To test motion, set `GF60_MOTION=1`, label `boundary30`, and set `GF60_KEYS` to the comma-separated IDs of the first and last editions per category. Reports are written under the shared harness folder, separate from the admitted receipts.
- Run `python3 scripts/curated_publication.py --check` to verify schedules, payloads, search dictionaries, sources, and dated browser results. Run `python3 scripts/release_schedule.py check --warning-days 0` for current availability.
