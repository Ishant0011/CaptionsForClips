# Launch verification

Run these checks on a dedicated staging deployment with disposable media and two ordinary accounts. Keep production upload access and migrations unchanged during review.

## ClipCaptions Staging results

The operator applied the 16 migrations from `security/public-launch` at
`a2e5b4f` to ClipCaptions Staging (`bomxxiahhqbpfqptnbsp`). The staging
SQL Editor returned `migration_count = 16`, `latest_migration = 20261130000600`,
`stored_gate_closed = true`, and `effective_gate_closed = true`.
The migration source declares `enabled default false`. The deployed column
default was not included in the SQL Editor results.

The checks below used the configured HTTPS origin for that exact Supabase
project, two disposable Auth accounts, and synthetic 24-byte pending
allocations. Local configuration had uploads disabled and the worker pause
flag set. These checks reached hosted Supabase. The deployed web gate and
worker runtime state were not independently verified.

| Check | Staging result |
| --- | --- |
| Anonymous access to synthetic project and asset rows | Passed. PostgREST rejected both reads with HTTP 401 and SQLSTATE `42501`. |
| Two-account isolation | Passed for PostgREST reads in both directions. Each authenticated account could see its own project and asset and could not see the other account's rows. |
| Closed database admission | Passed. The service-side bounded-upload HEAD RPC returned `null` for both valid owner allocations. |
| Direct write to the private media bucket | Passed. The anonymous client and the signed-in allocation owner both received HTTP 403 for the synthetic write. |
| Direct-delete diagnostics | Direct deletes of the two synthetic projects returned a foreign-key violation (`23503`), and Auth deletion returned HTTP 500. The publication migration defines a non-cascading foreign key from publication rows to assets. The supported cleanup removes those publication rows before deleting projects. |

### Authenticated deletion and closure follow-up

The loopback-only app used the verified staging Auth and database. No new
fixtures were created. The anonymous deletion request returned `401`, an
incorrect confirmation returned `400`, and the other account's attempt to
delete the first account's project returned `404`.

| Flow | Result |
| --- | --- |
| Delete project | The owner session submitted an authenticated API request with `DELETE PROJECT`. The request returned `202`, status returned `200` with a pending job, and a repeated POST returned the same job. The existing owner session could no longer read its project or media row. |
| Delete account | The second account signed in with a fresh password session and submitted an authenticated API request with `DELETE ACCOUNT`. The request returned `202`, status returned `200` with a pending job, and a repeated POST returned the same job. The existing session could no longer read its project or media row. |
| Cleanup and remaining fixtures | Both jobs remain pending. Two disposable Auth accounts, two projects, and their pending asset records remain. The project deletion is scoped to the first project and leaves its Auth account by design. No cleanup or direct-delete retry was run. |
| Effective database admission | Rechecked before tombstoning. The hosted bounded-upload HEAD RPC returned `null` for both pending owner allocations. |
| App upload routes | The loopback app returned private, non-cacheable `503` responses for upload init and completion POSTs and chunk HEAD and PATCH. |
| Hosted rollout | The only configured app URL was localhost. Hosted app deployment and route responses, the staging worker's runtime state, and drain of staging publishers and workers remain unverified. Local worker pause was configured. |

The operator cleanup component is the one-shot worker command
`node worker/dist/index.js --cleanup-deletion=<reference>`. It runs before
the queue pause check and can complete with the normal worker paused. First
confirm the hosted web gate is closed, all staging worker replicas are
paused or stopped, and active publishers and workers have drained. Then set
`CLIPCAPTIONS_PUBLICATION_DRAIN_CONFIRMED=true` for that one-shot process
and use the private references from authenticated deletion status. Verify
`completed` for both jobs, project and asset absence, and Auth absence for
the account deletion. If complete teardown of the first disposable account
is needed, submit its own authenticated account-deletion request after
verifying project-only deletion.

The deployed column default still needs a staging SQL Editor or verified
database connection. The staging API credentials used here do not expose
the private catalog setting. Run this read-only query in the SQL Editor for
`bomxxiahhqbpfqptnbsp`:

```sql
select
  exists (
    select 1 from information_schema.columns
    where table_schema = 'clipcaptions_private'
      and table_name = 'upload_admission'
      and column_name = 'enabled'
      and column_default = 'false'
  ) as defaults_closed,
  clipcaptions_private.upload_admission_open() is false as effective_gate_closed;
```

No gate settings were changed. See the
[staging upload and rendering plan](staging-gate-test-plan.md) for tests
that require separate approval.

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

## Allocation and ingest budgets

The second migration serializes budget changes with a private configuration
row. The server-only allocation RPC creates the project, private object path,
asset and byte reservation in one transaction. The client reuses its request
UUID when retrying initialization for the same selected file. Storage object
policies require a current reservation, and pending-to-uploaded finalization
checks the verified byte count and the reservation age. Keep both upload
switches closed until the transport is verified.

Default rolling 24-hour budgets are 300 MiB per account and 3000 MiB across the
deployment for declared upload bytes. Ingest claims reserve a conservative
180 seconds per distinct attempt, including expired-lease retries and owner
retries. The defaults allow 1800 seconds per account and 18000 seconds globally.
Ineligible jobs remain queued, and accounts with budget can still be served.
Exports use the existing code and are outside this ingest budget. These are
admission ceilings, with no monetary cap, active-job cap, or actual runtime
meter. Abandoned reservations stop consuming capacity after 24 hours. An
approved purge and a Storage API cleanup process are still needed for expired
rows, staged TUS data, and orphan objects.

### Byte ceiling before Storage

The current browser sends a signed-in JWT to Supabase's direct TUS origin
with an exact object key. The DB policies apply to storage.objects mutations,
and finalization validates the object size. Neither proves that a direct TUS
creation or PATCH is stopped before excess bytes are accepted or buffered.

If staging cannot demonstrate a per-allocation ceiling at that boundary,
use a server-controlled resumable ingress with browser direct writes disabled.
Bind each upload URL to a private reservation and make POST, HEAD and PATCH
check owner, expiry and the current upload switch. Require a declared
Upload-Length equal to the reservation. Enforce the expected Upload-Offset
and remaining bytes on the actual streamed request body before forwarding
bytes, including missing Content-Length. Serialize PATCH per upload, preserve
committed offsets, and make retries reconcile with the server's offset.
Accept media at one configured private upstream, strip caller-controlled
upstream headers and integrity-check the final object. Verify buffering,
alternate direct endpoints, request retries, and the maximum effect of one
already-in-flight chunk. This ingress is a proposal and has not been deployed.

### Verification and rollback

The embedded-Postgres fixture applies both migrations to synthetic tables
and roles, and tests default closure, owner/path and anonymous denial,
expired reservations, idempotent allocation, account and global accounting,
exact finalization bytes, and ingest retry charging. It does not run
Supabase Storage, Auth, PostgREST, CDN, or independently concurrent DB
sessions.

Staging requires a confirmed disposable Supabase project or local stack with
Auth, PostgREST, Storage/TUS, and a disposable bucket, plus two ordinary test
accounts and a credential-free anonymous client. Apply the migrations while
both gates are closed. Temporarily enable both gates for small synthetic
transfers. Test valid upload and resume, allocation denials, simultaneous
reservations, and close the switches while a bounded PATCH is in flight.
Record the current PATCH, the next PATCH and app finalization separately.
Capture signed-link expiration and cache behavior for fresh and reused links.
Close both gates again before teardown. No Storage or CDN requests were
sent in this pass.

Roll back with both gates closed and workers drained. Revert the web
allocation change together with the budget migration. Restore the prior
claim function from 20261121000300, preserving its service-role-only grants.
Drop the media_budget policies and check_upload_finalization trigger before
dropping their helpers. Retain or archive the reservation data until an
approved retention decision. The earlier Storage gate stays in place.
Deletion, account suspension, restore reconciliation, reporting, and owner
policy approvals remain open. Decoder OS containment still depends on a
confirmed deployment runtime.

## Bounded ingress and paid-work review

The browser now uses a same-origin resumable upload URL and cookie session.
The new ingress migration denies browser-role INSERT and UPDATE on the private
media bucket, even when the legacy upload switch is on. The route accepts at
most one 1 MiB chunk per request, counts actual streamed bytes and verifies
the expected offset. Under an asset row lock, the service-only database RPC
rechecks the owner, active reservation, offset and exact expected chunk length.
A competing write at the old offset receives the committed offset. An
interruption can resume by querying HEAD on the same allocation. No signed
Storage or TUS URL is persisted by the browser client.

The chunks are private Postgres rows with no ordinary-role access. Finalization
requires all bytes and uses a create-only streaming write to the existing private
Storage bucket, then checks the stored size and uses the existing finalize RPC.
A completed transition removes the chunk rows. The expired-chunk RPC is an
operator-run bounded batch. It prunes staged database bytes only. Storage API
cleanup of abandoned published objects, cancel/release, and a durable
publication lease or reconciliation job are still needed. An expired transfer
cannot append chunks, but a service-role publication already in flight can
still leave an object. Simultaneous publication attempts and aggregate ingress
request memory need staging tests and limits. This design adds Postgres
write-ahead-log and backup load that must be measured before launch.

The web switch and database switch both start closed. The DB switch is read on
each chunk RPC, so a later request can be refused without a web restart after
the DB setting changes. A PATCH already past the DB check can commit its
bounded chunk. The stream checks the switch on each chunk read. A finalization
already past its last read is not recalled. These are source boundaries.
Measure actual propagation, stream cancellation, and retained bytes in staging.

The paid-work migration adds independent default-disabled controls for Gemini,
Deepgram, and export rendering. The service-only RPC serializes reservations
by work kind. It charges each admitted call or render attempt up front against
rolling daily account and global counts, including uncertain outcomes. Gemini
suppresses identical validated payloads in the same two-minute bucket and uses
one configured model with SDK retries disabled. Deepgram uses one request per
admitted ingest attempt. Worker keys use the existing attempt UUID. A denied
worker attempt fails with a limited-work error and does not automatically
retry. The 180-second ingest budget still bounds admitted clip-duration
allowances, not provider billing or wall time. Exports retain existing render
timeouts, bounded output and thread configuration. Separate aggregate CPU,
memory and concurrency isolation are still launch prerequisites. Pending
queued exports are allowed to exist while render admission is paused.

Local embedded Postgres applies the four migrations to synthetic schema/roles.
It covers direct-write denial at the database policy, oversize chunks, stale
offset replay, byte integrity on readback, default paid pause, up-front charge,
duplicate denial, small per-account/global cutoff, and repeated expired cleanup.
A shared database connection is used and does not prove independent-session
races. No live Supabase Storage/TUS, CDN, provider key revocation, or decoder OS
tests were performed. Test app HEAD/PATCH and Storage direct paths using two
disposable accounts, then test the service-role streaming publication against
the configured Storage service before enabling either upload gate.

### Rollback order

Keep both upload gates and all paid rows disabled. Drain workers and reconcile
in-flight database chunks and published Storage objects. Revert the callers
before dropping the paid admission RPC or bounded ingress RPCs. Keep an
independent infrastructure upload block when removing direct-write denials.
Remove the finalized-chunk cleanup trigger before its helper, and archive or
remove private chunks and ledgers according to an approved retention plan.
Apply migrations only in explicitly authorized staging first.

### Owner dashboard checklist

| Dashboard | Setting and reason | Verification |
| --- | --- | --- |
| Supabase | Require admin MFA, confirm Auth redirects, SMTP and abuse controls, private bucket and allowed types/size, restricted API schemas, service key inventory | Use disposable Auth and Storage sessions for two-account access, resume, direct denial and signed link/cache checks. Review Security Advisor and verify leaked-key rotation separately from user sessions. |
| GitHub | Protect the default branch and enable available secret scanning and push protection | Confirm required review and checks on a test branch, and confirm fork PR jobs have no deployment credentials. |
| Hosting and worker platform | Restrict preview access, separate staging and production secret stores, set request/memory/disk/process limits and decoder network/filesystem isolation | Check alternate hostnames and preview credential defaults. Measure upload buffering and prove the decoder cannot read other jobs or reach the network on the intended runtime. |
| Deepgram and Google AI | Confirm region, retention, scopes, budget alerts and any enforceable provider cap | Inspect staging request logs for Deepgram opt-out, exercise an app cutoff with small allowances and revoke a disposable provider key in its vendor console. Measure rejection and in-flight behavior. Treat alerts as notifications until a hard cap is demonstrated. |
| Owner and legal reviewers | Approve retention, disclosure, Terms acceptance, eligibility, and monitored copyright, abuse and security contacts | Review internal drafts and signed-off retention schedules before publication. Deletion, suspension, restore reconciliation, abuse/security reporting and alert delivery remain open. |

Runtime secrets include the server and worker Supabase service-role key, the
worker Deepgram key, and the web Gemini key. The service-role key can bypass
RLS. None of these should appear in browser or preview configuration. Rotate
them through the corresponding dashboard and redeploy consumers after staging
verification. The source-level subprocess allowlist excludes these names.
No production secret values or provider credentials were loaded for this pass.

## Publication recovery and outstanding staging budgets

Migration 20261130000500 adds durable staged, publishing, complete,
cancel_pending, and cancelled states. An asset lock serializes publication
claims. A two-minute claim can be replaced after expiry, but a persisted write
intent can be set only once. A crash before writing intent can be retried.
Once intent exists, retries only reconcile an object at the exact private
path, with matching Storage object identity, publication metadata and size.
A missing or mismatched object stays held. The operator can cancel, drain the
writer and clean up, then ask for a fresh upload. Do not infer remote failure
from a local timeout. The proposed marker shape must be checked against the
actual Storage metadata response before launch.

The completion RPC fences on owner, project, current token and claim state,
then calls the existing idempotent finalize/enqueue transaction. Old tokens
cannot read publication chunks or finalize a pending transfer. The Storage
write is create-only. An already accepted remote request is outside the DB
lease, so cancellation moves an uncertain write to cancel_pending and holds
capacity rather than deleting immediately. The reservation still expires for
new chunk reads and finalization. Existing pending allocations at migration
time are quarantined because an earlier app may have sent an unmarked write.

Account and global outstanding upload count and declared bytes are checked
under the allocation lock (defaults 3 / 50 uploads and 300 MiB / 3000 MiB).
They count staged, publishing and cancel_pending rows. Completion or safe
cancellation releases outstanding capacity. The rolling reservation budget
still ages separately. The worker runs a bounded expiry sweep every minute
while its normal loop is running, with count-only success and failure logs.
Expiration cancels staged or publishing allocations and removes their DB
chunks. Potential Storage objects stay charged until reconciled.

Storage cleanup is deliberately operator-gated. Close both upload gates,
drain the web publication requests and verify that no Storage writes are in
flight. Then run the compiled worker with `--cleanup-cancelled-uploads` and
`CLIPCAPTIONS_PUBLICATION_DRAIN_CONFIRMED=true`. The command lists at most ten
cancel_pending objects, removes exact keys via the Storage API, and acknowledges
only successful removals. A failed removal or acknowledgement leaves the row
held. The SQL list and acknowledgement require the DB gate to remain closed.
Repeat batches and alert on held-age and batch failures. This command has not
been run against a live bucket.

### Evidence and rollout

Embedded Postgres tests the actual finalizer transaction with synthetic
tables. It verified incomplete denial, pre-write claim replacement, a
single durable write intent, reconciliation-only retry after intent,
stale token rejection, one ingest row on repeated success, cancellation,
budget holds through cleanup acknowledgement, and repeated expiry. It
cannot reproduce Storage streaming, remote timeouts or independently
concurrent sessions. SQL tests synthesize the verified object outcome.
No database growth, WAL overhead, staging throughput or Storage cleanup
throughput was measured. Run a bounded synthetic workload on the intended
deployment and record staged payload size, WAL growth, idle and peak
latency, sweep and Storage cleanup rates, and backlog after a partial failure.

For staging, apply migrations with both upload gates closed and drain the
prior uploader before rotating the publication routes. Use two disposable
accounts and an anonymous client. Exercise concurrent finalization, direct
write denial, upload resume, caption editing, private downloads, crashes
before dispatch and after Storage success, and delayed in-flight cancellation.
Verify that metadata and size round-trip on the exact path and that successful
removals leave no object. Check provider cutoff and key revocation separately.
Source inspection confirms Gemini and Deepgram reserve before dispatch.
No real provider traffic, key revocation or export aggregate resource
limits were tested. Worker smoke tests do not prove filesystem, credential
or network containment on the intended host.

For rollback, close both upload switches and paid controls, stop new publisher
requests, drain activity and reconcile held uploads first. Roll back web and
worker callers before removing these RPCs. Preserve the direct-write block.
Restore the earlier finalizer and its intended grants only after the old
callers are installed in the closed environment. Archive held state and
reservation records under owner-approved retention. Do not reopen uploads
during rollback. Durable suspension, project and account deletion, restore
reconciliation and private reporting are still open.

## Account suspension and durable project or account deletion

Migration 20261130000600 adds private account blocks and deletion tombstones.
An operator can suspend or restore a suspended account through the service-only
operator_set_account_suspended RPC. A deleting or deleted account cannot be
unsuspended by that RPC. Existing verified identities are still authenticated,
so they can request deletion and reach reporting. Restrictive RLS denies
projects, assets, captions, exports, presets and private media to blocked
accounts or tombstoned projects. The current scope is checked again by new
upload and publication work, paid reservations, job claims and work mutations.
The app signs new media links through the ordinary user's Storage client.
A signed URL already issued can still be accepted without a fresh user
policy check. The media and export API links are configured for 60 seconds,
while initial Projects thumbnails and editor links are configured for 300
seconds. No revocation or CDN window has been measured. Do not promise
that suspension instantly recalls a signed link or a downloaded file.

Delete project and Delete account require exact typed confirmation. Account
deletion also requires an interactive password, OAuth or OTP AMR within five
minutes from verified Auth claims. Verify actual Google, Discord, OTP and
password AMR behavior, including session refresh, in staging. The owner-scoped
request atomically writes the access block and cleanup record, and is idempotent.
Pending and failed states remain blocked. The account UI cannot confirm final
status after Auth disappears, so the operator can verify completion using the
returned reference. Keep that reference private.

### Deletion work and late writes

The job snapshots allocated original keys and catalog objects under the exact
account or project prefix. After drain, preparation scans again for late
originals, previews, thumbnails, and export outputs. Worker derivatives now
have attempt-specific create-only keys. Stale job updates and upload completion
are fenced in the database. A remote write already accepted cannot be recalled
by that fence. Close both upload switches, pause worker claims and paid work,
drain web publishers and workers, then verify Storage writes have settled
before starting cleanup. A lease expiry alone does not prove drain.

With those conditions verified on an authorized disposable target, run
`node worker/dist/index.js --cleanup-deletion=<reference>` with
`CLIPCAPTIONS_PUBLICATION_DRAIN_CONFIRMED=true`. It removes at most ten exact
keys per run with the Storage API. Successful removal is acknowledged only
after the key is absent from the Storage catalog. Failed batches leave
unconfirmed work and the access block intact. Repeat the same job on retry.
When all keys are confirmed and the prefix is empty, the transaction removes
project metadata, revisions, transcripts, jobs, staged chunks and publication
rows. Account deletion also removes presets and then requests Auth deletion.
The final acknowledgement independently checks that Auth no longer has the
user. Database completion does not verify deletion of vendor copies, CDN
copies, or scratch files on an unavailable worker host.

### Restore reconciliation and rollback

Retain a restricted record outside the restored backup boundary with deletion
reference, user UUID, optional project UUID, state and timestamps. Export it
from the private tombstone and account-block tables into an encrypted
operator-controlled recovery ledger. Do not include paths, captions, media,
email, or signed links. Owner approval is required for retention and access.
A repeatable external export, replay implementation, and restore drill still
need verification. After a restore, keep access, publication and jobs closed.
Reapply restored-account blocks and replay deletion requests against every
resource reintroduced by the backup. Reconcile Storage separately, verify
Auth status and old link behavior, and compare the result against the external
ledger before reopening access. Do not use a backup taken before deletion as
the sole source of deletion state.

Rollback requires both upload gates closed and workers drained. Roll back
callers before removing the corresponding RPCs. Keep denied scopes and
tombstones enforced during rollback. Do not drop the deletion migration or
reinstall earlier worker claim code while any deletion is pending. If a full
rollback is needed, first preserve the protected ledger and establish an
equivalent access block independently.

### Evidence and remaining rollout checks

Embedded Postgres verified existing-identity suspension and direct project
and Storage denial, wrong-owner deletion rejection, repeated deletion,
active publication and export write fences, partial Storage acknowledgement,
late key discovery, repeat cleanup, and Auth deletion as the last stage.
Storage mutations and Auth deletion were simulated in the fixture. No real
Supabase endpoint, deployed CDN, provider key, or worker containment runtime
was exercised. No Storage throughput or WAL measurement was obtained.
Two-account browser and TUS resume, owner edits and downloads, signed URL
cache/expiry behavior after suspension/deletion, provider revocation, export
aggregate limits, and decoder filesystem/network isolation remain separate
staging checks.

The public /report route publishes configured security and abuse email
contacts only when CLIPCAPTIONS_REPORTING_APPROVED=true and the corresponding
SECURITY_REPORT_EMAIL or ABUSE_REPORT_EMAIL is valid. Copyright uses the
existing approved contact gate. The operator still needs monitored restricted
inboxes, escalation and appeal workflows, and a security.txt contact and expiry.
Public wording and launch settings remain pending owner approval.

## Worker image and runtime acceptance

### Source review

Starting point was `5c33b5e278de94de916f69f32cbfa0b9af90910f` on
`security/public-launch`. The documented deployment artifact is the Linux
Docker worker. The provider, architecture and runtime policy for the intended
host were unavailable. The image keeps Debian Bookworm and uses the official
Node.js 24.22.3 LTS image. CI uses the same Node release and pnpm 10.11.0.
Separate frozen, script-disabled pnpm installs build the worker and supply the
runtime dependency tree. Bundled Windows media binaries and TypeScript stay
outside the final image. The production resolver runs version preflights for
`/usr/bin/ffmpeg` and `/usr/bin/ffprobe` before creating the worker client.
The render preflight checks the actual libass complex-shaper log.

Node 20 is EOL. The selected Node 24 release includes the November 2026
security fixes. Debian Bookworm lists FFmpeg `7:5.1.9-0+deb12u1` at review
time, with unresolved issues including CVE-2026-137911. Review Debian's
fixed/open status for the exact package revision and architecture, including
distribution patches and native shaping dependencies, before approving the
artifact. The tracker lists the libass security revision
`1:0.17.1-1+deb12u1` and open Bookworm HarfBuzz issues including
CVE-2026-22693. [Node release schedule](https://nodejs.org/en/about/previous-releases)
· [Node security release](https://nodejs.org/en/blog/release/v24.22.3)
· [FFmpeg advisories](https://ffmpeg.org/security.html)
· [Debian FFmpeg tracker](https://security-tracker.debian.org/tracker/source-package/ffmpeg)
· [Debian libass tracker](https://security-tracker.debian.org/tracker/source-package/libass)
· [Debian HarfBuzz tracker](https://security-tracker.debian.org/tracker/source-package/harfbuzz)
· [Debian FriBidi tracker](https://security-tracker.debian.org/tracker/source-package/fribidi)

The coordinator downloads media and writes it into per-job scratch directories, then starts the
native tools with an allowlisted environment and local media protocols. The
coordinator and tools share the same OS identity and filesystem, and the
coordinator needs network access. Per-process timeouts, output limits and
thread settings constrain individual operations. The export admission RPC
serializes reservations by work kind and counts rolling attempts globally
and per account. Each worker awaits its current job before claiming again.
These controls leave cross-worker active concurrency, aggregate resources,
filesystem visibility and OS-level decoder egress as launch blockers.

### Local checks

Windows used Node.js 26.13.1 and installed dependencies. Web lint, typecheck
and build with placeholder public configuration passed. Worker typecheck,
build and synthetic media/provider smoke passed. The English and Hindi
render smoke checked readable fonts, the active FriBidi/HarfBuzz shaper,
Devanagari clusters in ASS, and visible captions on synthetic exports.
The local binaries reported FFmpeg 6.1.1 from Gyan and FFprobe 4.0.2.
The production resolver rejected an absent approved binary and a PATH-based
override on Windows. The local checks used npm to run the package scripts
because pnpm was unavailable on PATH. The secret scan passed with zero findings.
The embedded-Postgres fixture passed the upload, publication, suspension
and deletion checks, plus sequential default pause, duplicate detection,
per-account and global export cutoff and re-pause. The fixture uses one
connection. It provides no independent-session or hosted Storage evidence.

### Built image

Docker and a usable WSL installation were unavailable here. The final image,
its digest and installed native package revisions, actual executable paths
in Linux, production tree audit comparison, and rendered image smoke remain
unverified. The CI image job resolves and logs the base digest, builds from
the repository root, compares the installed runtime package set to a separate
frozen production install audited in CI, and logs the build metadata, image
ID, binary paths, versions, package ownership and hashes. Attach the CI run,
revision, selected platform, manifest digest and config image ID to the
release record. Confirm the deployed digest matches the tested artifact.
APT resolves packages from the current Bookworm repositories. The JS tree
is lockfile-reproducible. A full native rebuild requires the recorded base
digest and a dated Debian package snapshot or retained package artifacts.

### Deployment containment

Host verification is pending provider and runtime access. For every check
record the tested image digest, architecture, host/runtime version, worker
replica and concurrency settings, isolation policy and actual resource caps.
Run these tests with synthetic jobs and credential canaries on disposable
infrastructure.

- Require a separate per-job process boundary with a private filesystem and
  process view, immutable runtime resources, no mounts from other jobs and no
  access to coordinator credentials or its process metadata. Verify own job
  reads and writes, denial for sibling and coordinator canary files, and
  absence of canary credentials in the decoder environment and process view.
- Require OS-enforced egress denial for the decoder. Verify blocked DNS and
  TCP to a controlled listener during local decoding while the coordinator
  retains only its required service access. Local protocol flags and a
  network-disabled whole-container smoke cover different boundaries.
- Confirm hard limits for CPU, memory, scratch bytes and inodes, PIDs and
  elapsed time. Exercise each bound with controlled loads. Record enforcement,
  termination and scratch cleanup after normal exit, timeout, abort and
  resource-limit kill. Verify that a failed job leaves the coordinator and
  other jobs operational.
- Start concurrent exports across independent sessions, accounts and worker
  replicas with staging-only low limits. Record admitted DB reservations,
  actual render starts and peak concurrent jobs, CPU, RSS, scratch usage and
  PIDs. Verify the shared cutoff under contention and a separate enforced
  fleet-level active resource/concurrency ceiling, including retries and
  replica changes. A platform without per-job isolation and a fleet ceiling
  needs an isolated decoder job runtime and a shared admission mechanism
  before public uploads can open.

### Hosted staging acceptance

No confirmed disposable hosted deployment, account access, provider console
or isolated restore target was available. Keep the public upload gates closed.
Use two ordinary disposable accounts, an anonymous client and synthetic media
on an owner-authorized staging deployment. Record the web revision, worker
digest, migration versions, cache configuration, UTC timestamps and redacted
outcomes.

- Verify owner upload, ingest, caption edit, export and private playback.
  Repeat direct access and mutation attempts anonymously and from the second
  account. Interrupt and resume with HEAD, cancel staged and publishing
  uploads, and exercise uncertainty before dispatch and after accepted
  Storage publication. Check one object and one ingest job on recovery.
- Play links before expiry. Compare a previously played URL through a warm
  cache and a fresh client after expiry, suspension and deletion. Record
  status, age and cache directives without retaining URLs. Alternate the two
  sessions and an anonymous client through the deployed cache and verify no
  cross-session response or Set-Cookie replay.
- Set a small app paid-work allowance and observe denial before another
  provider call. Separately issue and revoke a disposable provider key and
  verify the provider rejects a fresh request after revocation. Capture timing
  and status without recording credentials.
- Complete deletion through Storage, metadata and Auth, including retry
  after partial cleanup and late-write reconciliation. Restore a pre-deletion
  backup into an isolated target with the gates closed and workers paused.
  Replay the external restricted ledger twice, verify access blocks and
  cleanup against the restored Auth and Storage inventories, and document
  any gaps in the replay tooling.
