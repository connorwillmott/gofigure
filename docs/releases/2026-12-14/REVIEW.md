# December 14 evening release

Follow-up additions: inline per-player game totals and two hidden round awards are also ready. See LEADERBOARD.md and leaderboard-migration.json for the additive service-only function migration and final298-test check. The exact reviewed function migration was applied at 20:24:25 UTC before publishing clients; its checked-in filename matches hosted migration history. All three function hashes and service-only grants match; every existing result and selection remains unchanged.

The user subsequently authorized bringing this release forward on December 14, provided today’s puzzles remain unchanged. All six December 14 resolver payloads and hashes match main exactly; scorer and saved-selection logic are unchanged. The original 9:30 p.m. hold is superseded for this reviewed release only. Avatar work was initially held local; the user subsequently approved including it. See `docs/player-avatars/RELEASE.md` for the separately verified follow-up.

## Guest play and score saving

Home/game intro explicitly say no account is needed. Optional sign-in reuses the email code/magic-link and display-name flow. A finished guest game offers saving beneath Play next; after four, combined sharing keeps priority. Projected Global placement is shown only where validated public standings determine the exact rank, including ties. No invented placement below a truncated top twenty, no stale-day rank, no combined rank using another account's linked browser scores, no leaderboard pitch for for-fun extras.

After sign-in, server-graded completed scores are claimed independently. Existing account selections and first saved results win; unsupported/conflicted/offline games are not called saved. Current-date return context is strictly allowlisted and tokens are scrubbed before analytics. An email opened in another browser cannot upload storage that lives only in the first browser; the result explains this. No hosted Auth settings, privacy preferences or email templates changed. The follow-up function-only migration is documented separately.

Local end-to-end verification used the real bundled client, fake OTP and in-memory PostgreSQL: early sign-in with no games succeeds without selecting games; completed guest NFL15/15 is graded, stored, visible in Global and idempotent on retry. /tmp/gofigure-combined-guest-save/report.json. Focused guest browser suite16/16 passed. The combined browser server-grading test caught and fixed an untouched-board Give up transcript regression; a zero score now remains valid without fabricating real guesses. A final real-client signed-in MLB all-Give-up playthrough saved an accepted0/15 result in the local database: /tmp/gofigure-final-guest-save/report.json.

## Nature content and landing

Approved leaf/magnifier landing visual, connected veins, tighter spacing and full-width Start. Small dense answer banks no longer become winning-answer menus. Spelling-only banks require three meaningful characters; exact short names/aliases still work. Broad country/player autocomplete stays available.

December14 NAT911 and every original Nature payload are untouched. December15 Fruit Bowl uses a new NAT912 revision4 filename, preserving its first four questions. Its final board is the complete top10 of25 USDA-tracked fresh-fruit supply series, using current frozen November2026 workbook values for2022–24. Supply is not measured eating; that definition is explicit. Clementines/mandarins/satsumas share one correct identity. Complete source cells, cutoff and scope are in content/nature-board-corrections/REVIEW-FRUIT.md and fruit-r4-proof.json.

December19 appends genuinely new NAT916, The Human Body, with four new questions and a natural FDA nine-allergen board. No twenty-food author-selected recall menu. Source replay28 claims/15 references, all9 names/65 aliases, four new body questions compared with37 frozen prior versions. Editorial limitations are recorded in REVIEW-BODY.md. Root completed both admitted editions on phone/desktop with correct answers and Give up:8 full sessions, duplicate group aliases, complete10/9 reveals, reload/review, matching server/client hash and server grades15/0. Agent separately completed three Body sessions including normal motion and a3/15 mixed result.

## Sports familiarity

Default2016 onward, recognizable players for an average player around30. Held21NFL/35MLB original queued editions, preserved their files and every past date, admitted20 modernized sourced additions. Rare recognizable exceptions include2004Boston. Final future runway39NFL/25MLB. All64 revised future sports editions completed at phone/desktop sizes:128 full sessions. Full evidence/editorial basis and immutable-calendar guards: content/sports-recency/REVIEW.md.

## Combined validation

292 Node unit/API checks pass;15 original publication mutation checks,12 sports-calendar mutations and8 Nature mutations pass. Publisher checks, source/picker replay, protected116-payload audit, original80-publication receipts and clean migration replay pass. Real-client guest save and daily-four database rules pass locally, without hosted writes or real emails.

The broad Chrome sweep ran543 cases:516 passed initially. Remaining failures came from legacy tests using the moving real date (four-game fixtures encountered the six-game launch), a future-calendar case without its chosen-four fixture, a removed combobox role on recall-only boards, and one trace-output collision with a concurrent run. Fixed deterministic dates/timestamps, explicit selections and the correct input locator; reran all affected groups:71 account/home/leaderboard cases,8 calendar cases and15 motion/ranking cases pass. The new Nature8 and guest16 also pass. This is a sweep plus targeted final reruns, not a claim that one pristine543-case invocation passed. Local Chrome phone viewports are not physical iOS Safari tests.

## Exclusions

Unfinished weekly History/Pop drafts and private earlier replacement prototypes are not scheduled or deployed here. No current-day question/answer, already-earned score, scoring rule, table/RLS definition, hosted credential, account setting or email send changes. Archived past facts remain available unchanged. Deploy the explicit reviewed commit chain against latest main; never merge an entire unrelated worktree.

## Loading-layout follow-up

The user reported that the home skeleton no longer matched the loaded page. Confirmed on phone and desktop: tall cards became compact completed-score rows, and desktop changed from a 1000px/two-column layout to a 680px summary. Returning loading states now reuse the last presentation for the same Pacific day and account: chooser, playing, or completed. The loading module stores only presentation IDs, editions and streak visibility, never score values; account progress and selected games still use their existing sources. Existing accepted same-account history can provide the first layout hint. Different-account, old-day and stale-edition hints are ignored. A new device without local layout/history uses a neutral loading view until its account data is known.

The critical layout helper loads before page content and initializes the skeleton before deferred home code. Known game metadata remains clickable with Open, and valid cached progress retains Review while history sync runs. Total points never flash an invented zero. The public static markup now includes all six launched games. No current question, scoring rule, API authorization or saved-result logic changed.

Validation records and desktop/mobile screenshots are in `outputs/loading-layout/`; the new browser suite measures the completed-page column width and game/leaderboard positions at 320/390/1280px and checks the picker, unfinished state, slow script/sync and account/day isolation. Existing homepage, guest and leaderboard flows are included in regression checks.

Final loading follow-up verification:301 unit/API tests and106 affected browser checks pass. Includes pre-script account-navigation space, stale-edition hints, cached Review versus unknown Open links, and initial loading before the home script. Completed-view game-list and leaderboard coordinates match within2px at320/390/1280px. Separate 13-case clean migration replay and protected116-payload/publisher audits pass. No physical iPhone Safari test is claimed.
