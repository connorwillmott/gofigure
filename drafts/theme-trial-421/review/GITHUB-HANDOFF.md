# GitHub handoff verification — December 19, 2026

The review branch contains all 421 complete game payloads, 421 readable question sheets, and the full reveal/extra-info text for all 2,105 rounds. Export/hydration preserved the canonical hash of every full payload and every reveal record. Shared sports catalogs are factored out only to make the files easier to review. The 360 previous payloads are retained for UI comparison.

Checks rerun in this isolated checkout: lossless payload/reveal validation; 3,368 scorer assertions; 1,202,447 exact catalog-entry checks and associated aliases with zero problems; offline restoration/checksums for 218 source snapshots plus the frozen 2026 NFL file; numeric comparison/ranking/cutoff checks; and 14 full correct/mixed phone/desktop playthroughs across all six categories. Those playthroughs assert the full opener and odd-round reveal text, including Pop 02's ensemble-cast explanation. Original all-421 mobile coverage and broader source limitations are retained in REVIEW.md.

The review branch starts from current main 457e8510d6b54bb7b3a16e40c1b1c439e2aa5f38. Only drafts/theme-trial-421 and one branch-specific deployment-disable entry in vercel.json are added or changed. Existing production game files, schedules, account data and production settings are unchanged. No merge, PR review request, publication or deployment was performed.

Run the commands in README.md to reproduce the review preview and checks. These remain drafts requiring independent editorial and factual review.

The 45.9 MB optional raw-source cache remains local after the connector had trouble transferring the larger evidence files. The branch includes all game/reveal data, exact input catalogs, preview assets, source URLs, frozen snapshot checksums and numerical evidence. No draft content or reveal explanation was omitted.
