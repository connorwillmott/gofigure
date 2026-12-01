# NFL multiple-choice variety review

Local review only. Published days 1–2 and the public release calendar are unchanged. This review supersedes earlier MC/player lists in the original and expansion review notes.

The next 38 games have 27 different correct stats. Receptions and touchdown answers account for 18/76 (24%), down from 36/76 (47%). The opening four games use eight distinct answers. Neither daily MC pair repeats a correct stat, and consecutive upcoming games share no correct stat. A regression test enforces these limits.

Where yardage options would be implausible for four receivers, selected samples now mix backs and receivers, or use multipurpose backs. Source scope and season remain visible. Correct choices and every distractor are recomputed from individual weekly records; no distractor matches the full displayed vector. This validates the frozen data, not player enjoyment or future 2026 results. Existing source caveats for 1999 and hardcoded historical boards still apply.

## Upcoming order

| Queue position | Stable day | Theme | MC 1 | MC 2 |
|---|---|---|---|---|
| 3 | 9 | Throwback to 2018 | Passing interceptions | Receiving targets |
| 4 | 22 | Eagles | Yards after the catch | Rushing touchdowns |
| 5 | 21 | Dual-Threat QBs | Rushing yards | Passing first downs |
| 6 | 23 | Tight End Takeover | Receptions | Catches for a first down |
| 7 | 16 | Draft Night · 2024 | Completed passes | First downs on runs |
| 8 | 28 | Cowboys | Receiving yards | Carries |
| 9 | 6 | Super Bowl Champions | Receptions | Yards from scrimmage |
| 10 | 26 | Lions | Rushing touchdowns | Receiving targets |
| 11 | 10 | Draft Night · 2020 | Rushing yards | Catches for a first down |
| 12 | 38 | Bills | Yards after the catch | First downs on runs |
| 13 | 35 | Touchdown Machines | Total touchdowns | Receiving yards |
| 14 | 25 | Backfield Receivers | Receptions | Yards after the catch |
| 15 | 11 | Draft Night · 2021 | Receiving yards | Passing touchdowns |
| 16 | 36 | 49ers | Receiving targets | First downs on runs |
| 17 | 8 | Draft Night · 2023 | Carries | Receiving yards |
| 18 | 20 | Packers | Catches for a first down | Yards after the catch |
| 19 | 27 | Defensive Playmakers | Interceptions | Forced fumbles |
| 20 | 19 | Draft Night · 2019 | Catches for a first down | Completed passes |
| 21 | 30 | Ravens | Catches of 20+ yards | Total touchdowns |
| 22 | 37 | Pass Rush | Sacks | Quarterback hits |
| 23 | 5 | Draft Night · 2022 | Passing interceptions | Yards after the catch |
| 24 | 34 | Dolphins | Receiving yards | First downs on runs |
| 25 | 14 | Run the Ball | Carries | Rushing touchdowns |
| 26 | 4 | Draft Night · 2018 | Receptions | Pass attempts |
| 27 | 17 | Hall of Famers | Receiving touchdowns | Interceptions |
| 28 | 32 | Chargers | Yards after the catch | Total touchdowns |
| 29 | 15 | Draft Night · 2026 | Receiving targets | Rushing yards |
| 30 | 39 | Open-Field Playmakers | Yards after the catch | Receptions |
| 31 | 12 | Brady’s Super Bowls | Games played | Receiving yards |
| 32 | 29 | Catching Everything | Receptions | Receiving targets |
| 33 | 24 | Rams · 2017 | Yards after the catch | Rushing yards |
| 34 | 33 | The 2004 Passing Boom | Completed passes | Passing interceptions |
| 35 | 3 | Draft Night · 2017 | Receiving yards | Receptions |
| 36 | 13 | 2026 Season Watch | Passing interceptions | Rushing touchdowns |
| 37 | 40 | Workhorses | First downs on runs | Receiving targets |
| 38 | 7 | Special Teams | Extra points made | Punt return yards |
| 39 | 18 | ’90s Football | Passing touchdowns | Receptions |
| 40 | 31 | Return Specialists | Punt returns | Kickoff return yards |

## Related local changes

- Super Bowl Champions uses the 2017 Eagles, 2021 Rams, 2020 Buccaneers and 2013 Seahawks. Its board includes seven franchises winning Super Bowls from the 2013 through 2021 seasons. The 2013 snapshot has all 256 games and all 32 teams playing 16 games.
- The stat label is **Total touchdowns**; its definition remains rushing plus receiving touchdowns, excluding touchdown passes thrown.
- NFL suggestions submit on tap. Enter or Guess resolves a sole visible partial-name match; a repeated guess does not cost another attempt.
- Both games now score ranking by the six pairwise comparisons among four entries: 0–6 correct pairs earn 0, 1, 1, 2, 3, 3, 4 points. Old completed rankings keep their prior score.
- All 24 possible ranking permutations are tested. Browser coverage includes a fully shifted order with zero exact placements earning 2/4, and preservation after reload.
