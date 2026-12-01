# Round 5 assist draft — version 2

This draft lives only on `preview/round-five-assists` at `/assist-review/`. Standard country and NFL routes do not enable assists. The original review is preserved at `fd3c91828b84f52d0928f735cec01ef87900f8b4`. The previous three-hint draft is preserved at `3af7661e5ec61c98a59e1551092669a773d8088c` and `checkpoint/round-five-assists-v1`.

- **Shortlist:** unlock once for one point, then reuse a persistent country picker for every remaining guess. It includes all board answers plus eight sourced outsiders. The choices are alphabetical; guessed countries are disabled, the picker resets after each submission, and availability survives reloads. Choosing a name fills the guess field; pressing Guess submits it. It does not charge per selection or per guess.
- **Continents:** free and visible by default as small, muted gray descriptions in the right column. The country-name placeholder remains in place. A found country replaces the description with its actual value. UN M49 supplies the regions; Central America and the Caribbean are grouped with North America.
- **Answer reveal hint:** removed, including its scoring and saved-state behavior.
- **Rank feedback:** free, enabled by default and switchable. It uses the actual source-year country ranking and never invents ranks for missing data.

There are still five guesses. Round score is countries found minus the single shortlist unlock, floored at zero. Default continent descriptions do not reduce the score. The game stays out of 15. Version 2 has separate prototype saves so previous paid continent/reveal state cannot affect it.

Jump to round 5 starts a fresh prototype attempt. Original version returns to the preserved baseline. Source data, the original preview and production remain unchanged.

Validation covers every theme over all five shortlist selections, one-time pricing, reloads, right-column placement and gray styling, desktop layout, baseline save isolation, free-continent scoring and the zero floor. A narrow iPhone-style WebKit check covers native shortlist reuse and reloads.
