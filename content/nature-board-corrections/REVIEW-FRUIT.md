# Fruit Bowl: proposed NAT-912 revision 4

Local proposal, reviewed December 14, 2026. Nothing published or scheduled by this review. Revision 3 remains unchanged. Proposed future use: December 15, subject to the parent’s release and current-UI review.

**Editorial verdict: keep the replacement, with the narrower supply claim shown here.** The answers are familiar grocery fruits, and players can make sensible guesses without knowing obscure nutrients. It replaces the author-picked vitamin-C menu with the complete ranked set of USDA-tracked fresh fruits. The score still comes from five guesses at a ten-answer board. This is one food-supply round within a fruit day; repeating agricultural supply comparisons would make Nature feel like World again.

## What players see

- Header: **Find up to 5 of 10 fruits**
- Subheader: **Top 10 fresh fruits available in the US**
- Context: **Annual pounds per person · 2022–24 average**
- Short note: **Fresh fruit only, not juice, canned or dried fruit.**

After the answer, explain that this is supply rather than measured eating, includes fruit later wasted, uses USDA’s crop-season conventions for some fruits, and groups mandarins/clementines/satsumas with tangerines and tangelos. Do not describe the figures as “most eaten,” “most sold,” worldwide fruit popularity, or pounds of edible flesh.

The board:

| Rank | Fruit | Annual pounds per person |
| --- | --- | --- |
| 1 | Bananas | 26.6 |
| 2 | Apples | 16.7 |
| 3 | Watermelon | 14.9 |
| 4 | Avocados | 9.1 |
| 5 | Grapes | 8.8 |
| 6 | Pineapples | 8.3 |
| 7 | Strawberries | 8.0 |
| 8 | Oranges | 7.4 |
| 9 | Tangerines & tangelos | 6.6 |
| 10 | Cantaloupe | 5.4 |

First excluded: **Lemons, 5.2 lb**. Cantaloupe is the tenth answer, not the first excluded answer. This corrects the old local candidate’s detail-text mistake.

## Primary evidence and coverage

Use the current **November 5, 2026 USDA Fruit and Tree Nuts Yearbook** workbooks, frozen in `sources/fruit-usda-*.xlsx.gz`, not the earlier researcher presentation. The earlier slide’s rounded numbers were revised in the current source. Apples, watermelon, oranges and the tangerine group have different displayed values in this proposal; membership of the top ten is unchanged.

- [Official download listing](https://www.ers.usda.gov/data-products/fruit-and-tree-nuts-data/fruit-and-tree-nuts-yearbook-tables): November 2026 Supply and Availability and Melons workbooks.
- **G-36**, `sheet37.xml`, all 21 named fresh-fruit columns B–V, values in rows 45–47 (published year labels 2022, 2023, 2024).
- **G-13**, `sheet14.xml`, fresh raspberries’ 2022–24 G-column values. Raspberries are included in the G-36 total but do not have a separate G-36 fruit column, so their own named series must be added.
- **E-1**, `sheet2.xml`, all three named melons in columns B–D, rows 55–57. The “other melons” aggregate in column E is also checked and is far below the cutoff; it is not treated as an individual fruit identity.
- [USDA availability definitions](https://www.ers.usda.gov/data-products/food-availability-per-capita-data-system/food-availability-documentation): fresh fruit is measured at farm weight; the figures do not subtract cooking losses, plate waste or spoilage, and are not actual food intake.
- [USDA yearbook documentation](https://www.ers.usda.gov/data-products/fruit-and-tree-nuts-data/documentation): provider commodity coverage and marketing-year definitions.

This gives **25 complete, named fresh-fruit availability series**. It is not a claim that USDA measures every botanical fruit or every exotic variety. Unlike the earlier 22-product presentation, the comparison now checks cherries, cranberries and plums/prunes directly. Their three-year means are about 1.2, 0.1 and 0.5 lb, respectively, all below the 5.4 lb cutoff. No known tracked higher-ranked fruit is omitted. Dates/figs’ dried-product series, processed fruit, juice and tree nuts are not silently mixed into a fresh-fruit comparison.

For each fruit, calculate the arithmetic mean of its three published 2022–24 entries, rank using full precision, then display one decimal place consistently. G-36 footnote 2 defines which year labels refer to marketing seasons; this is the source’s own annual comparison, not a custom mix of years. Do not substitute the researcher slide’s 2022/23–2024/25 windows for G-36’s published year labels. Exact workbook XML cells, unrounded values, means, ranks, cutoff, hashes and acquisition receipts are in `fruit-r4-proof.json`.

## Answer acceptance and candidate bank

The 67-name spelling bank contains ten winners and 57 nonwinners; it does not advertise only the board’s answers. All 67 canonical names and **108 aliases** replay through the shipped `dist/text.js` resolver.

A genuine source-definition bug was repaired: **Clementine must not be a separate losing answer.** G-19, `sheet20.xml`, cell A51 expressly includes clementines, mandarins, satsumas, tangelos and tangors within the tangerine group. All these names now resolve to its single scoring identity. The removed duplicate catalog identity is replaced by **Tamarind**, independently identified as an edible fruit by the [Singapore National Parks botanical entry](https://www.nparks.gov.sg/florafaunaweb/flora/3/1/3174), frozen in `sources/fruit-tamarind.html.gz`.

Singular/plural answers work, including apple/apples, grape/grapes, strawberry/strawberries, watermelon/watermelons and cantaloupe/cantaloupes. Common spaced spellings are accepted. “Melon” and “berry” remain ambiguous and do not silently choose one fruit. “Pawpaw” is deliberately not equated to papaya: it can mean a different North American fruit. Multiple mandarin-group names cannot earn multiple points because they resolve to the same row.

## Checks performed and remaining release checks

Completed:

- First four questions are exactly equal to published NAT-912 revision 3; their facts, options and source references were not rewritten or re-certified here.
- All 25 tracked-series source values replayed; source files frozen with raw-byte SHA-256 hashes.
- Top ten membership, order, last included/first excluded, and consistent one-decimal presentation checked.
- 67 catalog names and 108 aliases resolve to the intended canonical identities in the shipped resolver.
- Eleven mandarin-group synonyms accepted; ambiguous generic terms and pawpaw not silently accepted; lemon remains off the board.
- Earlier questions name only one winning fruit, Cantaloupe. Lemon, the earlier berries and papaya are not board winners. The board is not spoiled by earlier rounds.
- Published revision 3, old candidate, calendar, UI and shared code untouched.

Before release:

- Parent must play this exact revision in the current phone/desktop UI and review final rendering. This bounded content review did not perform a browser playthrough.
- Without an explicit policy, the67-name bank triggers shared “browse” mode afterone letter. This payload now sets **`suggestions: "spelling"`**, requesting three-character spelling help while allowing exact shortnames. Parent is implementing that shared policy and must verify it in the final browser; this content review did not change runtime code.
- Parent owns supersession admission/hashes and any calendar change. This source review does not authorize deployment.
