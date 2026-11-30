-- An allocation reserves declared bytes, not bytes accepted by direct TUS.
-- Keep the independent Storage admission switch closed until the transport
-- enforces the same limit before bytes reach Storage.
create table clipcaptions_private.budget_limits (
  singleton boolean primary key default true check (singleton),
  account_upload_bytes bigint not null check (account_upload_bytes > 0),
  global_upload_bytes bigint not null check (global_upload_bytes > 0),
  account_ingest_seconds integer not null check (account_ingest_seconds >= 180),
  global_ingest_seconds integer not null check (global_ingest_seconds >= 180)
);
insert into clipcaptions_private.budget_limits values
  (true, 314572800, 3145728000, 1800, 18000);

create table clipcaptions_private.upload_reservations (
  asset_id uuid primary key,
  user_id uuid not null,
  request_id uuid not null,
  bytes bigint not null check (bytes > 0),
  reserved_at timestamptz not null default clock_timestamp(),
  unique (user_id, request_id)
);

create table clipcaptions_private.ingest_reservations (
  attempt_token uuid primary key,
  user_id uuid not null,
  reserved_at timestamptz not null default clock_timestamp()
);
create index upload_reservations_window on clipcaptions_private.upload_reservations (reserved_at);
create index ingest_reservations_window on clipcaptions_private.ingest_reservations (reserved_at);

alter table clipcaptions_private.budget_limits enable row level security;
alter table clipcaptions_private.upload_reservations enable row level security;
alter table clipcaptions_private.ingest_reservations enable row level security;
revoke all on table clipcaptions_private.budget_limits,
  clipcaptions_private.upload_reservations, clipcaptions_private.ingest_reservations
  from public, anon, authenticated;

create function public.reserve_upload_allocation(
  p_user_id uuid, p_request_id uuid, p_project_id uuid, p_asset_id uuid,
  p_title text, p_extension text, p_filename text, p_mime_type text, p_bytes bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  limits clipcaptions_private.budget_limits%rowtype;
  existing clipcaptions_private.upload_reservations%rowtype;
  asset public.media_assets%rowtype;
  account_bytes bigint;
  global_bytes bigint;
  cutoff timestamptz;
  object_path text;
begin
  if p_bytes is null or p_bytes not between 1 and 157286400
     or p_extension is null or p_extension not in ('mp4', 'mov', 'mp3', 'wav') then
    raise exception 'Invalid upload allocation' using errcode = '22023';
  end if;

  update clipcaptions_private.budget_limits set singleton = true
    where singleton returning * into strict limits;
  cutoff := clock_timestamp() - interval '24 hours';

  select * into existing from clipcaptions_private.upload_reservations
    where user_id = p_user_id and request_id = p_request_id;
  if found then
    select * into asset from public.media_assets where id = existing.asset_id;
    if not found or existing.reserved_at <= cutoff or asset.status <> 'pending'
       or existing.bytes <> p_bytes or asset.mime_type <> p_mime_type
       or asset.original_filename <> p_filename then
      raise exception 'Upload allocation cannot be reused' using errcode = '22023';
    end if;
    return jsonb_build_object('projectId', asset.project_id, 'assetId', asset.id, 'objectKey', asset.object_key);
  end if;

  select coalesce(sum(bytes) filter (where user_id = p_user_id), 0), coalesce(sum(bytes), 0)
    into account_bytes, global_bytes
    from clipcaptions_private.upload_reservations where reserved_at > cutoff;
  if account_bytes + p_bytes > limits.account_upload_bytes
     or global_bytes + p_bytes > limits.global_upload_bytes then
    return null;
  end if;

  object_path := p_user_id::text || '/' || p_project_id::text || '/' || p_asset_id::text || '.' || p_extension;
  insert into public.projects (id, user_id, title, status)
    values (p_project_id, p_user_id, p_title, 'uploading');
  insert into public.media_assets (id, project_id, user_id, bucket_id, object_key,
    original_filename, mime_type, expected_size_bytes, status)
    values (p_asset_id, p_project_id, p_user_id, 'media', object_path, p_filename, p_mime_type, p_bytes, 'pending');
  insert into clipcaptions_private.upload_reservations (asset_id, user_id, request_id, bytes)
    values (p_asset_id, p_user_id, p_request_id, p_bytes);
  return jsonb_build_object('projectId', p_project_id, 'assetId', p_asset_id, 'objectKey', object_path);
end;
$$;
revoke all on function public.reserve_upload_allocation(uuid,uuid,uuid,uuid,text,text,text,text,bigint)
  from public, anon, authenticated;
grant execute on function public.reserve_upload_allocation(uuid,uuid,uuid,uuid,text,text,text,text,bigint)
  to service_role;

create or replace function public.claim_next_ingest_job(
  p_worker_id text,
  p_lease_seconds integer default 60
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job public.ingest_jobs%rowtype;
  v_asset public.media_assets%rowtype;
  v_token uuid;
  limits clipcaptions_private.budget_limits%rowtype;
  cutoff timestamptz;
begin
  update clipcaptions_private.budget_limits set singleton = true
    where singleton returning * into strict limits;
  cutoff := clock_timestamp() - interval '24 hours';
  if (select count(*) from clipcaptions_private.ingest_reservations where reserved_at > cutoff)
     >= limits.global_ingest_seconds / 180 then
    return null;
  end if;
  loop
    select * into v_job
    from public.ingest_jobs
    where
      ((status = 'queued' and next_run_at <= now())
      or (status in ('probing', 'transcoding', 'transcribing') and lease_expires_at < now()))
      and (select count(*) from clipcaptions_private.ingest_reservations as reservation
        where reservation.user_id = ingest_jobs.user_id and reservation.reserved_at > cutoff)
        < limits.account_ingest_seconds / 180
    order by next_run_at asc, created_at asc
    limit 1
    for update skip locked;

    if not found then
      return null;
    end if;

    -- Bounded retries: if expired-lease job already hit max_attempts, fail it cleanly
    if v_job.attempt_count >= v_job.max_attempts then
      update public.ingest_jobs
      set
        status = 'failed',
        attempt_token = null,
        lease_expires_at = null,
        error_code = coalesce(error_code, 'internal_error'),
        error_message = coalesce(error_message, 'Max processing attempts exceeded after worker interruption.'),
        stage_message = 'Processing failed after max retries',
        completed_at = now()
      where id = v_job.id;

      update public.projects
      set
        status = 'failed',
        last_error_code = coalesce(v_job.error_code, 'internal_error'),
        last_error_message = coalesce(v_job.error_message, 'Max processing attempts exceeded after worker interruption.')
      where id = v_job.project_id;

      continue;
    end if;

    v_token := gen_random_uuid();
    insert into clipcaptions_private.ingest_reservations (attempt_token, user_id)
      values (v_token, v_job.user_id);

    update public.ingest_jobs
    set
      status = 'probing',
      stage_message = 'Probing uploaded media',
      attempt_count = v_job.attempt_count + 1,
      attempt_token = v_token,
      worker_id = p_worker_id,
      lease_expires_at = now() + make_interval(secs => greatest(10, p_lease_seconds)),
      started_at = coalesce(v_job.started_at, now()),
      error_code = null,
      error_message = null
    where id = v_job.id
    returning * into v_job;

    update public.projects
    set status = 'processing', last_error_code = null, last_error_message = null
    where id = v_job.project_id;

    select * into v_asset
    from public.media_assets
    where id = v_job.media_asset_id;

    return jsonb_build_object(
      'jobId', v_job.id,
      'projectId', v_job.project_id,
      'mediaAssetId', v_job.media_asset_id,
      'userId', v_job.user_id,
      'attemptCount', v_job.attempt_count,
      'maxAttempts', v_job.max_attempts,
      'attemptToken', v_job.attempt_token,
      'bucketId', v_asset.bucket_id,
      'objectKey', v_asset.object_key,
      'originalFilename', v_asset.original_filename,
      'mimeType', v_asset.mime_type,
      'verifiedSizeBytes', coalesce(v_asset.verified_size_bytes, v_asset.expected_size_bytes)
    );
  end loop;
end;
$$;



-- The existing admission policies require a pending owner-scoped asset and
-- the independent Storage switch. Also require an active byte reservation.
create function clipcaptions_private.has_upload_reservation(p_asset_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from clipcaptions_private.upload_reservations
    where asset_id = p_asset_id and user_id = (select auth.uid())
      and reserved_at > now() - interval '24 hours'
  );
$$;
revoke all on function clipcaptions_private.has_upload_reservation(uuid) from public, anon, authenticated;
grant execute on function clipcaptions_private.has_upload_reservation(uuid) to authenticated;

create policy media_budget_insert on storage.objects as restrictive for insert to authenticated
with check (
  bucket_id <> 'media' or exists (
    select 1 from public.media_assets as asset
    where asset.bucket_id = storage.objects.bucket_id
      and asset.object_key = storage.objects.name
      and asset.user_id = (select auth.uid())
      and clipcaptions_private.has_upload_reservation(asset.id)
  )
);
create policy media_budget_update on storage.objects as restrictive for update to authenticated
using (true)
with check (
  bucket_id <> 'media' or exists (
    select 1 from public.media_assets as asset
    where asset.bucket_id = storage.objects.bucket_id
      and asset.object_key = storage.objects.name
      and asset.user_id = (select auth.uid())
      and clipcaptions_private.has_upload_reservation(asset.id)
  )
);

-- A pending transfer cannot be finalized after its budget reservation expires.
create function clipcaptions_private.check_upload_finalization()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if old.status = 'pending' and new.status = 'uploaded' and not exists (
    select 1 from clipcaptions_private.upload_reservations
    where asset_id = old.id and user_id = old.user_id
      and bytes = new.verified_size_bytes
      and reserved_at > clock_timestamp() - interval '24 hours'
  ) then
    raise exception 'Upload reservation expired or invalid' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke all on function clipcaptions_private.check_upload_finalization() from public, anon, authenticated;
create trigger check_upload_finalization before update on public.media_assets
for each row execute function clipcaptions_private.check_upload_finalization();

revoke all on function public.claim_next_ingest_job(text,integer) from public, anon, authenticated;
grant execute on function public.claim_next_ingest_job(text,integer) to service_role;
