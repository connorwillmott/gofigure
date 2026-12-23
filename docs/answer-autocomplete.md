# Round-five autocomplete — local fix, December 22

The owner clarified that autocomplete may help reveal answers. Prefer a broad set of real possibilities to disabling the picker. This supersedes the earlier no-suggestions editorial preference for the covered Pop Culture and Nature & Science editions.

## Cause and change

The shared input helper suppresses suggestions when a catalog is small relative to the board. Many newer boards also explicitly set `suggestions: false`. Today, POP-045 (Skyfall) has ten original names for seven slots; CURATED-NATURE-007 (Big Cats) has fourteen original names and explicitly disables suggestions. Both therefore have no dropdown.

`dist/answer-catalogs.js` adds names from broader pools for all 41 remaining Pop editions and 26 remaining Nature editions, starting December22 Pacific. All have at least thirty possible names and at least three times as many names as board slots. Today’s Bond board has over fifty possibilities and Big Cats has111. Small finite topics will deliberately become easier with this assistance.

Only registered Pop/Nature editions opt into early autocomplete. An empty field stays empty; typing filters the candidates. Existing names, aliases and clarification terms retain priority. Clicking a suggestion submits once; a unique typed prefix still submits on Enter; ambiguous input and uncertain spellings still use no guess. Suggestions for typos require an explicit choice.

The expansion is input metadata, kept outside the payload. It does not replace question rows, answer identities, five-guess scoring, saved-state keys, schedules or submission fingerprints. A selected added candidate is an ordinary off-board guess; the server continues grading the original transcript of row indices and misses. No account or database change is needed.

World, History, NFL, MLB and unregistered editions retain their existing input rules. The helper's new explicit `browse` setting is used only for the expanded pools. The two affected pages version the new helper, catalog and shared game script together.

## Adding editions

Register the edition's ID with an appropriate pool in `answer-catalogs.js`. Keep the original names and alias targets intact. Use real, recognizable possibilities from the same subject or a natural wider category. Do not invent spelling mistakes as decoys, duplicate an existing alias, or add a narrower description of a correct answer as a scored miss. If the real set is inherently small, accept that autocomplete will help rather than fabricating unrelated answers just to make a large list. The tests enforce coverage and breadth for every scheduled Pop/Nature release from December22 onward.

## Verification

408 unit/API checks pass after preparing the repo's normal local fixtures. New checks cover all67 registered boards, every winning name, existing aliases and clarification terms, duplicate names, pool breadth, unchanged payloads/fingerprints and isolation from the other four games. Focused cases exercise Bond prefixes/misspellings, a Bond decoy, Snow leopard, cougar/Puma, panther clarification, an animal decoy and empty/unmatched queries.

`tests/browser/expanded-autocomplete.spec.js` passes four real dated public-route phone/desktop flows for both affected editions: dropdowns, incorrect guesses, typos, clarification, Enter, click/keyboard selection, duplicate protection, five-guess finish, reveal, review, reload and sharing. The initial local-access blocker was resolved in the authorized release session. All four browser cases pass on the isolated actual-public-catalog server, with analytics and account APIs disabled. The autocomplete-only release also renews the existing full catalog browser binding, pins the new candidate asset, and leaves the avatar-store work local. See PLAN.md for the final release verification.

## December 23 — sports and History state boards

The NFL and MLB pages did not load the shared autocomplete preference, and curated boards explicitly set `suggestions: false`. History’s Route 66 state board had the same flag. These pages now load the shared helper. Sports boards always offer typing suggestions for their actual entity type; History state boards offer all fifty US states. The Pop/Nature expansion is preserved.

Player-answer boards add the league-wide player search catalog, including players from other teams/themes/eras represented across our sourced editions. `tools/build-sports-search-catalogs.cjs` builds the two static `dist/{nfl,mlb}/player-search.js` lists from all existing public player-name catalogs and inline player pools, excluding team/coach/college/manager populations. Blank and duplicate normalized names are removed. Only the relevant league’s file loads on its page. The current lists contain 16,358 NFL and 9,993 MLB names. Their original daily names and curated aliases retain priority, so full-name spellings and known aliases keep their answer identities. Team/coach/manager/college boards retain their own candidate populations; player names never get added to those boards.

After adding sports editions or source names, run `node tools/build-sports-search-catalogs.cjs` and commit the generated search assets. CI runs `--check` so the shared lists cannot silently fall behind the published catalogs. These lists are input assistance, not source statistics or alternate answer keys. Existing payload bytes, release calendars, storage keys, grading fingerprints and five-guess scoring remain unchanged. New browser receipts pin both additional assets and replay the actual dated public routes.
