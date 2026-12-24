# Avatar store — local production preparation

Catalog v5 introduces four wildcard packs. The original store launched with different pack contents.

The user approved production plumbing and flow mockups, removed Shiny Boost, retained the distinct shiny colors, and chose future avatar releases as the reason to return after completing a collection. Result cards should feel celebratory.

## Player flow

Profile → Avatar store → Preview pack → Open → See the avatars → Use avatar or return to the store. Collection is always available outside an opening; it shows owned pictures before the free presets and locked pictures. There is one explicit confirmation of the XP price before spending. Wildcard means any rarity. Pack details disclose the current wildcard odds and the 0.5% shiny chance per avatar.

The opening uses a brief pack tear, staggered card flips, character bounce and small bursts. Legendary cards get yellow; shiny cards retain the prototype's hot pink/purple look and reveal last. The final cards stop moving and offer **Use avatar**. Reveal all skips the sequence. Reduce Motion shows the results immediately, including if the preference changes during the sequence. No sound or vibration is added.

Available XP is lifetime XP plus store bonuses minus the server’s spending ledger. Spending never subtracts lifetime XP, level, game scores or leaderboard points. The existing twenty free pictures, initials and photo uploads remain available. There are 83 collectible pictures; a shiny unlock includes access to its normal version too.

| Pack | Cards | XP | Common | Uncommon | Rare | Legendary |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Common | 3 wildcards | 80 | 88% | 9% | 2.5% | 0.5% |
| Uncommon | 1 Uncommon + 2 wildcards | 125 | 88% | 9% | 2.5% | 0.5% |
| Rare | 1 Rare + 2 wildcards | 200 | 78% | 16% | 5% | 1% |
| Legendary | 1 Legendary + 2 wildcards | 500 | 60% | 27% | 10% | 3% |

Odds apply to each wildcard. A pack contains three distinct designs drawn from all eligible avatars, including previously collected ones. Every card rolls shiny independently at 0.5%. A repeat never downgrades an existing shiny. The collection shows the total pulls per design on the base tile when that number exceeds one. The shiny tile equips the alternate appearance. A full collection can still open packs. The old direct Uncommon option is retired.

For v5, ship the compatible API, store, game engine and badges together. Then apply `20261224005903_wildcard_avatar_packs.sql` followed by `20261224010213_store_achievement_stats.sql`. Old unspent previews expire while debited receipts remain readable. If a rollback is needed, pause purchases and keep the new receipt reader, wallet and inventory data.

A short **New!** announcement offers **Visit store** / **Not now** on the home page or scorecard once the page settles. It shows three example avatars, including a labeled shiny. It is account-scoped, skips anyone who has visited or previewed a pack, and stays dismissed across devices. It waits for achievement celebrations, other dialogs and text entry; it never appears during a round. Guests and disabled/paused stores are excluded. The old picture announcement is suppressed while the store is enabled, avoiding two avatar introductions.

## Fictional ad breaks

Players may watch unlimited 15-second spots for 15 store XP each. Every view independently samples all 36 spots. No advertising scripts or third-party requests are involved. The app only sends a claim after 15 seconds of visible playback. Closing the spot returns to the store without a claim.

The service starts one active view per account and checks elapsed time, ownership and expiry on completion. A new start replaces an unfinished one. The latest receipt can be checked again after a network failure. Earlier tokens cannot pay twice. This is a time check, not independent proof of viewing. A paid provider must have its own verified completion flow.

## Server design

`api/social.js` verifies the existing account/session and refreshes XP through the existing server profile calculation. Requests carry only pack choice, a server quote ID or an owned-avatar choice. Browser-supplied XP, prices, drop results and Boost fields are rejected.

Migration `20261222163734_avatar_store.sql` adds private catalog, settings, wallet, quote, receipt, inventory and notice tables. RLS is enabled and browser roles have no table or store-function access. Actual page visits use a separate authenticated POST, so the picture picker reading inventory does not count as a store visit. Announcement claims and visits do not touch XP or create purchases. Store functions are security invoker, have a fixed empty search path and are executable by service_role only. Only the migration owner can alter catalog/rollout fields; the service has a no-op identity-column grant needed for PostgreSQL's row-share lock.

A purchase locks the catalog control row and account profile, validates the ten-minute quote against the current catalog/inventory revision, checks server XP, selects three cards, writes a receipt/inventory and debits the wallet in one transaction. The quote ID is the idempotency key. Retries return the original receipt, even after expiration or a pause. A failure midway rolls the transaction back. Cosmetic drops use PostgreSQL `random()`; no client seed or roll is accepted.

The UI persists an unconfirmed quote ID per account in session storage. A lost response offers **Check opening**, prevents another purchase and retries the same ID. Reloading restores the confirmed receipt; no new roll or debit. Account-change guards prevent delayed responses showing another account's collection. Equipping uses the existing avatar-version conflict check and photo cleanup. Account deletion removes store-only data through the profile foreign keys.

Launch switches:

- API: `GOFIGURE_AVATAR_STORE_ENABLED=true` is required.
- Client: `GoFigureSocialConfig.avatarStoreEnabled=true` is required.
- The database also starts with `purchases_enabled=false`; this is the spending pause switch. It preserves collection/equipping/receipt recovery when the API stays enabled.

## Review locally

```sh
npm run review:avatar-store
```

Open `http://127.0.0.1:8773/profile/`. Use `alex@example.invalid`, code `123456`. This is an in-memory database with fictional XP and no email or hosted requests. `sam@example.invalid` has a disclosed, forced-shiny fixture in the last pack, solely for visual review; production has no forced-roll control. Restarting the server resets these accounts.

Review captures are in `outputs/avatar-store/`: phone Profile, shop, price preview, reveal, results, equipped picture, collection and shiny; desktop results/collection; `pack-opening.mp4`. Captures and local test sessions are ignored by Git. The original prototype remains on its original branch and in `work/store-and-autocomplete`; it is not part of this implementation.

## Verification

- `npm run test:unit`: 415 passing unit/API checks across the app.
- `npm run test:avatar-store-db`: 19 passing local PostgreSQL-compatible cases: grants/RLS/invoker settings, trusted XP, pack recipes, one-charge retries, stale quotes, cross-account isolation, expiry, pause, rollback, shiny ownership, avatar conflicts, deletion, full collection/ledger reconciliation, future releases migration over existing photos/presets/XP, and once-per-account notice/visit state.
- `AVATAR_STORE_BROWSER=chrome npm run test:avatar-store-browser`: 21 passing isolated Chrome browser cases, including 320/390/1280px flows, reload/recovery, double taps, stale previews, insufficient funds, shiny equip, staggered animation, live Reduce Motion changes, the announcement at phone/desktop widths, cross-device dismissal/visit suppression, quiet offline retries and priority for active play/other dialogs.
- Existing avatar migration checks pass, as do the separate upload/crop/save/cancel/account/public-profile/leaderboard browser checks at 320/390/1280px.
- Browser and database checks are wired into the existing GitHub validation workflow for a future approved release.

PGlite serializes its connections. A separate PostgreSQL 17.12 runner passed seven real multi-connection scenarios: same-quote retries, different-quote balance races, avatar-version races, purchase/pause, catalog changes, deletion and announcement claims. Hosted transaction checks passed with every test write rolled back. Chrome mobile emulation is not physical iOS Safari or Android hardware; no physical-device verification is claimed. All 889 shared browser cases pass. The curated catalog has 860 newly executed, hash-bound phone/desktop correct/mixed playthroughs; the handoff catalog has 152 passing playthroughs. Daily questions and schedules are unchanged.

## Approved release procedure

1. Apply the migration to a disposable/staging Supabase project. Inspect the actual diff and security/performance advisors. Check an existing-account upgrade. Keep spending off by default. The migration was applied with purchases off; hosted profiles and all 686 saved results matched their pre-migration checksums.
2. Test real independent connections/devices: same quote submitted simultaneously; two different quotes racing near the available balance; two tabs equipping; deletion/pause/catalog release racing an opening; lost response and reload. Reconcile receipts, wallet and inventory after each case. Check physical iPhone Safari and Android, including keyboard/focus and Reduce Motion. Run the full repository release checks against the final artifact. The legacy handoff UI test now uses the deployed expanded autocomplete population when choosing prefixes; both 76-flow modes pass.
3. Deploy the migration and shared assets/API with both launch flags off. Verify existing free presets/photos, profile/leaderboard display and account deletion. Then enable the client/API in a controlled test and open spending only after confirming receipts/equipping on the hosted setup. Do not create a browser service key.
4. After approval, enable spending for players. For rollback, pause purchases and keep owned-avatar rendering, collection and receipts; do not delete tables or refund/re-roll by altering historical receipts.

For future avatars, append artwork and unique IDs in the shared renderer and a new catalog migration. Existing IDs and rarity tiers are immutable. Catalog mutations automatically advance the version and invalidate old previews; ship the matching client version. Keep receipts, ownership and lifetime XP unchanged. Add the new artwork before opening the updated catalog to purchases. No automatic reset when a collection is complete.

The hosted migration version is `20261222163734`, matching the repository filename. Security advisors report no new warnings: the private service-only tables intentionally have RLS with no browser policies. Performance advisors show no new unindexed foreign keys. Existing unrelated advisories are unchanged.

## Store XP and milestones

Every completed daily game, including a game played for fun, adds 10 XP plus its points. Each distinct Pacific play date adds 10 XP. Each non-cosmetic achievement family adds 25 XP once. Every 100 lifetime XP adds a level starting at Level 1. Store bonuses only increase the spendable balance.

| Badge | Progress | Levels |
| --- | --- | --- |
| Commercial Break | Completed ads | 5, 25, 50, 100 |
| One More Quarter | Mini-game runs in claimed sessions | 5, 25, 100, 250 |
| Lost Track of Time | Active mini-game minutes in claimed sessions | 10, 30, 60, 180 |
| Seeing Double | Most copies of any one avatar | 2, 5, 10, 25 |

The game replay counts retries as runs. It ignores paused gates, time between balls and game-over screens. Only the final successful claim adds counters. Earlier accounts receive one copy per inventory row and one run per recorded game best. Accounts with ad-only rewards get their full view count. Mixed rewards retain one confirmed ad when a receipt exists. Earlier playtime was never stored.

## Collection achievements

| Badge | Unlocks |
| --- | --- |
| First Glimmer | First player to unlock a shiny, once globally |
| That’s Shiny | Any shiny avatar |
| Common Collection | 1, 5, 10, 18 distinct Common avatars |
| Uncommon Collection | 1, 3, 6, 12 distinct Uncommon avatars |
| Rare Collection | 1, 3, 5, 8 distinct Rare avatars |
| Legendary Collection | 1, 2, 4 distinct Legendary avatars |

Counts come from confirmed private inventory. Starter pictures are excluded, and a shiny is one owned avatar in its original rarity. Collection badges do not award XP: spending XP cannot create new XP. Existing purchases count immediately after the migration is applied. First Glimmer backfills to the earliest existing shiny; exact-time ties use stable receipt/account/avatar IDs. A deleted winner's unique claim stays reserved.

The new migration adds a claim trigger and inventory counters, preserving the existing server-only permissions and all old statistics. Opening, receipt, odds, prices and wallet logic stay unchanged. Profile/public badges use the shared renderer, tiers, privacy settings and notice acknowledgments. A store notice waits until the card reveal finishes and respects Reduce Motion. Apply the new migration before deploying the versioned achievement assets. The approved hosted migration is `20261222195040_avatar_collection_achievements`; a rolled-back deployment check verified counts, one-charge retries and unchanged lifetime XP without retaining a test account or purchase.

`npm run test:avatar-store-db` now also runs `tests/avatar-collection-db.test.cjs`; the store browser configuration includes the dedicated achievement flows. The optional real-PostgreSQL runner has an eighth independent-connection scenario for first-shiny claim competition and transaction rollback. Review images: `outputs/avatar-achievements/first-shiny-390.png` and `collection-1280.png`.

## Catalog 2

Deploy the versioned artwork and store first. The client shows 42 earnable avatars on v1 and 52 on v2. Verify the deployed renderer before applying the single ten_pack_avatars insert. The catalog trigger advances v1 to v2 once. Older clients must refresh and stale previews cannot spend. Verify 20 free presets and 20 Common, 14 Uncommon, 11 Rare and 7 Legendary drops. Collection achievement milestones remain at their original thresholds. Keep the v2 artwork available for owners after activation.

## Exclusive gift

Deploy the v3-compatible client before applying the isolated exclusive_avatar migration. It accepts v2 until the catalog changes. A single disabled Exclusive entry cannot be a free preset, purchase, pack drop or shiny. The gift is separate from pack inventory and returned only in its owner’s store state. The existing equip trigger checks the private entitlement on both profile write paths. Deleting the account retires the unique slot.

The migration assigns no player. Grant separately in a transaction using a verified, locked profile, insert once on the avatar primary key and abort on a mismatched owner. Never put recipient identifiers in the repository. No wallet, receipt or profile edits are required.

## Catalog version 4

Ship the updated artwork, API and store together before running `20261223200631_one_of_one_packs.sql`. Verify that v3 still shows 52 pack avatars. Then apply the migration in one transaction. Its guarded catalog insert advances v3 to v4 and expires earlier previews. An old client must refresh before buying. Confirm 83 regular pack designs (32 Common, 24 Uncommon, 18 Rare and 9 Legendary), the same 20 free presets and four Exclusive entries. The private gift remains outside every pack. If a rollback is needed after the insert, pause purchases and retain the v4 renderer, ledger and claims.

Each pack rolls once for a bonus. The odds are 1 in 10,000 per pack while designs remain, split evenly across the unclaimed designs. Shiny rolls and regular pack pricing stay unchanged.

The purchase trigger records at most one bonus per receipt. The unique design key prevents double awards. Deleting a winner clears the account and receipt references while keeping the design retired. The receipt includes an optional `oneOfOne` ID and the owner sees the avatar in `gifts`. Regular inventory, achievements and the collection denominator exclude these bonuses. The store reports availability without identifying winners.

The local SQL and browser tests simulate wins without a hosted account. The PostgreSQL concurrency test includes two simultaneous successful rolls for the last design. No production endpoint accepts a requested winner, odds or an extra roll.

## Mini-games

Apply `20261224004136_store_mini_games` before deploying the store. The wallet has one active mini-game session per account, a private best for each game and one completed receipt. Starting another mini-game replaces an unfinished one. Choosing a game and starting it are separate actions. Timed ads retain their own session.

The browser submits relative input ticks and steering positions when the player claims XP. The service replays the same fixed-step simulation with the session seed and rejects claims faster than elapsed time. Long runs use bounded batches. Only server-generated checkpoints and the final receipt are stored. A saved checkpoint or last receipt can be retried. This verifies scoring and elapsed time but cannot prove a human made the moves.

Plus Ones pays 1 XP per 10 guests added. Brickfast pays 1 XP per brick plus 10 per cleared board. Fossil Fuel pays 1 XP per jump. Only the bonus balance increases. No game writes to lifetime XP, daily scores, levels or rankings. A run ends at zero guests in Plus Ones, on the third missed ball across boards in Brickfast, or on hitting a rock in Fossil Fuel. Retrying keeps earned XP and resets the individual run for personal bests. Closing the game with the × button after scoring also claims the reward. Leaving the page before claiming can discard the run.

Run `npm run test:unit`, `npm run test:avatar-store-db` and `npm run test:avatar-store-browser`. For rollback, revert the frontend and API together. Leave the additive columns and credited balances intact.
