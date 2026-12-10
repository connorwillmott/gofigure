# First-day milestones

Added December 10, 2026.

| Milestone | Requirement | Description |
| --- | --- | --- |
| First One Down | Finish your first game, including a zero | Right. We’re doing this. |
| Branching Out | Finish games in two different categories | Just seeing what else is here. |
| Back Again | Finish a game on two consecutive Pacific days | Thought we might see you again. |

Full House already rewards finishing every available daily game. Getting Going follows at three consecutive days, Weekly Regular at seven. These are visible goals, with the existing private, batched unlock celebrations. They do not require a high score or alter points.

The local migration adds completedGames and gamesTried to the existing protected stats response, using accepted published results only. Date, account, private-import and unpublished-result filters are retained. The existing verified bestStreak supplies Back Again. No new tables, browser events or public account fields are needed.

These milestones use the existing signed-in account system. Guest celebrations and device-to-account achievement merging are not part of this release. The corresponding database migration is 20261210191221_first_day_achievements.sql.

Checks: 175 unit/API tests, clean disposable migration replay with dedicated first-day database cases, and 31 profile/notification/artwork browser scenarios. Includes completed zeroes, same-category repeat days, category breadth, privacy, 320/390/1280px, all 35 badge centers, batching and deferred popups during play. Preview: outputs/achievement-mockups/first-one-down-320.png.
