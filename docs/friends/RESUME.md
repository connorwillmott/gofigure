# Friends leaderboard handoff

Friends is publicly available at https://www.playgofigure.com/friends/ . Sign-in is optional; guests can keep playing all four daily games. Do not reset the database or change daily content as part of Friends work.

Read RELEASE.md for verification and remaining physical-device acceptance checks, IMPLEMENTATION.md for the architecture, and TEST-MATRIX.md for regression coverage. Check git status and preserve unrelated changes, including the existing deletion of the old prototype page.

Current product behavior: email-code sign-in, editable display names, All games + Today by default, individual-game and rolling seven-day views, shared account score history and streaks, private accepted-friend comparisons, and reusable seven-day invitations suitable for group chats. Invitations connect each recipient to the sender, require explicit acceptance, and can be revoked. Removed or blocked friendships cannot be silently restored. Account has a top close button and dismisses on outside tap or Escape.

Server credentials belong only in deployment settings. Never put them in source or ask for them in chat. The local review server supports sample mode and an explicit hosted-API mode; the latter changes real account data. Do not submit test scores to a real player account.

Validation includes unit/browser regression, clean migration replay, rollback-only hosted privacy checks, real sign-in and invite creation/revocation, and local capacity tests. Real cross-device and physical email AutoFill acceptance should be described accurately, not claimed from browser fixtures.

The reusable-invitation and Account-dismissal follow-up is being released; record the final deployment evidence locally after checking it. Internal operational details are deliberately excluded from this public handoff.

Player-network extension: read PLAYER-NETWORK.md for display-name search, opt-in earned-badge profiles, lifetime XP, explicit requests and Resend magic-link emails. Account sharing details are behind an info icon. The new service-only tables have deny policies, separate public IDs and deletion cascades. Do not include unrelated unpublished content/library work when releasing these files.
