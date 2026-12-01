# Round 5 continent prototype — version 3

The isolated `/assist-review/` prototype now keeps only free, default continent descriptions and free miss-rank feedback.

- Continents stay in smaller muted gray text at the right of hidden rows. Country placeholders remain in their normal position.
- The shortlist is removed entirely: no unlock, selector, narrowed suggestion pool, metadata candidates, or scoring cost. The standard full-country typeahead remains.
- The answer-reveal hint remains removed.
- Miss-rank feedback is free and can be toggled in the preview controls. It uses actual source-year ranks and never invents a rank for missing data.
- Five guesses can earn five points. The game stays out of fifteen, with no hint deductions or bonus.
- Version 3 has separate saved progress so old paid-assist scores do not carry over. The original review, previous prototypes and pre-assist archive are preserved.

This is a preview on `preview/round-five-assists`; production and the original review are unchanged.
