# Optional player pictures

The user approved production release on December 14 after the local visual review, including ten illustrated avatars and photo upload. The baseball option is removed. This integration is based on production commit `79b6e12` and preserves the loading-layout and Your four spacing fixes.

Initials are the default. Your profile picture and Account settings open the same editor. Choose an illustration, switch back to initials or upload a photo; Cancel leaves the picture unchanged. JPEG/PNG/WebP files up to 8 MB are decoded locally, cropped with drag/arrow keys and zoom, and re-encoded as a 256px JPEG without original EXIF. A native-image fallback supports browsers without createImageBitmap. No new signup step, image provider or runtime dependency.

A shared renderer serves compact, expanded-in-page and standalone leaderboards and own/player profiles. Broken photos fall back to initials. Existing filters, score disclosures, scores, streaks and game selections are preserved.

## Server controls

- The verified account supplies ownership; browser requests cannot choose an upload path or actor. Every photo uses a new public-player-ID/random-UUID path, and a version check rejects concurrent stale edits.
- Private `gf-avatars` bucket; 96 KB JPEG limit; restrictive policy denies browser-role access to this bucket while preserving unrelated buckets. Six service-only, security-invoker functions use a fixed search path. Signed URLs expire after five minutes; already issued URLs may remain valid until expiry.
- Five photo upload attempts per ten minutes, checked before storing bytes. Preset/initials changes retain the existing account request limit.
- Successful replacement removes the previous photo; failed saves remove the just-uploaded object. Unreferenced objects older than 24 hours are collected in bounded batches on later picture changes. Fresh and currently selected objects are excluded.
- Account deletion takes a two-minute, self-expiring avatar-write lease, deletes the owner's photos, then revokes sessions and deletes Auth. Failed cleanup preserves the account/session and releases the lease. An in-flight upload cannot become current after the lease starts. Interrupted uploads are covered by orphan cleanup.
- No original image, filename, signed URL or email address is sent to analytics.

Migration `20261214211223_player_avatars` was applied before clients. Live verification preserved all 248 saved results and 12 daily selections; all 18 existing profiles retained initials, with no upload-rate entries. Private bucket limits, restrictive policy and all six functions' service-only grants were verified. Source SQL and a receipt are checked in with the release.

## Verification

314 unit/API tests pass, including upload validation/limits/conflicts, actor isolation and account-deletion ordering/failures. Full isolated migration replay checks preset/path ownership, visibility/blocks, quota reset, deletion locking, private bucket settings, restrictive policies and orphan eligibility. Existing clean-social and chosen-four database checks pass.

106 combined account/home/leaderboard browser checks pass. A separate 43-case run covers the Linux-CI phone-height fix, loading alignment and guest entry. Real local SDK/API/PostgreSQL tests cover preset/save/cancel/focus/reload, non-square photo crop/upload/reload, native-image fallback, all leaderboard views, and deletion returning 404 for the former photo. All accounts/files are fictional, with no hosted test writes, emails or scores. `node tools/test-avatar-session.cjs` repeats this flow automatically in CI.

Chrome phone/desktop viewports at 320/390/1280px were checked. The pinned WebKit cannot run on this macOS version, so no physical iPhone/Safari verification is claimed. The fallback decoder was tested explicitly in Chrome.

## Local preview

```
node tools/friends-server.js --demo --port=4275
```

Open http://127.0.0.1:4275/profile/ and use `alex@example.invalid`, code `123456`. The in-memory database and photos reset on server restart. Browser artifacts are local under `output/player-avatars/`.
