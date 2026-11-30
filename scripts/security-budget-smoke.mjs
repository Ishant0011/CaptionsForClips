import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { PGlite } = require(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create function auth.uid() returns uuid language sql as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    create schema storage;
    create table storage.objects (bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant usage on schema storage, auth to authenticated, anon;
    grant select, insert, update on storage.objects to authenticated, anon;
    create policy test_owner_write on storage.objects for insert to authenticated with check (true);
    create table public.projects (id uuid primary key, user_id uuid, title text, status text,
      last_error_code text, last_error_message text);
    create table public.media_assets (id uuid primary key, project_id uuid, user_id uuid, bucket_id text,
      object_key text, original_filename text, mime_type text, expected_size_bytes bigint,
      verified_size_bytes bigint, status text, created_at timestamptz default now());
    grant select on public.media_assets to authenticated;
    create table public.ingest_jobs (id uuid primary key, project_id uuid, user_id uuid, media_asset_id uuid,
      status text, next_run_at timestamptz default now(), created_at timestamptz default now(),
      lease_expires_at timestamptz, attempt_count integer default 0, max_attempts integer default 5,
      attempt_token uuid, error_code text, error_message text, stage_message text, completed_at timestamptz,
      started_at timestamptz, worker_id text);
  `);
  for (const filename of ["20261130000100_storage_upload_admission.sql", "20261130000200_upload_and_ingest_budgets.sql"]) {
    await db.exec(readFileSync(new URL("../supabase/migrations/" + filename, import.meta.url), "utf8"));
  }

  const id = (n) => "10000000-0000-4000-8000-" + String(n).padStart(12, "0");
  const owner = id(1), other = id(2);
  const allocation = async (user, request, project, asset, bytes) => (await db.query(
    "select public.reserve_upload_allocation($1,$2,$3,$4,'Example','mp4','example.mp4','video/mp4',$5) as result",
    [user, id(request), id(project), id(asset), bytes],
  )).rows[0].result;
  await db.exec("update clipcaptions_private.budget_limits set account_upload_bytes=10, global_upload_bytes=15, account_ingest_seconds=180, global_ingest_seconds=360");
  const reserved = await allocation(owner, 10, 20, 30, 10);
  assert.deepEqual(await allocation(owner, 10, 21, 31, 10), reserved);
  assert.equal(await allocation(owner, 11, 21, 31, 1), null);
  assert.equal(await allocation(other, 12, 22, 32, 6), null);
  const otherAllocation = await allocation(other, 12, 22, 32, 5);

  const put = (key) => db.query("insert into storage.objects values ('media',$1)", [key]);
  await db.query("select set_config('test.uid',$1,false)", [owner]);
  await db.exec("set role authenticated");
  await assert.rejects(put(reserved.objectKey), /row-level security/);
  await assert.rejects(allocation(owner, 10, 21, 31, 10), /permission denied/);
  await db.exec("reset role; update clipcaptions_private.upload_admission set enabled=true; set role authenticated");
  await assert.rejects(put(otherAllocation.objectKey), /row-level security/);
  await assert.rejects(put(reserved.objectKey + ".wrong"), /row-level security/);
  await put(reserved.objectKey);
  await db.exec("reset role; set role anon");
  await assert.rejects(put(otherAllocation.objectKey), /row-level security/);
  await db.exec("reset role");
  await assert.rejects(db.query("update public.media_assets set status='uploaded', verified_size_bytes=11 where id=$1", [reserved.assetId]), /reservation/);
  await db.query("update public.media_assets set status='uploaded', verified_size_bytes=10 where id=$1", [reserved.assetId]);

  for (const [n, entry, user] of [[40, reserved, owner], [41, reserved, owner], [42, otherAllocation, other]]) {
    await db.query("insert into public.ingest_jobs (id,project_id,user_id,media_asset_id,status) values ($1,$2,$3,$4,'queued')", [id(n), entry.projectId, user, entry.assetId]);
  }
  const claim = async () => (await db.query("select public.claim_next_ingest_job('synthetic', 60) as result")).rows[0].result;
  const first = await claim();
  assert.ok(first.attemptToken);
  const second = await claim();
  assert.notEqual(second.userId, first.userId);
  assert.equal(await claim(), null);
  await db.exec("update clipcaptions_private.ingest_reservations set reserved_at = now() - interval '25 hours'");
  await db.query("update public.ingest_jobs set lease_expires_at=now()-interval '1 hour', next_run_at=now()-interval '1 day' where id=$1", [first.jobId]);
  const retry = await claim();
  assert.equal(retry.jobId, first.jobId);
  assert.notEqual(retry.attemptToken, first.attemptToken);
  assert.equal(retry.attemptCount, 2);
  await db.exec("update clipcaptions_private.upload_reservations set reserved_at = now() - interval '25 hours'");
  await db.query("select set_config('test.uid',$1,false)", [other]);
  await db.exec("set role authenticated");
  await assert.rejects(put(otherAllocation.objectKey), /row-level security/);
  await db.exec("reset role");
  assert.ok(await allocation(owner, 13, 23, 33, 10));

  for (const name of ["20261130000300_bounded_ingress.sql", "20261130000400_paid_work_budgets.sql"]) {
    await db.exec(readFileSync(new URL("../supabase/migrations/" + name, import.meta.url), "utf8"));
  }
  const bounded = await allocation(other, 14, 24, 34, 5);
  const step = async (user, mode, offset, bytes) => (await db.query(
    "select public.bounded_upload_step($1,$2,$3,$4,$5) as result",
    [user, bounded.assetId, mode, offset, bytes === null ? null : Buffer.from(bytes).toString("base64")],
  )).rows[0].result;
  await db.exec("set role authenticated");
  await assert.rejects(put(bounded.objectKey), /row-level security/);
  await db.exec("reset role");
  assert.equal(await step(owner, "head", 0, null), null);
  await assert.rejects(step(other, "patch", 0, "123456"), /Invalid chunk length/);
  const chunks = await Promise.all([
    step(other, "patch", 0, "12345"),
    step(other, "patch", 0, "54321"),
  ]);
  assert.equal(chunks.filter((chunk) => chunk.conflict).length, 1);
  assert.equal((await step(other, "head", 0, null)).offset, 5);
  assert.equal(Buffer.from((await step(other, "read", 0, null)).chunk, "base64").toString(), "12345");
  await db.exec("update clipcaptions_private.upload_admission set enabled=false");
  assert.equal(await step(other, "head", 0, null), null);
  await db.query("update clipcaptions_private.upload_reservations set reserved_at=now()-interval '25 hours' where asset_id=$1", [bounded.assetId]);
  assert.equal((await db.query("select public.prune_expired_upload_chunks() as count")).rows[0].count, 1);
  assert.equal((await db.query("select public.prune_expired_upload_chunks() as count")).rows[0].count, 0);

  const paid = async (user, key) => (await db.query("select public.reserve_paid_work('gemini',$1,$2) as result", [user,key])).rows[0].result;
  assert.equal(await paid(owner,"one"),"paused");
  await db.exec("update clipcaptions_private.paid_work_limits set enabled=true, account_daily_attempts=1, global_daily_attempts=2 where kind='gemini'");
  assert.equal(await paid(owner,"one"),"reserved");
  assert.equal(await paid(owner,"one"),"duplicate");
  assert.equal(await paid(owner,"two"),"limited");
  assert.equal(await paid(other,"two"),"reserved");
  assert.equal(await paid(id(3),"three"),"limited");

  // Exercise the actual transaction used for upload completion and queueing.
  const ingestSql = readFileSync(new URL("../supabase/migrations/20261121000300_phase3_ingest_queue_and_captions.sql", import.meta.url), "utf8");
  const startFinalize = ingestSql.indexOf("create or replace function public.finalize_upload_and_enqueue_ingest");
  await db.exec("alter table public.media_assets add column completed_at timestamptz; delete from public.ingest_jobs; alter table public.ingest_jobs alter column id set default gen_random_uuid(); alter table public.ingest_jobs add unique(media_asset_id)");
  await db.exec(ingestSql.slice(startFinalize, ingestSql.indexOf("-- 6b.", startFinalize)));
  await db.exec(readFileSync(new URL("../supabase/migrations/20261130000500_upload_publication_recovery.sql", import.meta.url), "utf8"));
  await db.exec("update clipcaptions_private.upload_admission set enabled=true; update clipcaptions_private.budget_limits set account_upload_bytes=100, global_upload_bytes=100, account_outstanding_uploads=1");
  await db.exec("update clipcaptions_private.upload_publications set state='cancelled' where state='cancel_pending'"); // Synthetic migration fixtures have no Storage objects.
  const rpc = async (sql, params = []) => (await db.query("select " + sql + " as result", params)).rows[0].result;
  const transfer = await allocation(owner, 60, 61, 62, 5);
  await assert.rejects(allocation(owner, 63, 64, 65, 1), /Outstanding upload budget/);
  const claimPublication = (item) => rpc("public.upload_publication_claim($1,$2)", [owner,item.assetId]);
  const patch = (item) => rpc("public.bounded_upload_step($1,$2,'patch',0,'MTIzNDU=')", [owner,item.assetId]);
  const begin = (item, token) => rpc("public.upload_publication_start($1,$2,$3)", [owner,item.assetId,token]);
  const finish = (item, token) => rpc("public.upload_publication_finish($1,$2,$3,$4,5)", [owner,item.projectId,item.assetId,token]);
  const cancel = (item) => rpc("public.cancel_upload_publication($1,$2)", [owner,item.assetId]);
  const expireLease = (item) => db.query("update clipcaptions_private.upload_publications set lease_until=now()-interval '1 second' where asset_id=$1", [item.assetId]);

  assert.equal(await claimPublication(transfer), null);
  assert.equal((await patch(transfer)).offset, 5);
  const beforeWrite = await claimPublication(transfer);
  assert.equal(await claimPublication(transfer), null);
  await expireLease(transfer);
  const replacement = await claimPublication(transfer);
  assert.equal(await begin(transfer,beforeWrite.token), false);
  assert.equal(await begin(transfer,replacement.token), true);
  assert.equal(await begin(transfer,replacement.token), false);
  await expireLease(transfer);
  const afterWrite = await claimPublication(transfer);
  assert.equal(afterWrite.mayWrite,false);
  assert.equal(afterWrite.publicationId,replacement.publicationId);
  assert.equal(await finish(transfer,replacement.token),null);
  assert.equal((await finish(transfer,afterWrite.token)).idempotent,false);
  assert.equal((await finish(transfer,afterWrite.token)).idempotent,true);
  assert.equal((await db.query("select count(*)::int as n from public.ingest_jobs")).rows[0].n,1);

  const cancelled = await allocation(owner, 63, 64, 65, 5);
  await patch(cancelled);
  const active = await claimPublication(cancelled);
  assert.equal(await begin(cancelled,active.token),true);
  assert.equal(await cancel(cancelled),"cancel_pending");
  assert.equal(await cancel(cancelled),"cancel_pending");
  assert.equal(await finish(cancelled,active.token),null);
  assert.equal(await patch(cancelled),null);
  await assert.rejects(allocation(owner, 66, 67, 68, 5), /Outstanding upload budget/);
  assert.equal(await rpc("public.confirm_cancelled_upload_cleanup($1)",[cancelled.assetId]),false);
  await assert.rejects(db.query("select * from public.list_cancelled_upload_objects()"), /Close database upload admission/);
  await db.exec("update clipcaptions_private.upload_admission set enabled=false");
  assert.equal((await db.query("select * from public.list_cancelled_upload_objects()")).rows[0].object_key,cancelled.objectKey);
  assert.equal(await rpc("public.confirm_cancelled_upload_cleanup($1)",[cancelled.assetId]),true);
  assert.equal(await rpc("public.confirm_cancelled_upload_cleanup($1)",[cancelled.assetId]),true);

  await db.exec("update clipcaptions_private.upload_admission set enabled=true");
  const expired = await allocation(owner, 66, 67, 68, 5);
  await patch(expired);
  await db.query("update clipcaptions_private.upload_reservations set reserved_at=now()-interval '25 hours' where asset_id=$1", [expired.assetId]);
  assert.equal(await patch(expired),null);
  assert.equal(await rpc("public.expire_upload_publications()"),1);
  assert.equal(await rpc("public.expire_upload_publications()"),0);
  assert.equal(await cancel(expired),"cancelled");
  console.log("Publication fixture passed: crash-before-write reclaim, write-once intent, stale-token rejection, idempotent finalization, cancellation, held budgets and expiry.");
  await db.exec(`
    create table auth.users (id uuid primary key);
    create table public.caption_revisions (id uuid primary key, user_id uuid, project_id uuid references public.projects on delete cascade);
    create table public.export_jobs (id uuid primary key, user_id uuid, project_id uuid references public.projects on delete cascade, status text, format text, next_run_at timestamptz default now(), created_at timestamptz default now(),lease_expires_at timestamptz);
    create table public.caption_presets (id uuid primary key,user_id uuid);
    alter table public.projects add column active_revision_id uuid references public.caption_revisions(id) on delete set null;
    alter table public.media_assets add foreign key(project_id) references public.projects on delete cascade;
    alter table public.ingest_jobs add foreign key(project_id) references public.projects on delete cascade;
    alter table public.projects enable row level security;
    alter table public.media_assets enable row level security;
    alter table public.export_jobs enable row level security;
    grant select on public.projects,public.export_jobs to authenticated,anon;
    create policy fixture_project_owner on public.projects for select to authenticated using (user_id=auth.uid());
    create policy fixture_export_owner on public.export_jobs for select to authenticated using (user_id=auth.uid());
    create policy fixture_storage_owner_read on storage.objects for select to authenticated using (split_part(name,'/',1)=auth.uid()::text);
  `);
  await db.query("insert into auth.users values ($1),($2)", [owner,other]);
  await db.exec(readFileSync(new URL("../supabase/migrations/20261130000600_private_deletion.sql", import.meta.url), "utf8"));
  const reserveExport = (user, attempt) =>
    rpc("public.reserve_paid_work('export',$1,$2)", [user, attempt]);
  assert.equal(await reserveExport(owner, "first"), "paused");
  await db.exec("update clipcaptions_private.paid_work_limits set enabled=true, account_daily_attempts=1, global_daily_attempts=2 where kind='export'");
  assert.equal(await reserveExport(owner, "first"), "reserved");
  assert.equal(await reserveExport(owner, "first"), "duplicate");
  assert.equal(await reserveExport(owner, "second"), "limited");
  assert.equal(await reserveExport(other, "first"), "reserved");
  assert.equal(await reserveExport(id(3), "first"), "limited");
  await db.exec("update clipcaptions_private.paid_work_limits set enabled=false where kind='export'");
  assert.equal(await reserveExport(other, "cutoff"), "paused");
  await db.query("select set_config('test.uid',$1,false)", [owner]);
  await db.exec("set role authenticated");
  assert.equal(await rpc("public.current_account_active()"),true);
  assert.ok((await db.query("select id from public.projects where id=$1",[transfer.projectId])).rows.length);
  assert.ok((await db.query("select name from storage.objects where name=$1",[reserved.objectKey])).rows.length);
  await db.exec("reset role");
  await rpc("public.operator_set_account_suspended($1,true)",[owner]);
  // Same session identity as before suspension.
  await db.exec("set role authenticated");
  assert.equal(await rpc("public.current_account_active()"),false);
  assert.equal((await db.query("select id from public.projects")).rows.length,0);
  assert.equal((await db.query("select name from storage.objects")).rows.length,0);
  await db.exec("reset role");
  assert.equal(await rpc("public.reserve_paid_work('gemini',$1,'suspended')",[owner]),"paused");
  await rpc("public.operator_set_account_suspended($1,false)",[owner]);

  const deleting = await allocation(owner, 70, 71, 72, 5);
  await patch(deleting);
  const publishing = await claimPublication(deleting);
  assert.equal(await begin(deleting,publishing.token),true);
  await db.query("insert into public.export_jobs(id,user_id,project_id,status,format) values ($1,$2,$3,'rendering','mp4')",[id(73),owner,deleting.projectId]);
  assert.equal(await rpc("public.begin_private_deletion($1,$2)",[other,deleting.projectId]),null);
  await db.query("insert into public.caption_revisions (id,user_id,project_id) values ($1,$2,$3)",[id(74),owner,deleting.projectId]);
  await db.query("update public.projects set active_revision_id=$1 where id=$2",[id(74),deleting.projectId]);
  const deletion = await rpc("public.begin_private_deletion($1,$2)",[owner,deleting.projectId]);
  assert.deepEqual(await rpc("public.begin_private_deletion($1,$2)",[owner,deleting.projectId]),deletion);
  assert.equal(await patch(deleting),null);
  assert.equal(await finish(deleting,publishing.token),null);
  await assert.rejects(db.query("update public.export_jobs set status='completed' where id=$1",[id(73)]), /blocked/);

  // A late object is discovered after the operator drains writers.
  const lateKey = owner + "/" + deleting.projectId + "/exports/late.mp4";
  await put(lateKey);
  await db.exec("update clipcaptions_private.upload_admission set enabled=false");
  assert.deepEqual((await rpc("public.prepare_private_deletion_cleanup($1)",[deletion.id])).keys.sort(),[deleting.objectKey,lateKey].sort());
  assert.equal(await rpc("public.record_private_object_removal($1,$2,true)",[deletion.id,lateKey]),false);
  assert.equal(await rpc("public.record_private_object_removal($1,$2,true)",[deletion.id,deleting.objectKey]),true);
  await rpc("public.record_private_object_removal($1,$2,false)",[deletion.id,lateKey]);
  assert.equal(await rpc("public.finish_private_deletion_cleanup($1)",[deletion.id]),"failed");
  // Simulate confirmed Storage API deletion in the synthetic catalog only.
  await db.query("delete from storage.objects where name=$1",[lateKey]);
  assert.equal(await rpc("public.record_private_object_removal($1,$2,true)",[deletion.id,lateKey]),true);
  assert.equal(await rpc("public.finish_private_deletion_cleanup($1)",[deletion.id]),"completed");
  assert.equal(await rpc("public.finish_private_deletion_cleanup($1)",[deletion.id]),"completed");

  const account = await rpc("public.begin_private_deletion($1,null)",[other]);
  assert.equal(await rpc("public.confirm_private_auth_deletion($1)",[account.id]),false);
  const accountWork = await rpc("public.prepare_private_deletion_cleanup($1)",[account.id]);
  for (const key of accountWork.keys) {
    await db.query("delete from storage.objects where name=$1",[key]);
    assert.equal(await rpc("public.record_private_object_removal($1,$2,true)",[account.id,key]),true);
  }
  assert.equal(await rpc("public.finish_private_deletion_cleanup($1)",[account.id]),"auth_pending");
  assert.equal(await rpc("public.confirm_private_auth_deletion($1)",[account.id]),false);
  await db.query("delete from auth.users where id=$1",[other]);
  assert.equal(await rpc("public.confirm_private_auth_deletion($1)",[account.id]),true);
  assert.equal(await rpc("public.confirm_private_auth_deletion($1)",[account.id]),true);
  console.log("Deletion SQL fixture passed: existing identity suspension, wrong owner, idempotency, active-work fence, partial cleanup, and Auth last.");
  console.log("SQL fixture passed: closed gate, owner/path checks, expiry, byte accounting, idempotency, fair claiming, and retry charge.");
} finally {
  await db.close();
}
