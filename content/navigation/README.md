# Game hub release

The approved public routes are `/`, `/country/`, `/nfl/` and `/pop/`. The shared registry/progress reader and game-row renderer are in `dist/games.js`; home refresh behavior is in `dist/home.js`; shared styling is in `dist/game-menu.css`. Add future games to the registry with their calendar mapping and existing storage namespace rather than duplicating the home and end-screen lists.

Progress is read from the existing daily edition/revision keys on the same browser origin. Reading the hub never writes, clears or migrates saves. A completed score is shown only when all five rounds and the saved completion index are valid. Game pages continue using their existing restoration/migration logic. Home and recommendations refresh after other-tab saves and when returning to the page. Midnight changes the home selection; it does not interrupt an open puzzle.

`share-home.html` and `share-country.svg` are the source artwork for the separate 1200×630 social previews. `scripts/render_navigation_share.cjs` renders them using the existing Playwright dependency; optionally set `CHROME_PATH` for a local Chrome installation. The home preview describes the common format so adding games does not require adding rows to the image.

No schedules, questions, scoring or stored progress were changed by this release. The home emits `hub_opened` and link clicks emit `game_selected`; the existing gameplay events remain on the individual game pages. Reports should count `/country/` (and `/country`) as Country traffic after the route move; root hub visits are distinct from `app_opened` game visits.
