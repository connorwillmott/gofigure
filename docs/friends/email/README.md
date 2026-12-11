# Sign-in email

Subject: `Your Go Figure verification code`

Apply `sign-in.html` to both Supabase Auth templates: Confirm sign up and Magic link or OTP. Supabase supplies the same contiguous numeric `{{ .Token }}` in the main body and final domain line. Never embed a real code in this repository.

The website uses one native input with `autocomplete="one-time-code"`, numeric input mode, and room for the configured eight digits. Keep copy/paste and manual submit as fallbacks.

Gmail's published email markup types do not define a verification-code schema. Do not add invented JSON-LD or claim its Copy code card can be forced by sender metadata. Clear verification wording, an unbroken code, and authenticated delivery are the compatibility baseline; physical-client behavior still needs testing.

Apple documents Mail-to-Safari code autofill and the one-time-code input attribute. The final `@www.playgofigure.com #code` line adopts Apple's domain-bound message syntax as an additional compatibility measure. Its formal domain-bound documentation covers SMS, so this is not a guarantee for email. It matches the canonical production host, not localhost or preview hosts. Email must reach an account available to the supported Mail/AutoFill workflow.

References:
- https://developer.apple.com/documentation/security/enabling-password-autofill-on-an-html-input-element
- https://developer.apple.com/documentation/security/enabling-autofill-for-domain-bound-sms-codes
- https://www.apple.com/mideast/ios/ios-17/a/pdf/iOS_All_New_Features.pdf
- https://developers.google.com/workspace/gmail/markup/reference

December 7 checkpoint: baseline email delivered via the actual app to the user-approved inbox (Resend message ID `01a25458-bd03-782b-99ab-33679c261d3e`). The revised template in this directory is now saved in both hosted Supabase templates; previews match. Physical iPhone/Gmail recognition checks remain pending. No new test email sent for this revision yet.

Local typography revision: sign-in and friend-request emails now use Avenir Next, Helvetica Neue, Arial with the same bold brand heading and yellow button styles. Both hosted Supabase sign-in templates now use these reviewed styles. See lib/social/email-style.js for shared style values and tests/friend-email.test.js for parity checks.
