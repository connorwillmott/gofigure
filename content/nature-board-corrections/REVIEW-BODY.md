# NAT-916 — The Human Body

Local candidate for December 19. No existing edition, calendar, app code or production setting was changed by this authoring task.

Payload: `nat-916.json`
SHA256: `d37191bae89dd40e5fef8cffece3274af4b31994e12c02f65cd2c04765bd7a5e`

## Questions

1. **What do the numbers count?** One hand + wrist 27; spine 26; ribs 24; skull 22. Choices: **Bones**, Muscles, Joints, Tendons. Standard adult counts; the spine counts fused sacrum/tailbone as one each, and the skull excludes the ear ossicles. Ribs is a deliberate useful clue. It does not wrongly label the entire rib cage as 24 bones.
2. **Which part of flavor is most affected by a blocked nose?** Choices: **Food aromas**, Sweetness, Saltiness, Sourness. The reveal explains how smell contributes to flavor without claiming the tongue stops sensing basic tastes.
3. **Which normally has no blood vessels?** Heart, liver, kidney, lung, **cornea (clear front of eye)**. The plain definition prevents a vocabulary test. The reveal connects its lack of vessels with transparency.
4. **Rank from longest to shortest.** **Small intestine 600 cm → large intestine 150 cm → spinal cord 45 cm → food pipe 25 cm.** All are approximate adult reference lengths. The gaps are broad; normal variation does not make this a close measurement contest. “Small” and “large” describe intestinal width. Food pipe replaces the more clinical, variable appendix proposal and is identified as the esophagus in the reveal.
5. **Find up to 5 of 9 foods.** The complete US statutory major-allergen list: **milk, eggs, fish, crustacean shellfish, tree nuts, peanuts, wheat, soybeans, sesame**. Sesame has been included since 2023. This is not a prevalence ranking or a claim that other foods cannot cause allergies.

## Fact and answer checks

- `check.py` replays **28 factual/definition checks** against **15 pinned reference artifacts**. HTML text is extracted again from the checksum-verified raw response. The NEI PDF’s printed page 28 was rendered and visually read; extracted text and the reviewed PNG also have pinned digests.
- References include NCI SEER anatomy, OpenStax, NIDCD, NEI, AANS and the FDA. Ordinary reference counts and approximate lengths are labelled explicitly; these are educational facts, not medical advice.
- The FDA board, original names and original aliases were copied from the already checked candidate into an owned `board-template.json`. Its original first four questions were deliberately excluded. No original payload was overwritten.
- Comparison uses **37 frozen current/held Nature payload versions, covering 35 distinct edition IDs**. None of the first four questions is an identical prior question. Only the hand-count observation overlaps the held older body draft; its DNA, tissue/organ and atom/cell ranking questions were not reused.
- `aliases.cjs` tests the actual current `dist/text.js` resolver: **9 board names, 65 aliases, 148 distinct normalized food entries**. Singular nuts, common fish/crustacean names, soy/soya and dairy/egg variants work. Each group still earns only one point.
- **Gluten is a separate non-board entry**, not an alias of wheat. Lactose, coconut, oyster, rice, apple and mustard likewise do not become correct answers. This checks the list’s legal scope, not whether those foods can cause allergies.
- Board suggestions are disabled. The broad catalog validates ordinary guesses without offering a menu of winning answers. Duplicate guesses are free; an unrecognized nonsense word does not consume a guess.
- All questions have an `options` array. The normal shared five-round schema and existing scoring remain unchanged.

## Browser checks

Three full playthroughs used the **current shared app UI** with an intercepted unpublished local catalog. External requests, accounts and analytics were disabled.

| Run | Viewport | Motion | Result |
|---|---|---|---|
| Phone | 390 × 700 | Normal | 15/15 |
| Desktop | 1280 × 900 | Reduced | 15/15 |
| Phone, misses/give-up | 320 × 700 | Reduced | 3/15 |

Checked answer buttons, second-try/give-up behavior, cornea selection, ranking controls and full-credit order, real-food misses, aliases, duplicate protection, five-guess accounting, all nine final rows, saved-answer review, Nature share URL and no Start Over control. No page errors or horizontal overflow were detected. `browser-review.json` records the exact content hash and shared game-code hash.

Screenshots are in this folder (`phone-round1.png` through `phone-round5.png`, plus desktop rounds 3 and 5). Final-state captures fast-forward finite CSS animations during the screenshot itself; the phone playthrough separately ran with normal motion. This is Chrome at phone-sized viewports, **not a physical iPhone keyboard or Safari test**. No email, account, database or live score was touched.

## Honest editorial assessment

This is stronger than the held body day: familiar objects and a useful rib clue give players a way in, the nose question connects to an everyday experience, and the intestine ranking has a satisfying trap without requiring precise measurements. The first four do not supply final-board food answers.

The first two rounds intentionally lean approachable. Someone with basic anatomy knowledge may find them easy; uncertainty should come from the comparisons and the final recall board, rather than terms such as “escape speed.” Round 3 is also easier once the cornea is defined. The final board is US-specific, so its statutory scope is visible before guessing. These are author judgments, not audience completion or enjoyment measurements.

One existing shared-UI detail to consider separately: categorical odd-one-out reveals put an × beside the exception even when it was the correct pick. The main result clearly says Correct, but the mixed symbols could still need a future UI pass. No shared UI was changed here.

Root still owns combined publisher, production-grade scoring, deployment and the final release decision.

## Repeatable local checks

```sh
python3 content/nature-board-corrections/check.py
node content/nature-board-corrections/aliases.cjs
node content/nature-board-corrections/browser.cjs
```

Source and alias checks are self-contained and read-only with respect to gameplay payloads. Browser testing expects the existing static server at `127.0.0.1:4271` and an installed Chrome channel. No sibling checkout is needed. `author.py --build` is an explicit authoring operation, not part of source replay; changing a payload reopens the review.
