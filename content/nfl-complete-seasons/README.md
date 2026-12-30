# NFL · complete seasons

The December 30, 2026 game and every earlier date keep their original files. The 52 later replacements keep their date, ID, queue position and day number. The first correction is January 1, 2027. The last is April 14. The NFL schedule still runs through May 14.

## Editorial decisions

- The January 1 draft game uses 2026 draft results for all five rounds. It retains the seven original team hints. January 7 covers full games that went to overtime. January 14 covers divisional playoff games.
- The 31 remaining team editions use full 2016–2025 regular seasons. Opponent wins come from game scores. A tie is never a win. Relocated teams retain their franchise records. The 14 remaining classes from 2012 through 2025 use stats from draft year through the 2025 season.
- The tight end, receiver, backfield and coaching editions also use complete seasons. A player’s listed position applies game by game. Super Bowl winners by calendar year, completed drafts, named games and Hall of Fame classes retain their event dates.
- For each board based on totals, include everybody tied at the cutoff. The Baltimore, 2014 draft and 2022 draft boards moved away from backup quarterbacks. The two draft rankings give explicit earliest-first instructions.

## Evidence and checks

The source is the December 19–20 nflverse archive in the requested-themes workspace. The compressed stats table includes source URLs, retrieval dates and original SHA-256 hashes. The December 2026 player-game data is excluded. The coach biographies and the 2013 draft order retain their previously verified evidence. The original game files remain available for historical replay. The replacement manifest pins both versions.

Run these from the repo root, with W set to content/nfl-complete-seasons. The first two commands need the archived sources/nfl directory as SOURCE. The regular-season cross-check sums across teams before comparing with the independently published season tables, so players who changed teams count once.

```sh
python3 "$W/extract.py" "$SOURCE" --check
python3 "$W/crosscheck.py" "$SOURCE"
python3 "$W/build.py" --check
node "$W/score.cjs"
python3 scripts/nfl_complete_seasons.py
python3 scripts/curated_publication.py --check
python3 -m unittest discover -s tests -p test_nfl_complete_seasons.py
node --test tests/nfl-completed-seasons.test.js
```

The dated browser run uses the shared test server with account APIs and analytics disabled. In another terminal run `PORT=4373 node content/curated-2026-12-20-publication/server.cjs`. Then run `PORT=4373 GF60_MODE=correct GF60_LABEL=fullseasons python3 "$W/play.py"` and repeat with `GF60_MODE=mixed`. The server uses local files. The reports' published field identifies the public routes on that server. External requests stay blocked. Draft Night must attempt exactly the seven original logo URLs. Their HTTP status and image type were checked separately.

Future games should have a self-contained time period. Use full seasons, a specific game, a named playoff round or a finished event. A week number in an example is fine. A running leaderboard frozen partway through a season will feel stale on its release date.
