# Sports release extensions

The reviewed subset contains 26 NFL and 29 MLB editions. Five held editions are excluded; see `sports-current-review.md` for editorial decisions and ordering. Established editions and dates are preserved.

`sports-release-plan.json` pins the imported source payloads, protected original calendars, original game/catalog/logo bytes, and 60 frozen MLB source tables. Those compressed tables occupy about 3 MB; they are source evidence used by offline audits, not downloads requested by the game. Reused source queries are stored once by query key. Original NFL primary-source review is documented in `sports-review.md` and its retained review receipts; this helper does not pretend to fetch or reverify every NFL fact live.

Run from the repository root:

```sh
python3 scripts/prepared_sports_publication.py --check
python3 scripts/build_mlb_games.py --check
python3 scripts/audit_mlb_games.py
python3 scripts/publish_daily_lineups.py --check
node --test tests/mlb.test.js tests/nfl-release-order.test.js tests/nfl-expansion.test.js tests/nfl-original-revisions.test.js
```

Without `--check`, `prepared_sports_publication.py` writes the approved subset into the local static output and appends the sports calendar extensions. It never contacts a production service or creates a deployment. The ordinary MLB builder and daily-lineup publisher retain these explicitly approved extensions when rebuilt.

Published sports payloads and complete catalogs live under `dist/prepared/{nfl,mlb}/`. Existing loaders use relative `../prepared/...` paths without code changes. Each catalog has an edition and content-hash filename so an old season catalog cannot be overwritten by another edition's identity fixes. Inline `guessNames` is removed from published payloads, then the browser loads the identical list separately. This keeps server and browser payload hashes equal.

`published/` retains matching local publication copies. The `nfl-publication-transforms.json` and `mlb-publication-transforms.json` receipts record input/output/catalog hashes and the exact allowed catalog relocation. Theme-only before/after hashes are separately recorded in `sports-current-review.json`. Questions, numeric facts, identities, answer aliases and catalog contents are unchanged.

The MLB audit replays all 59 editions against frozen complete official cohorts, including displayed and distractor values, qualification and board cutoff ties. NFL tests retain all original forty-edition checks and separately exercise the 26 extensions, preserved bytes, source links, dates, catalogs and actual public/server loaders. Current shared UI playtests, combined publication audits and deployment remain separate final gates.
