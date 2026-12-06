# Pop Culture daily game

The approved public game is `/pop/`. Its independent calendar runs December 3–15, 2026 at midnight America/Los_Angeles, starting with Pokémon. `release-schedule.json` is the authoritative immutable lineup. Public query parameters cannot select another edition. There is an explicit unscheduled message after the final date; games do not silently repeat.

Run `python3 scripts/publish_pop_culture.py` to regenerate public files, or add `--check` to detect stale payloads/calendar/entry files. CI runs that check. Add future approved editions and dates deliberately, then rebuild and test. No daily deploy or server is required: the browser selects the current Pacific date from the fixed schedule. An already-open game stays on its edition until a reload, preserving in-progress answers.

`editions.json` contains 13 games/65 source-backed rounds. `sources.json`, `structured-facts.json`, `source-link-checks.json`, `editorial-review.md` and `review.md` preserve research and editorial evidence. The latter two describe the pre-release review; their old localhost preview links are historical. Research accessibility is distinct from factual verification. `scripts/pop-culture/curate.py` plus `editorial_pass.py` and `upcoming_pass.py` reproduce the approved question content. Public fields/templates are separate from private review controls.

Scoring, typeahead, answer review, native sharing and instructions use the existing shared game code. Pop has its own save prefix, question-style analytics and share URL. Country and NFL calendars/payloads remain unchanged. Actual player difficulty/enjoyment is not established by automated answer-key playthroughs.

December 5 upcoming review: all 50 rounds across December 6–15 were assessed for sources, clarity, familiarity and repetition against the three published games. Evidence and per-question verdicts: `../upcoming-review/pop-review.json` and `.md`. Published December 3–5 payloads and schedule entries remain unchanged.
