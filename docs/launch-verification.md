# Launch verification

Run these checks on a dedicated staging deployment with disposable media and two ordinary accounts. Keep production upload access and migrations unchanged during review.

## Existing control paths to verify

- Session verification uses Supabase Auth. Project, revision, export and media access should be tested with both accounts and an expired session.
- Upload initialization assigns an object path. Finalization verifies the asset owner, project and storage size. Exercise interrupted resumable uploads, duplicate finalization and worker rejection at size, duration and stream limits.
- Review the existing durable request rate-limit policies and queue retry settings. Request limits alone do not establish a durable usage budget. Verify release and idempotency behavior before adding usage reservations.
- Test signed links for expiration and storage isolation. Inspect cache and response headers, logs, and provider requests for raw private URLs and credentials.
- The Deepgram adapter sends extracted audio to the configured Deepgram account when selected. Confirm the account, region, retention, model-improvement settings and other processors from the staging deployment before approving public wording.

## Deletion and retention

Deletion is still a launch blocker. Design an idempotent tombstone and cleanup job before exposing Delete actions. Block access and new work first, fence in-flight worker writes, remove all project artifacts through the storage API and data paths, and retry partial cleanup. Test queued and active processing, abandoned uploads, already-issued links, backups and third-party deletion. Record the owner-approved retention schedule and audit requirements.

## Owner decisions

Approve the operator, contacts, disclosure wording, vendors, retention, markets and any eligibility policy before publishing. Decide whether the sign-up flow must track accepted Terms versions. Review the copyright inbox workflow, counter-notices, repeat infringement and any designated-agent publication and registration with the owner. Configure `COPYRIGHT_REPORT_EMAIL` and `COPYRIGHT_INTAKE_APPROVED=true` only when intake is staffed and approved. Keep submissions in a restricted inbox; request only information needed to review the report.

Verify resource isolation and worker time, memory, CPU, and temporary-disk limits on the real worker platform. Add durable account budgets and alerts for unusual spend, repeated failures and stalled deletion before launch. Verify CSP, OAuth callbacks, storage, local fonts and absence of session-replay scripts on staging.

Marketing suppression and unsubscribe handling are prerequisites for marketing email. Renewal disclosure, affirmative consent and online cancellation are prerequisites for subscription billing.
