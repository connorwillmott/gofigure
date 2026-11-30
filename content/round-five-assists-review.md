# Round 5 assist draft

This draft lives only on `preview/round-five-assists` at `/assist-review/`. The standard country and NFL routes do not enable assists. Prototype progress uses separate storage; the original review remains preserved on `checkpoint/before-round-five-assists` at commit `fd3c91828b84f52d0928f735cec01ef87900f8b4`.

- Shortlist: every board answer plus eight plausible outsiders from the same dated source table. The 15–18 choices are shuffled once and saved. Costs one point once; choosing a name fills the input, and Guess submits it.
- Continents: geographic clues for every hidden position. Costs one point once. UN M49 regions supply the data; Central America and the Caribbean are grouped with North America.
- Reveal: uncovers the highest unrevealed position. Costs one point once. A revealed answer earns no points, uses no guess, and cannot be guessed again for credit.
- Rank feedback: free and enabled by default; can be switched off. Misses display the country's rank in the actual source-year country list, including positions beyond ten. Missing source data never receives an invented rank.

The round still allows five guesses. Score is credited countries found minus paid hints, floored at zero and capped at five. The game stays out of 15. The three paid hints can be tried individually or combined. No hint-free bonus is added in this draft.

Jump to round 5 starts a new prototype attempt, marking the first four rounds as skipped. Original version returns to the preserved review. The full pre-change local source archive and rollback instructions are provided in outputs.

Validation: six unit tests for the assist model and country aliases, nineteen prototype browser scenarios (including all fifteen themes, reloads, zero-score floors, one-point deductions, desktop and baseline-save isolation), the existing twenty-three unit tests and thirty-six baseline browser checks, plus a narrow iPhone-style WebKit pass with reduced keyboard space. Human preference and the final cost model remain editorial decisions.
