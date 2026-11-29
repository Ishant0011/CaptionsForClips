# Launch privacy and operations

Keep production uploads off until the steps below are verified. Set
`CLIPCAPTIONS_PUBLIC_UPLOADS=enabled` only after review. The production
API also requires the operator and monitored privacy and copyright addresses.

## Before accepting uploads

1. Review Privacy and Terms against the operator, markets, eligible users,
   actual processors, and backup and deletion schedules. Record the operator's
   identity and monitored inboxes in the deployment. The upload attestation is
   an 18+ self-declaration shared by all sign-in methods. Review account
   eligibility and provider data collection before opening registration.
2. Apply the launch privacy migration in staging. Deploy the updated worker
   alongside the API. Stop old worker versions and allow in-flight storage
   requests to drain. Verify worker connectivity, deletion progress, and alerting
   on rows past their scheduled deadline.
3. Use disposable accounts for ready, failed, pending TUS, and actively
   processing projects. Verify originals, previews, captions, and every export
   are inaccessible after deletion, then verify the worker physically removes
   all media. Account deletion requires a recent sign-in. Verify this with each
   enabled provider and verify account removal and preset cleanup. Already-issued
   bearer media URLs may work until their short expiry or the first storage sweep.
4. Confirm the live transcription provider, region, retention, and settings
   with that provider. Document and review the actual schedule for Supabase
   backups, failed or abandoned uploads, security logs, reports, and processor
   copies. The cleanup worker performs a final sweep after the open upload
   session window. Do a restore test and verify deployment-specific TUS expiry.
5. Inspect production browser requests from homepage through editor. Keep
   fonts hosted by ClipCaptions. Keep session replay off and check hosting,
   tag managers, and third-party widgets for injected replay scripts.

## Copyright operations

Review new cases in Security Console → Copyright inbox. Status changes require fresh owner MFA.
Restrict case data to authorized reviewers. Record receipt, the decision, the
notice given to affected users, and any restoration decision in your case
record. Review notices for completeness. Apply takedowns, notify uploaders,
and process counter-notices according to the applicable jurisdiction.
Maintain and apply a reviewed repeat-infringer policy. Monitor the queue and
contact inbox. Public intake is not a substitute for staffed review.

If seeking U.S. Section 512 safe harbor, confirm applicability with counsel,
register an agent with the U.S. Copyright Office, and publish the agent's
registered contact information. The application does not register an agent.

## When activating marketing or billing

Keep promotional sending disabled until the sending provider is configured
with a valid postal address and working unsubscribe links backed by a
suppression list. Test opt-outs and transactional separation.

Before enabling recurring billing, disclose price, interval, renewal,
trial conversion if applicable, and cancellation terms beside the purchase
button. Record affirmative consent, send a receipt, and implement and test easy
online cancellation. Review market-specific consumer rules before launch.
