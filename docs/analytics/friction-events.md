# Friction tracking

Local implementation, December 16, 2026. These events supplement the existing starts, attempts, completions and shares. No raw guesses, typed names, email addresses, request bodies, URLs, auth tokens or error messages are included. Autocapture and session recordings remain disabled.

| Event | Meaning | Properties |
| --- | --- | --- |
| `picker_submission_rejected` | A submitted board entry was not spent as a guess | Existing question identity, `reason` (`empty`, `unmatched`, `ambiguous`, `duplicate`), `guesses_used` |
| `game_load_failed` | Home schedule/edition loading or a game's direct catalog boot failed | `game_id`, `stage`, categorical `reason`, `will_retry`, optional `retry_number` |
| `game_load_recovered` | The home loader's existing bounded retry succeeded | `game_id`, `stage`, `retry_number` |
| `service_request_failed` | Account history/imports, score upload, daily selection or a leaderboard request failed | `operation`, categorical `reason`, `retryable`, `duration_ms`; game/day when applicable |
| `service_request_retried` | The same operation is attempted again after a retryable failure | `operation`, `retry_number`; game/day when applicable |
| `service_request_recovered` | That operation succeeds after failure | `operation`, `retries`, `duration_ms`; game/day when applicable |
| `service_request_slow` | A successful monitored request took at least 2.5 seconds | `operation`, `duration_ms`; game/day when applicable |
| `question_reveal_viewed` | A submitted question's result was rendered during play | Existing game/question identity |
| `question_reveal_left` | The player advanced from the reveal or left the page | Existing identity, `reason` (`next_round`, `see_score`, `page_exit`), `visible_seconds`; exit includes `restorable` |
| `leaderboard_rows_toggled` | The player expands/collapses the already-loaded list | `scope`, `expanded`, `rows` |
| `leaderboard_day_selected` | A player deliberately changed the Global day | `day` (`today`, `yesterday`, or a bounded 2–7 day offset), `presentation` (`preview`, `expanded`) |

Picker acceptance still uses exact aliases and unambiguous prefixes. Rejected entries never consume a guess. Required empty inputs normally stop in native browser validation before a submission event; do not interpret absence of an empty event as an absence of empty clicks.

Request recovery is measured within the current page and account generation, separately by operation/game/day. A permanent score rejection is not a retry opportunity. Switching from Yesterday to Today does not count as recovery of Yesterday. Error telemetry does not change retries or discard pending scores.

Reveal visibility excludes time while the page is hidden, excludes answer-review screens, and resets for the next question. An exit is an observation, not proof of abandonment; back/forward-cache restores can return to the same reveal. Exit events are best effort on mobile. Compare reveal-viewed with next/score navigation and eventual completion before labeling friction. Reloads can create another reveal-view event for the same submitted question, so deduplicate by person + game/date + question for funnels.

## Initial analysis after release

- By game and round, compare rejected submissions per board player, rejection reasons, and completion rates. Check Safari separately; do not treat device correlation as a confirmed bug.
- Compare upload/history failures with later recovery; investigate retained pending scores independently of gameplay completion.
- Compare reveal views with `next_round` / `see_score` actions and game completion. Use visible time as context, not as a failure threshold.
- This work is local. Live delivery in PostHog must be checked after an approved release; local browser tests capture synthetic events without sending them to the production project.
