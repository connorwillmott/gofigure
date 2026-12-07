# Daily playability check

Apply this check to new or changed questions alongside source, scope, date, precision and repetition checks. Reuse existing documented source reviews; do not re-review every edition or automatically mark content reviewed when scripts pass.

- **An inviting opening.** An ordinary player can find a way into Round 1 through recognizable examples or useful number patterns.
- **A fair deduction.** The correct answer has evidence in the sample. Alternatives fit the day's theme, use plausible scales and differ enough in meaning to reward reasoning. A unit should not reveal the answer.
- **Plain language.** The prompt names what the player must do. The measure, period, group and total/per-person basis are clear without specialist vocabulary.
- **An approachable finish.** Ranking includes recognizable entries and rewards partial understanding. The final board is the complete stated set, with several familiar possibilities and five guesses; earlier rounds do not disclose most answers.
- **A worthwhile reveal.** A wrong answer leaves the player with a clear result and something interesting or understandable. Avoid gratuitously distressing categories and obscure distinctions used only to make a puzzle hard.

## Learn from players

Review question-level first/second attempts, score distribution, give-ups, unfinished rounds and the number of players behind each observation. Per-attempt events identify curated choice options with opaque IDs and board results as hit/miss; they never send typed guesses. Tie observations to the edition, round and content version so edited wording or choices are not mixed with earlier results.

Use counts such as “5 of 8 needed another try” while samples are small. No automatic difficulty thresholds or rewrites. A long round duration can include a backgrounded tab, and an unfinished round can be resumed; neither alone proves confusion. Pair analytics with player comments and occasional first-time phone playthroughs.

Each week, inspect the few questions with the clearest signs of frustration and improve future editions. Preserve released daily questions and record the completed review's actual basis.

## Weekly report

Run `python3 scripts/question_quality_query.py --days 7` to print one `execute-sql` JSON input for the last seven completed Pacific days. Execute it through the connected PostHog tool after its required project/schema checks. Use inclusive `--start YYYY-MM-DD --end YYYY-MM-DD`, or `--include-today` to include partial today within the selected number of days. Ranges are limited to 31 days and end no later than the current time; `--offset 500` reads the next page if the result contains 500 aggregate rows.

The bounded query groups by edition, game, round and content version. Starts, finishes, give-ups, first-attempt success, second attempts and completed score buckets deduplicate `(person_id, edition)`. Board hit/miss events count attempts, with a separate distinct-player denominator. Board-event counts can include duplicate capture; they are not unique people. Older events without a content version stay in a separate `legacy` group and cannot supply the new per-attempt detail. A player spanning a content edit can appear in two version groups; do not add those groups together as unique players.

`question_attempted` is newly instrumented and has not been verified arriving in production. Confirm its live schema after the release before running this query; do not represent zeros in a pre-instrumentation window as evidence that players made no guesses. The helper builds a query locally and does not call PostHog or deploy instrumentation. It creates counts for editorial review, not a difficulty ranking or automatic pass/fail threshold. Wall-clock round duration is deliberately omitted because a backgrounded tab is not thinking time.
