# Weekly sports review — December 14, 2026

Twenty local drafts, 100 rounds. **19 use 2016–2024 seasons; one uses the memorable 2004 Boston title season.** Nothing published or scheduled.

## Checked

- 511 displayed figures and 480 MC alternative values replayed against pinned evidence. 547 NFL primary replay operations include derived components and first-excluded answers.
- Complete top 7–10 boards, cutoff ties, first excluded answers, stable player identities and season team stints. No cherry-picked top boards.
- Zero exact repeats or same-year/stat overlaps of three or more names against 70 NFL and 60 MLB existing/queued/held editions.
- Actual shipped picker accepts all 151 board names and 1393 saved aliases.
- All nine previously modern weekly payloads remain byte-identical.

## Editorial decisions

Five older NFL drafts and five older MLB drafts were replaced. Themes and board ideas were chosen before the source queries. Repeated proposals were rejected rather than relabelled: 2022 WR yards became receptions, 2024 TE receptions became yards, and 2022 MLB strikeouts became 2018 strikeouts. A current-position mismatch in a proposed 2021 QB board was avoided with a verified 2016 cohort.

The only older exception is MLB-070: the broader 2004 season in which Boston ended its 86-year title drought. Varitek, Mueller and Wakefield appear earlier; the complete top-nine HR board includes Ortiz, Manny, Bonds, Pujols and Beltre. It uses different league-wide data from the Dec7 Red Sox team day. The headline context is saved from MLB’s official museum timeline.

## Remaining checks

These are source and author editorial checks, not audience playtest results. NFL-073 (2016 interceptions) and MLB-064 (2016 steals) remain the hardest recognition boards and should receive an audience difficulty check. Current phone/desktop layout, reveal timing, scrolling, scoring and final enjoyment remain integration checks.

Drafts retain inline catalogs. Use the existing catalog relocation step before production and stage any new cached logo assets from `sources/sports/mlb-metadata.json`. The shared evidence-library manifest has not been edited.

## Relative order

- **NFL**: NFL-075, NFL-071, NFL-072, NFL-078, NFL-073, NFL-079, NFL-074, NFL-080, NFL-077, NFL-076
- **MLB**: MLB-067, MLB-063, MLB-062, MLB-065, MLB-066, MLB-064, MLB-068, MLB-069, MLB-070, MLB-071

No proposed dates; root will append to the revised future calendars.

## Edition notes

| Edition | Theme | Assessment |
|---|---|---|
| NFL-071 | The 2016 season · Running and catching | David Johnson and rookie Elliott anchor a recognizable complete running-plus-catching board. |
| NFL-072 | The 2024 season · Tight ends | Bowers, McBride, Kittle, Jonnu Smith, Kelce, LaPorta and Henry provide recognizable 2024 TE yard leaders. Receptions proposal rejected because three identical observations already appear in Tight End Takeover. |
| NFL-073 | The 2016 season · Ball hawks | Difficulty flag: the defensive interception board is harder. Peters, Gilmore, Rhodes, Collins, Clinton-Dix and Hayward are familiar footholds; ten slots allow five answers. Needs an audience difficulty check. |
| NFL-074 | The 2018 season · Running and catching | Barkley,McCaffrey,Elliott,Gurley and Kamara compare running plus receiving rather than another WR board. |
| NFL-075 | The 2021 season · Pass rush | Watt,Garrett,Bosa,Parsons and familiar current stars anchor a defense finish. |
| NFL-076 | The 2016 season · QBs on the run | Tyrod Taylor, Kaepernick, Rodgers, Newton, Mariota, Luck and Prescott: seven recognizable modern quarterbacks. Rejected 2021 because season-feed current positions misclassified Taysom Hill; no silently incomplete QB board. |
| NFL-077 | The 2023 season · Running it back | Modern familiar backs make the carries board approachable. Rejected the old scrimmage cohort and reused 2023 receptions proposal before settling on this different volume question. |
| NFL-078 | The 2019 season · Air traffic | Volume is different from efficiency: seven recognizable passers, complete unqualified attempt-count board. |
| NFL-079 | The 2022 season · Star receivers | Jefferson, Hill, Diggs, Lamb, St Brown, Adams and DeVonta Smith provide seven recognizable 2022 catch leaders. Yardage proposal rejected for four prior observations. |
| NFL-080 | The 2024 season · Touchdown passes | Burrow, Jackson, Mayfield, Goff and Darnold supply a recent touchdown-pass board; include cutoff ties. |
| MLB-062 | The 2024 season · Hit parade | Witt, Arraez, Guerrero, Ohtani, Altuve, Ozuna and Judge are modern familiar hitters. |
| MLB-063 | The 2018 season · Power arms | Scherzer, Verlander, Cole, deGrom, Sale and Carrasco provide recognizable modern strikeout answers; 2022 was rejected as an existing board. |
| MLB-064 | The 2016 season · Running wild | Difficulty flag: a 2016 speed board with Turner, Marte, Hamilton, Rajai Davis and Segura but also Villar, Perez and Nunez. Contemporary enough to qualify under the era policy; recognition still needs an audience check. |
| MLB-065 | The 2022 season · Judge hits 62 | Famous Judge record chase with seven recognizable current home-run hitters. |
| MLB-066 | The 2020 season · Sixty games | The60-game season changes count scale; distinct pitcher names from2014, with explicit shortened-season context. |
| MLB-067 | The 2023 season · Stealing the show | Modern speed leaders supply a different answer set from both 1998 hitters and the 2016 speed board. Acuna, Carroll, Witt, Abrams, Hoerner and Kim give players recognizable names alongside Ruiz. |
| MLB-068 | The 2021 season · Closing time | Modern recognizable closers including Jansen, Hader, Diaz, Hendriks and Iglesias. |
| MLB-069 | The 2023 season · Extra-base hits | Freeman 59 doubles; Betts, Seager, Santander, Contreras and Castellanos offer familiar board answers. |
| MLB-070 | The 2004 season · Boston finally wins | The only older exception: Boston’s famous 2004 title season, explicitly league-wide. Varitek, Mueller and Wakefield anchor earlier rounds; Ortiz and Manny join Bonds, Pujols and Beltre on the complete top-nine HR board. Different stat/cohort from the Dec7 Red Sox team day. |
| MLB-071 | The 2017 season · Getting on base | Votto,Judge,Trout,Goldschmidt and Rizzo make walks understandable and guessable. |

## Re-run checks

```sh
python3 tools/weekly-sports-audit.py
node tools/weekly-sports-picker.cjs
python3 tools/weekly-sports-package.py
```

`weekly-sports-author.py ID...` and `weekly-sports-metadata.py ID...` support selected-draft rebuilds, merging proof records while leaving all other payloads alone. Rebuilding changes the payload hash and requires the checks above again. No tool here publishes games.
