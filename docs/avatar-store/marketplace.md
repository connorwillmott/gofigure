# Avatar marketplace rollout

Trading is off by default. The authenticated store supplies the actor, the server computes ownership, payouts and balances, and a trade is one transaction. A request UUID identifies a single intent. A retry returns its receipt. Profile locks in UUID order serialize both sides against pack openings, profile edits and other trades.

## Recovery

Before sending, the store saves an immutable copy of the reviewed intent in account-scoped session storage. Trading requires writable tab storage. Pending trades replace the editable form. Retry is explicit and reuses the original request and parameters. If the transaction committed, it returns its receipt without another transfer. If it never arrived, only a still-valid request can settle. Switching accounts hides the pending trade and the API verifies the expected account against the authenticated session. Reloading in the same tab preserves recovery. Closing that tab can discard the local retry record, so check fresh inventory, listings and wallet before issuing any new action. The server ledger persists.

## Economy and scope

Quick Sell pays **20 / 30 / 40 / 80** spendable XP per standard copy. The active catalog has 32 Common, 24 Uncommon, 18 Rare and 9 Legendary designs. Round 80 × 9 / eligible tier designs to the nearest 10. Prices are pinned so a new design cannot silently change a quote. Older receipts must match their pack quote and cover at least the prorated cheapest pack cost rounded to whole XP.

| Pack | Cost | First slot, then two wildcards | Wildcard weights C/U/R/L per 1,000 | All standard mean | Mean including shiny exclusion |
|---|---:|---|---|---:|---:|
| Common | 80 | Wildcard | 880/90/25/5 | 65.10 | 64.7745 |
| Uncommon | 125 | Uncommon | 880/90/25/5 | 73.40 | 73.0330 |
| Rare | 200 | Rare | 780/160/50/10 | 86.40 | 85.9680 |
| Legendary | 500 | Legendary | 600/270/100/30 | 133.00 | 132.3350 |

Each slot pays its weighted tier value × 0.995 because shiny rolls cannot be sold. A Common pack can return 120 with two standard Commons and a standard Legendary. Repeated liquidation loses at least 15.2255 XP per pack in expectation. Owned designs can repeat across packs, so completing or selling down a collection cannot concentrate the odds. Below three eligible designs in any tier all plans stop instead of redistributing weights. Check the plans again before changing the catalog or odds. Buying a discounted listing can benefit one player, but trades conserve total wallet XP and recycling consumes the underlying copy once.

* Starter pictures, gifts, unique bonuses, direct unlocks and shiny copies have no resale value. Transfers and cancellations add no pulls. A cheap resale followed by recycling is still bounded by the original issuance. Transfers move the exact seller price from spent to bonus across wallets. No real money, level or lifetime XP change.
* Suggested whole XP is 35 / 70 / 150 / 350 for an empty market. For n positive active listings of the same design it is the nearest integer to base × (1 + 0.2 / (1 + n)). No draft, historical or owned counts enter this estimate. It never commits a price.
* Both historical receipt shapes record id, tier and boolean shiny. Reconcile purchased counts plus completed incoming copies minus reservations and retirements with available inventory. Only provable standard units move. Keep the original shiny entitlement. Lost or unmatched evidence freezes affected stock. Recorded global counts include retained pack receipts at migration plus subsequent pulls, excluding direct unlocks. Previously deleted accounts cannot be reconstructed. No seller identities are sent to buyers.
* Listing removes a copy from available inventory. Cancellation returns it even with trading paused. Each copy can settle independently. The last worn copy switches to Cool globe and bumps the profile version. Prior earned peaks survive. Buyer and seller awards are cosmetic and acknowledged within settlement.
* Only the existing fictional house spots and verified games earn bonus XP. Never attach paid rewarded ads to this wallet, directly or through packs. A paid provider would require separate nontransferable accounting and policy review.

## Release procedure

1. Run the normal PR checks. Run npm run test:avatar-store-db, npm run test:avatar-store-browser and the isolated tools/test-avatar-store-races.cjs against a fresh local PostgreSQL database using its documented environment guards. Never point fixture tools at hosted data.
2. Confirm project and migration history by function signatures and actual schema. Do not repair history or bulk apply outstanding files. Take a backup and test the one migration in a disposable copy. Baselines 5 and 6 use the same pack shape. Stop on unknown catalog, incompatible schema, active paid ads or unexplained drift. Compare the enabled tier counts, pack plans and shiny probability with the economy table above. Stop on a mismatch and re-evaluate the returns. Check that the current achievement function has the expected collection keys. These preflight reads reveal no player details.

~~~sql
select catalog_version,purchases_enabled from gf_private.avatar_store_settings;
select tier,count(*) from gf_private.avatar_catalog where drop_enabled
and tier in ('Common','Uncommon','Rare','Legendary') group by tier;
select pack,gf_private.avatar_store_plan(null::uuid,pack)
from unnest(array['common','uncommon','rare','legendary']) pack;
select position('random()<0.005' in replace(pg_get_functiondef(
  'public.gf_avatar_store_purchase(uuid,uuid)'::regprocedure), ' ', ''))>0 as expected_shiny_roll;
select to_regprocedure('gf_private.avatar_achievement_counts(uuid)'),
       to_regprocedure('gf_private.avatar_current_counts(uuid)'),
       to_regprocedure('public.gf_market_state(uuid)');
select count(*) as unrecognized_items from gf_private.avatar_purchases p
cross join lateral jsonb_array_elements(p.items) x
left join gf_private.avatar_catalog c on c.id=x->>'id' and c.tier=x->>'tier'
where c.id is null or jsonb_typeof(x->'shiny') is distinct from 'boolean';
select count(*) as mismatches from gf_private.avatar_inventory i
full join (select p.user_id,x->>'id' avatar_id,count(*) n,bool_or((x->>'shiny')::boolean) shiny
from gf_private.avatar_purchases p cross join lateral jsonb_array_elements(p.items)x group by 1,2) r
using(user_id,avatar_id) where i.copies is distinct from r.n or i.shiny is distinct from r.shiny;
~~~

3. Release the compatible app/API, verify the ordinary store and existing earning options. Missing market RPCs leave the existing store available. Apply only 20261226203000_avatar_market.sql atomically through the authorized migration path during low traffic. The backfill locks purchases and inventory briefly, so use a bounded lock timeout and retry later on contention. This file leaves catalog versions, state, pack and unique-award functions alone.
4. Read back the unchanged baseline, disabled market gate, zero listings, grants and pull counts. Compare pull totals with retained nondirect pack item counts at the migration snapshot. Check both browser roles lack RPC and table privileges.

~~~sql
select catalog_version,purchases_enabled,market_enabled from gf_private.avatar_store_settings;
select (select count(*) from gf_private.market_events) events,
       (select count(*) from gf_private.market_listings where closed is null) open_listings,
       (select sum(pulls) from gf_private.market_pulls) recorded;
select role_name,has_function_privilege(role_name,'public.gf_market_trade(uuid,uuid,jsonb)','execute'),
       has_table_privilege(role_name,'gf_private.market_events','select')
from unnest(array['anon','authenticated']) role_name;
~~~

5. Only the release owner enables trading with
   `update gf_private.avatar_store_settings set market_enabled=true where id and purchases_enabled and catalog_version in (5,6) returning catalog_version,market_enabled;`
   Verify a signed-in, no-spend store view and an empty marketplace. Do not seed listings.
6. Pause with `update gf_private.avatar_store_settings set market_enabled=false where id returning market_enabled;`
   Keep the compatible API and client for outstanding cancellations. Do not drop trade history, revert inventory columns, reverse settled trades or change catalog versions. Drain open reservations before retiring the compatible client. Monitor listing volume and RPC latency before scaling beyond the current unpaginated store.
