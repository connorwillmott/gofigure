# Google sign-in — December 15, 2026

Local implementation adds Google's official sign-in button to the shared account form, including guest save/sign-in dialogs. Email codes and token-hash magic links remain available, and guests can dismiss sign-in and keep playing. New accounts choose a display name before appearing on the leaderboard; Google profile names/photos are not automatically published.

The existing Supabase client uses PKCE with the same session storage key. The canonical callback is https://www.playgofigure.com/auth/google/. A fifteen-minute, tab-local context preserves the allowlisted return path, original Pacific date and save intent. Callback parameters are removed before analytics, authentication is exchanged explicitly, and existing guest-claim/account-scoping safeguards handle saved scores. No Google secret is shipped to browsers or stored in this repository. Supabase stores the client secret.

Hosted setup is complete for the Go Figure web sign-in OAuth client and Google provider in project aqjekzbyzlfxpvmsjvnx. Existing email sign-in stays enabled. Nonce checks and the email requirement remain enabled. Supabase redirects allow the exact Google callback alongside the existing email callback. Google requests basic sign-in identity only, without Gmail/Drive/contacts scopes.

Incoming support@playgofigure.com forwards to the owner's existing Gmail through Porkbun. Go Figure Support is an invite-only Google Group at playgofigure-support@googlegroups.com, with member-only conversation visibility and public incoming support email. No outbound support mailbox or delivery test is claimed.

Google branding has the website and /privacy/ URL saved. The user approved publication and deployment on December 16 after reviewing the sign-in and completed-day invitation screens. Google now visibly reports **In production**, with External users. The Google provider is enabled in Supabase. A matching privacy page and Privacy/Help links are included in this release. No new migration, user merge or score modification is needed. Real Google sign-in and same-email account matching remain final live verification steps after website deployment.

Validation: 357 unit/API tests; 69 Google/email/Friends/guest browser cases plus the two additional shared-modal/return-to-game cases (all nine Google-specific cases pass on final run); both content publishers and whitespace checks pass. Browser tests use mocked authentication and scores, including S256 challenge/verifier matching, cancellation, failed/copied callbacks, account-scoped storage, explicit friend acceptance and email fallback. Real end-to-end Google login remains to be verified after publication approval. Phone screenshots: outputs/google-sign-in/.

For rollback, set googleEnabled:false in dist/social-config.js and redeploy the frontend. Existing sessions and email sign-in are retained. Avoid deleting OAuth users/identities or changing accepted scores. If disabling the hosted Google provider is necessary, keep email enabled and leave existing user records intact.


## Branding follow-up — December 16
The user observed Google's technical Supabase hostname. Google Verification Center explicitly confirms branding is not yet being shown. The existing G_= icon was uploaded and saved; Verify branding was started. This is a separate verification/publish step from making the OAuth client available publicly. Add the homepage Privacy/Help links before completing verification. Do not claim Google is showing the brand until verified in the live flow. No paid Supabase custom domain has been purchased.


## Production checks and returning-player correction
The deployed Google update matched all20 changed public assets. Both providers are enabled; the real authorization endpoint redirects to the correct Google client and Supabase callback with basic email/profile scopes. Nine isolated browser cases pass against the live pages using mocked authentication. A read-only account lookup subsequently confirmed the user's Google and email identities belong to one account. No forced sign-out or real score submission was used.

Google's initial branding check identified unverified website ownership and a generic application label. With the user's explicit approval, one TXT record was added at Porkbun; Search Console visibly confirmed Ownership verified for playgofigure.com. The Google-only app label is now Go Figure – Daily Games, with the existing app icon saved. Google says to wait24 hours before retrying branding verification after domain ownership changes. Branding remains unapproved; this is a pending external review step, not a completed cosmetic fix.

The existing email/Google account can now be recognized through its saved play history on a fresh browser, so ordinary instructions and the already-played choose-four announcement are not replayed. Failed history lookups leave play/manual help available and do not open new-player instructions. No new tracking identifiers or database onboarding preferences were introduced.
