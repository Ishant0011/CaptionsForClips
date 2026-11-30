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

## Security review branch

The web app denies new upload initialization and finalization unless
`CLIPCAPTIONS_UPLOADS_ENABLED=true` is set on the server. Leave it unset for
review. The two endpoints respond with a private, non-cacheable 503 when
paused. This switch does not revoke previously issued Storage access or stop
bytes sent directly to an existing TUS upload. To contain an incident, also
review pending object grants and access with the Storage operator. Do not
change bucket policy on production during review.

Set `CLIPCAPTIONS_WORKER_PAUSED=true` in the worker process environment and
restart workers to stop new queue claims. Drain or gracefully stop active
workers first. Pending database jobs remain available for an authorized
restart. Neither switch is a usage ledger or a spending reconciliation system.

Deepgram requests include `mip_opt_out=true` and reject redirects. The endpoint
is still the global endpoint. Verify staging request logs in the provider
dashboard, confirm the real account's region and retention settings, and
avoid promising data residency from the request flag alone.

### Operational recovery

- **Pause:** turn off upload initialization and finalization in the web
  environment, then pause workers. Verify both POST endpoints return 503 and
  worker logs show the queue pause before confirming containment.
- **Rollback:** keep the ingress closed and workers paused. Roll back the web
  and worker together after checking job and schema compatibility. Older web
  builds lack this application gate, so require infrastructure-level upload
  containment before rolling back to one. This branch has no schema migration.
- **Rotate keys:** use the Supabase and vendor dashboards to issue replacement
  credentials, update server and worker secret stores, verify staging, then
  revoke the old credentials. Review outstanding signed links separately.
- **Restore:** restore into isolated staging with uploads and workers paused.
  Reconcile deletions and object inventory before allowing access or queue
  claims. A durable deletion ledger and restore reconciliation remain open.
- **Monitor:** configure deployment alerts for queue age, repeated failures,
  provider spend and storage growth. Dashboard access and staging alert tests
  are needed. Keep media, captions, filenames and signed URLs out of alerts.

### Remaining engineering

Implement atomic account byte/minute/export and concurrency reservations.
The current request rate limiter and queue lease checks are useful, but do
not cover these budgets. The worker byte check runs after Storage download
and does not cap download-time memory. Deployment CPU, memory, disk and
egress isolation still need validation. Add durable project/account deletion
with tombstones, attempt fencing, retryable cleanup and redacted audit events
before exposing Delete actions. Validate RLS and RPC execution under two
ordinary staging accounts before widening access.
