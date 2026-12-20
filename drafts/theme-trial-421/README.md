# Go Figure — 421-game review handoff

**Drafts for review, not approved or scheduled.** This is the same 421-game collection as the local preview, exported without losing any questions, answers, input aliases or reveal explanations.

| Category | Games |
|---|---:|
| World | 60 |
| Pop Culture | 60 |
| History | 60 |
| Nature & Science | 60 |
| NFL | 102 |
| MLB | 79 |

Start with **[the game index](INDEX.md)**. Each game links to a readable question sheet with all five rounds, choices, correct answers, ranking values, board answers, research links and a **Reveal / extra info** section after every round. For example, [Pop Culture 02, round 2](questions/pop/pop02.md) retains the explanation about a huge ensemble and visual-effects effort helping the film win all 11 nominations. All **2,105 rounds have their full `detail` text**, including the additional explanatory facts.

## Files for another agent

- `questions/`: one readable Markdown sheet per game, with answers and full extra info. These are generated review views; edit source JSON instead.
- `games/`: one JSON payload per game. All original round fields are preserved. To avoid repeating thousands of player names in every file, sports payloads use `$reviewCatalog` plus game-specific additions; `catalogs/` contains the exact shared names/aliases. `tools/build_preview.py` reconstructs the full payloads.
- `review/reveals.json`: a separate, complete index of every round's reveal text, distinct comparison explanation, context and ranking title. The hashes in manifest.json verify this text along with each full payload.
- `review/BRIEF.md`: the owner's approved scope and requested themes. Both sports team windows include 2016 deliberately.
- `review/REVIEW.md`: work completed, original validation results, editorial watch points and limitations. It describes the local trial before this GitHub handoff; its no-publication status still applies.
- `review/review.json`, `changes.json`, `world-proof.json`, `sports-proof.json`, `sports-checks.json` and `sports-plan.json`: decisions, actual values, cutoffs and the requested sports coverage.
- `review/*.log` and `every.json`: original isolated browser, matcher, scoring and source-check evidence. Technical tests do not establish that every question is correct or enjoyable.
- `sources/`: original public source URLs, per-round research links, frozen-file checksums and calculated evidence. The 45.9 MB raw-source cache is retained locally rather than included in this branch. No raw-cache transfer is required to review the games, explanations or playable preview. This does not claim that all World and narrative research pages were archived.
- `runtime/`: captured shared renderer, styles, preview shell and compressed previous 360-game collection for Previous/Revised comparisons. No real users' browser notes or scores are in this handoff.
- `screenshots/`: examples from the actual trial UI, including phone and desktop views. Desktop touch emulation is not native iPhone verification.
- `skill/gofigure-content/`: the sourcing and editorial rules used for the trial.

## Open the actual playable preview

From the repository root, with Python 3.12 or newer:

```sh
cd drafts/theme-trial-421
python3 tools/validate.py
python3 tools/build_preview.py --serve --port 47421
```

Open <http://127.0.0.1:47421/>. Choose **Start here** for eight examples or **All games** for all 421. Play runs the captured shared game UI; Try round 5 jumps directly to the final. Previous is available for the original 360 IDs. Feedback is browser-local; export it before moving devices. The isolated preview blocks external requests and does not submit scores or analytics. Stop the server with Ctrl-C.

The original preview's full-file checksum is recorded in manifest.json. This split-file export verifies semantic equality of all 421 full payloads and every reveal; reassembling changes JSON object key order, so the assembled HTML is not claimed to have the same full-file checksum. `.preview/` is generated and ignored by Git.

## Repeat the technical checks

Install the repository's pinned Node dependencies from its root with `npm ci`. Then, from this directory:

```sh
python3 tools/build_preview.py
node tools/grade.cjs
node tools/match.cjs
node tools/every.cjs
node tools/full.cjs '^(country38|pop02|nature31|nfl102|mlb79)$'
```

The browser scripts default to system Chrome. To use Playwright's Chromium, install it with `npx playwright install chromium` from the repository root, then run the browser commands with `GF421_BROWSER=chromium`. Scripts block external requests; generated outputs stay under `.preview/`. `every.cjs` checks all 421 mobile games. `full.cjs` accepts a game-ID regex and an optional viewport width. The scoring script uses the repository scorer; the browser and matching scripts use the captured renderer. Changes to production scoring after this handoff could expose differences worth reviewing rather than silently fixing.

The original frozen sports cache remains local; see `sources/local-cache.json`. The branch includes the research URLs, snapshot checksums and all calculated round evidence. If that optional cache is supplied separately, verify it with:

```sh
python3 tools/verify_sources.py --sources /path/to/frozen/sources
```

No publishing script is invoked by any of these commands. Reconstructing this preview does not rerun the original sourcing workbench or fetch changing live data.

## Review request

Review all five rounds and their reveals together: theme congruence; clear standalone wording; useful clues without giving the answer away; plausible alternatives; real grouping in round 3; worthwhile ranking decisions; bounded, easily named finals; reasonable aliases; current data or explicit historical cutoffs; and repetition across the batch. Preserve strong material. Recommend concrete edits by game ID and round, with sources and confidence. Do not treat prior self-review labels as independent approval.

The branch starts from main `457e8510d6b54bb7b3a16e40c1b1c439e2aa5f38`. The captured trial renderer came from the earlier local review context at `7c9fd340ef0051b5791e3a908a5b59494269ffab` and includes the trial's preview-specific patches. Production game files, calendars and runtime assets are unchanged. The only file outside this handoff directory is `vercel.json`, which disables automatic deployments for **this exact review branch only**. No merge or deployment is authorized.
