# Review-only content handoff

- Read README.md, review/BRIEF.md, review/REVIEW.md and skill/gofigure-content/SKILL.md first.
- This directory contains 421 unscheduled drafts. Nothing here is approved for publication. Do not deploy, modify calendars, publish payloads, send invitations/emails, or write real scores, account data or analytics without separate owner authorization.
- The owner specifically requires the full reveal / extra info. Read each round's `detail`, distinct `comparisonResult`, source links and board context as well as the question. Do not reduce the material to stems and answer keys.
- `games/` is the editable data; `$reviewCatalog` references shared autocomplete data. Use tools/build_preview.py to hydrate it without changing the accepted input set. Canonical full-payload hashes and all 2,105 reveal explanations are checked by tools/validate.py. Intentional edits require an explicit review record and hash update; do not silently rewrite the frozen baseline.
- The embedded renderer is the captured shared trial UI, including preview-only matching fixes, not a proposed production frontend patch. Exact input and alias behavior must be checked there before recommending publication.
- Review five rounds together against one straightforward theme. Preserve five guesses and the existing scoring. Apply the owner's MC, grouping, difficulty, alias, giveaway, country-continent and World expansion rules in the included skill.
- Existing test logs are authoring evidence, not independent fact checks or owner approval. Audit playability, facts, every reveal, cutoffs, novelty and theme congruence independently. Do not infer complete source coverage from a working URL.
- Run checks locally with external requests blocked, as in tools/every.cjs and tools/full.cjs. Use `GF421_BROWSER=chromium` for Playwright Chromium; default is installed Chrome.
- Before pushing any further review commit, confirm vercel.json still disables deployments for this exact review branch. No merge into main is requested.
