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

## Direct Storage admission migration

`20261130000100_storage_upload_admission.sql` adds a database switch and
restrictive INSERT and UPDATE policies for authenticated writes to the
private media bucket. The switch starts closed. Opening it in approved
staging also requires the web endpoint switch. A write must still match
the original owner policy and an exact, owner-scoped pending allocation
created within 24 hours. The window is fixed for this review.

Apply only in disposable staging and test anonymous, two ordinary accounts,
fresh and expired allocations, and an in-flight TUS PATCH after closure.
A policy check on a Storage object mutation does not establish when the
Storage service authorizes or reauthorizes a resumable transfer, or how many
bytes its staging layer accepts. Until those tests pass, keep the switch
closed. The migration does not implement byte reservations or cover
service-role writes. Keep the private schema out of exposed API schemas.

For rollback, first stop admission and workers. Keep a separate
infrastructure gate closed if removing these policies. Then drop
`media_admission_insert` and `media_admission_update` on `storage.objects`,
followed by the helper function and its configuration table. Do not drop
the existing owner policies.

## Boundary inventory and remaining evidence

| Asset | Entry point and boundary | Source defense and unresolved evidence |
| --- | --- | --- |
| Projects and captions | Browser to Next.js and direct PostgREST | Server ownership checks and owner RLS coexist. Exercise anonymous, owner, unrelated, suspended and deleted accounts in staging. Audit function grants against the deployed catalog. |
| Private bytes and egress | Browser TUS and signed Storage/CDN URLs | Private bucket, project-scoped object paths and pending allocations. Test direct TUS, replay and byte limits separately from API finalization. Measure signed-link expiry and CDN TTL separately. |
| Session and recovery | Next.js and direct Supabase Auth endpoints | Route CSRF, return-path allowlist and request throttles. Confirm cookie refresh caching, logout, SMTP, bot controls and MFA in staging. |
| Decoder and jobs | Storage download to worker and native media tools | Lease attempts, subprocess environment allowlist, local protocols and runtime limit. Worker coordinator and decoder still share an OS identity and filesystem. Verify container isolation, egress denial and resource limits before opening uploads. |
| Provider data and credits | Worker to Deepgram and Next.js to AI Assist | Provider credentials are server-side and Deepgram opt-out is sent. Validate deployed region, retention, request logs and real quota enforcement. |
| Deployments and previews | CI, hosting, Auth callback URLs and edge | Read-only CI permissions and local secret scans. Inventory deployed aliases, default hostnames, Supabase endpoints and preview access in dashboards. No app Realtime channel or Server Action was located in this source pass. |

Map the deployed checks to ASVS authentication, authorization, file handling
and configuration requirements, plus the API Security authorization and
resource-consumption categories. Record measured results instead of treating
static code inspection as staging evidence.
