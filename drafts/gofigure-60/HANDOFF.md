# Go Figure — 60 Draft Editions Handoff

Draft batch of new Go Figure content for review and integration via the Codex workflow. Everything in this folder is new; no existing repo content was touched.

## What's here

60 draft editions across six games, 300 questions total (10 editions x 5 questions per game), self-reviewed per the editorial instructions:

| Game | JSON (live schema shape) | Readable copy |
|---|---|---|
| NFL | nfl-10.json | nfl-10.md |
| MLB | mlb-10.json | mlb-10.md |
| World | world-10.json | world-10.md |
| Nature | nature-10.json | nature-10.md |
| History | history-10.json | history-10.md |
| Pop | pop-10.json | pop-10.md |

Each `<game>-10.json` holds 10 editions in the live schema shape (edition id, theme, questions with type/prompt/options/rows/answer/reveal detail, plus per-question source and attribution). Each `<game>-10.md` is the same content in readable form for quick editorial review.

## Verified

- Every question's facts were checked, with the source URL pinned on the question itself (`source` / `attribution` fields).
- No board leaks: the reveal answer is never guessable from the displayed rows before the round resolves.
- Clean cuts: each option set has a single defensible answer under the stated measure and year.

## Not done (left for your pipeline)

- Repo validators have not been run against these files.
- No UI play-test yet, on phone or desktop.
- `sourceKeys` / `sourceVersions` hashes are not computed or attached.
- Files are not placed in each game's real content path; they all live here under `drafts/gofigure-60/` for now.
- Release queue not updated: none of these are appended after the existing scheduled days.

## Known flags

- History, Nature and Pop items lean on single-source Wikipedia-family references for some facts.
- Nature day 10 is country-data-flavored (World-style); flagged during review, happy to swap it out.
- The Volcanoes board has 3 obscure answers; may play hard.
- No visibility into queued days beyond the public schedules, so theme or fact collisions with upcoming published days can't be ruled out.
- NFL/MLB sports data is single-source: nflverse (NFL) and the MLB Stats API (MLB).
- Note: the default branch may only hold the old World format. All new files are kept inside `drafts/gofigure-60/` regardless, so nothing depends on the current content layout.
