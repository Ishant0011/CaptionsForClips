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

  console.log("SQL fixture passed: closed gate, owner/path checks, expiry, byte accounting, idempotency, fair claiming, and retry charge.");
} finally {
  await db.close();
}
