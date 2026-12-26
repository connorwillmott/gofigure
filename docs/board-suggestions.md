# Daily board suggestions

This supersedes the date-specific opt-ins in [the earlier rollout](answer-autocomplete.md). The six public calendars at rollout contain 414 daily editions. All have exactly one typed round, the fifth. World converts the raw third and fourth questions before rendering. The third becomes odd-one-out and the fourth becomes the final country board. The generic free-text form is unreachable in those published games. The same picker covers World’s earlier cycle dates and local edition review. There is no separate public archive picker.

| Calendar | Dates | Early suggestions before | Spelling only before | Disabled before | Early suggestions now |
| --- | ---: | ---: | ---: | ---: | ---: |
| World | 50 | 40 | 0 | 10 | 50 |
| History | 35 | 6 | 6 | 23 | 35 |
| Pop Culture | 60 | 42 | 13 | 5 | 60 |
| Nature & Science | 34 | 29 | 3 | 2 | 34 |
| NFL | 137 | 137 | 0 | 0 | 137 |
| MLB | 98 | 98 | 0 | 0 | 98 |
| Total | 414 | 352 | 22 | 40 | 414 |

## Input and scoring

Previously restricted boards require two letters for prefix search, with exact short names and aliases still available. The menu opens only on input and returns at most eight matches. Exact matches come first, followed by prefixes, word prefixes, substrings and close spellings. Equal matches sort alphabetically. Neither board position nor whether a name scores is used to sort.

The original country, sports and subject lists remain the input for typed guesses. A typed alias, unique prefix, ambiguity or request for clarification follows the same resolver as before. The small additional lists below are available through explicit selection only. Tapping or using the arrow keys and Enter on one submits a normal miss. The client excludes these entries from row matching and uses the existing miss representation. A duplicate never consumes another guess. Typing a new menu-only name without selecting it retains the previous unrecognized-input behavior. These entries never go into a puzzle, a release fingerprint or a server answer key.

## References for the additional names

Only the following short lists needed supplementation. The sources establish that the alternatives are real and related to the prompt. They do not establish any scoring entries.

| Edition | Basis for nearby names |
| --- | --- |
| CURATED-HISTORY-001 | Other countries at the [Paris Peace Conference](https://history.state.gov/historicaldocuments/frus1919Parisv13/ch9) |
| CURATED-HISTORY-006 | Tudor and neighbouring dynasties, [Historic Royal Palaces](https://www.hrp.org.uk/kings-and-queens-of-england-and-britain/) and its Tudor biographies |
| CURATED-HISTORY-008 | [Australian territories](https://www.infrastructure.gov.au/territories-regions/australian-territories) |
| CURATED-HISTORY-009 | Historic districts and colonies in [Canada’s boundary history](https://www.canada.ca/en/canadian-heritage/services/historical-boundaries-canada.html) and the Atlas of Canada territorial evolution maps |
| CURATED-HISTORY-010 | Allied operations and landing infrastructure, Imperial War Museums collections including [Pegasus Bridge](https://memorials.iwm.org.uk/memorial/92936) and [Mulberry Harbour](https://memorials.iwm.org.uk/memorial/66628) |
| CURATED-HISTORY-013 | Bright stars in the IAU Catalogue of Star Names |
| CURATED-HISTORY-023 | US National Archives [Bill of Rights](https://www.archives.gov/founding-docs/bill-of-rights-transcript) and [Fourteenth Amendment](https://www.archives.gov/founding-docs/amendments-11-27) |
| POP-004 | [Star Wars series catalogue](https://www.starwars.com/series) |
| POP-006 | [Related publications and scripts](https://www.jkrowling.com/writing/) and named schoolbooks in the original novels |
| POP-007 | Taylor Swift’s re-recordings and live releases, Apple Music artist discography |
| POP-014 | Named characters in Tolkien’s The Lord of the Rings and The Hobbit |
| POP-035 | Character credits in The Lost World: Jurassic Park and Jurassic World |

## Publication check

Run `node --test tests/scheduled-pickers.test.js` and `npx playwright test scheduled-pickers.spec.js`. The standard CI unit and browser jobs discover both files. The guard reads every calendar, including past dates, plus World manifest entries outside the schedule. It checks the playable round types, scoring-name coverage, aliases, blank input, and distinct alternatives. Every list needs at least eight usable off-board names and at least as many alternatives as scoring entries. An alias for another entry, duplicate spelling, or clarification term cannot pad the count. Add only related, sourced alternatives to short lists. For a new kind of typed round, wire the picker and extend the guard before publishing.
