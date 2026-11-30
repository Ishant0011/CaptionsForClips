create table clipcaptions_private.account_blocks (
  user_id uuid primary key,
  state text not null check (state in ('suspended','deleting','deleted')),
  changed_at timestamptz not null default now()
);
create table clipcaptions_private.deletions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  project_id uuid,
  state text not null default 'pending' check (state in ('pending','failed','auth_pending','completed')),
  requested_at timestamptz not null default now(),
  completed_at timestamptz
);
create unique index deletion_project_once on clipcaptions_private.deletions(user_id,project_id) where project_id is not null;
create unique index deletion_account_once on clipcaptions_private.deletions(user_id) where project_id is null;
create table clipcaptions_private.deletion_objects (
  deletion_id uuid not null references clipcaptions_private.deletions(id),
  object_key text not null,
  removed_at timestamptz,
  primary key(deletion_id,object_key)
);
alter table clipcaptions_private.account_blocks enable row level security;
alter table clipcaptions_private.deletions enable row level security;
alter table clipcaptions_private.deletion_objects enable row level security;
revoke all on clipcaptions_private.account_blocks,clipcaptions_private.deletions,clipcaptions_private.deletion_objects from public,anon,authenticated;

create function clipcaptions_private.scope_open(p_user uuid,p_project uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user is not null and not exists (
    select 1 from clipcaptions_private.account_blocks where user_id=p_user
  ) and not exists (
    select 1 from clipcaptions_private.deletions where user_id=p_user and project_id=p_project
  );
$$;
revoke all on function clipcaptions_private.scope_open(uuid,uuid) from public,anon,authenticated;

create function clipcaptions_private.current_scope_open(p_project uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select clipcaptions_private.scope_open(auth.uid(),p_project);
$$;
revoke all on function clipcaptions_private.current_scope_open(uuid) from public,anon,authenticated;
grant execute on function clipcaptions_private.current_scope_open(uuid) to authenticated;

create function public.current_account_active()
returns boolean language sql stable security definer set search_path = '' as $$
  select clipcaptions_private.current_scope_open(null);
$$;
revoke all on function public.current_account_active() from public,anon,authenticated;
grant execute on function public.current_account_active() to authenticated;

create function public.operator_set_account_suspended(p_user uuid,p_suspended boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,709823));
  if p_suspended then
    insert into clipcaptions_private.account_blocks(user_id,state) values(p_user,'suspended')
    on conflict(user_id) do nothing;
  else
    delete from clipcaptions_private.account_blocks where user_id=p_user and state='suspended';
  end if;
  return exists(select 1 from clipcaptions_private.account_blocks where user_id=p_user);
end;
$$;
revoke all on function public.operator_set_account_suspended(uuid,boolean) from public,anon,authenticated;
grant execute on function public.operator_set_account_suspended(uuid,boolean) to service_role;

create policy active_project_scope on public.projects as restrictive for all to authenticated
using (clipcaptions_private.current_scope_open(id)) with check (clipcaptions_private.current_scope_open(id));
do $$
declare t text;
begin
  foreach t in array array['media_assets','caption_revisions','ingest_jobs','export_jobs'] loop
    execute format('create policy active_project_scope on public.%I as restrictive for all to authenticated using (clipcaptions_private.current_scope_open(project_id)) with check (clipcaptions_private.current_scope_open(project_id))',t);
  end loop;
end;
$$;
create policy active_account_scope on public.caption_presets as restrictive for all to authenticated
using (clipcaptions_private.current_scope_open(null)) with check (clipcaptions_private.current_scope_open(null));

create function clipcaptions_private.current_media_scope_open(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case when split_part(p_name,'/',1)=auth.uid()::text
    and split_part(p_name,'/',2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then clipcaptions_private.current_scope_open(split_part(p_name,'/',2)::uuid)
    else false end;
$$;
revoke all on function clipcaptions_private.current_media_scope_open(text) from public,anon,authenticated;
grant execute on function clipcaptions_private.current_media_scope_open(text) to authenticated;
create policy active_media_scope on storage.objects as restrictive for all to authenticated
using (bucket_id <> 'media' or clipcaptions_private.current_media_scope_open(name))
with check (bucket_id <> 'media' or clipcaptions_private.current_media_scope_open(name));

-- Fences privileged inserts, heartbeats, and result publication too.
create function clipcaptions_private.guard_project_work()
returns trigger language plpgsql security definer set search_path = '' as $$
declare project uuid;
begin
  project := case when tg_table_name='projects' then (to_jsonb(new)->>'id')::uuid
                  else (to_jsonb(new)->>'project_id')::uuid end;
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text,709823));
  if not clipcaptions_private.scope_open(new.user_id,project) then
    raise exception 'Account or project is blocked' using errcode='42501';
  end if;
  return new;
end;
$$;
revoke all on function clipcaptions_private.guard_project_work() from public,anon,authenticated;
do $$
declare t text;
begin
  foreach t in array array['projects','media_assets','caption_revisions','ingest_jobs','export_jobs','caption_presets'] loop
    execute format('create trigger guard_project_work before insert or update on public.%I for each row execute function clipcaptions_private.guard_project_work()',t);
  end loop;
end;
$$;

create function public.begin_private_deletion(p_user uuid,p_project uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare job clipcaptions_private.deletions%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,709823));
  select * into job from clipcaptions_private.deletions
    where user_id=p_user and project_id is not distinct from p_project;
  if found then return jsonb_build_object('id',job.id,'state',job.state); end if;
  if p_project is not null and not exists (
    select 1 from public.projects where id=p_project and user_id=p_user
  ) then return null; end if;
  if p_project is null then
    insert into clipcaptions_private.account_blocks(user_id,state) values(p_user,'deleting')
      on conflict(user_id) do update set state='deleting',changed_at=now();
  end if;
  insert into clipcaptions_private.deletions(user_id,project_id) values(p_user,p_project) returning * into job;
  insert into clipcaptions_private.deletion_objects(deletion_id,object_key)
    select job.id,a.object_key from public.media_assets a
    where a.user_id=p_user and (p_project is null or a.project_id=p_project)
    on conflict do nothing;
  insert into clipcaptions_private.deletion_objects(deletion_id,object_key)
    select job.id,o.name from storage.objects o where o.bucket_id='media'
      and split_part(o.name,'/',1)=p_user::text
      and (p_project is null or split_part(o.name,'/',2)=p_project::text)
    on conflict do nothing;
  return jsonb_build_object('id',job.id,'state',job.state);
end;
$$;

create function public.private_deletion_status(p_user uuid,p_project uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id',id,'state',state) from clipcaptions_private.deletions
  where user_id=p_user and project_id is not distinct from p_project;
$$;

revoke all on function public.begin_private_deletion(uuid,uuid),public.private_deletion_status(uuid,uuid) from public,anon,authenticated;
grant execute on function public.begin_private_deletion(uuid,uuid),public.private_deletion_status(uuid,uuid) to service_role;
-- An operator must close admission and drain publishers and workers before
-- invoking these maintenance RPCs. No lease proves a remote write has stopped.
create function public.prepare_private_deletion_cleanup(p_job uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare job clipcaptions_private.deletions%rowtype;
begin
  if clipcaptions_private.upload_admission_open() then raise exception 'Close upload admission'; end if;
  select * into job from clipcaptions_private.deletions where id=p_job for update;
  if not found then return null; end if;
  if job.state in ('completed','auth_pending') then return jsonb_build_object('state',job.state,'account',job.project_id is null,'userId',job.user_id); end if;
  insert into clipcaptions_private.deletion_objects(deletion_id,object_key)
    select job.id,o.name from storage.objects o where o.bucket_id='media'
      and split_part(o.name,'/',1)=job.user_id::text
      and (job.project_id is null or split_part(o.name,'/',2)=job.project_id::text)
    on conflict(deletion_id,object_key) do update set removed_at=null;
  return jsonb_build_object('state',job.state,'account',job.project_id is null,'userId',job.user_id,
    'keys',coalesce((select jsonb_agg(object_key) from (
      select object_key from clipcaptions_private.deletion_objects
      where deletion_id=p_job and removed_at is null order by object_key limit 10
    ) batch),'[]'::jsonb));
end;
$$;

create function public.record_private_object_removal(p_job uuid,p_key text,p_success boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if clipcaptions_private.upload_admission_open() then return false; end if;
  if p_success then
    if exists(select 1 from storage.objects where bucket_id='media' and name=p_key) then return false; end if;
    update clipcaptions_private.deletion_objects set removed_at=coalesce(removed_at,now())
      where deletion_id=p_job and object_key=p_key;
    return found;
  end if;
  update clipcaptions_private.deletions set state='failed' where id=p_job and state='pending';
  return false;
end;
$$;

create function public.finish_private_deletion_cleanup(p_job uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare job clipcaptions_private.deletions%rowtype;
begin
  if clipcaptions_private.upload_admission_open() then raise exception 'Close upload admission'; end if;
  select * into job from clipcaptions_private.deletions where id=p_job for update;
  if not found then return null; end if;
  if job.state in ('completed','auth_pending') then return job.state; end if;
  if exists(select 1 from clipcaptions_private.deletion_objects where deletion_id=p_job and removed_at is null)
    or exists(select 1 from storage.objects o where o.bucket_id='media'
      and split_part(o.name,'/',1)=job.user_id::text
      and (job.project_id is null or split_part(o.name,'/',2)=job.project_id::text)) then return job.state; end if;

  delete from clipcaptions_private.upload_publications p using public.media_assets a
    where p.asset_id=a.id and a.user_id=job.user_id and (job.project_id is null or a.project_id=job.project_id);
  -- Chunks, captions, revisions, exports, and job rows cascade from the project.
  delete from public.projects where user_id=job.user_id and (job.project_id is null or id=job.project_id);
  if job.project_id is null then
    delete from public.caption_presets where user_id=job.user_id;
    update clipcaptions_private.deletions set state='auth_pending' where id=p_job;
    return 'auth_pending';
  end if;
  delete from clipcaptions_private.deletion_objects where deletion_id=p_job;
  update clipcaptions_private.deletions set state='completed',completed_at=now() where id=p_job;
  return 'completed';
end;
$$;

create function public.confirm_private_auth_deletion(p_job uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare owner uuid;
begin
  update clipcaptions_private.deletions set state='completed',completed_at=now()
    where id=p_job and project_id is null and state='auth_pending'
      and not exists(select 1 from auth.users where id=deletions.user_id)
    returning user_id into owner;
  if not found then
    return exists(select 1 from clipcaptions_private.deletions where id=p_job and project_id is null and state='completed');
  end if;
  update clipcaptions_private.account_blocks set state='deleted',changed_at=now() where user_id=owner;
  delete from clipcaptions_private.deletion_objects where deletion_id=p_job;
  return true;
end;
$$;

revoke all on function public.prepare_private_deletion_cleanup(uuid),public.record_private_object_removal(uuid,text,boolean),
  public.finish_private_deletion_cleanup(uuid),public.confirm_private_auth_deletion(uuid) from public,anon,authenticated;
grant execute on function public.prepare_private_deletion_cleanup(uuid),public.record_private_object_removal(uuid,text,boolean),
  public.finish_private_deletion_cleanup(uuid),public.confirm_private_auth_deletion(uuid) to service_role;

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
      and clipcaptions_private.scope_open(user_id,project_id)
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

create or replace function public.claim_next_export_job(
  p_worker_id text,
  p_lease_seconds integer default 90
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.export_jobs%rowtype;
  v_project public.projects%rowtype;
  v_revision public.caption_revisions%rowtype;
  v_asset public.media_assets%rowtype;
  v_token uuid;
begin
  loop
    select * into v_job
    from public.export_jobs
    where format in ('mp4', 'mov_alpha')
      and (
        (status = 'queued' and next_run_at <= now())
        or (status = 'rendering' and lease_expires_at < now())
      )
      and clipcaptions_private.scope_open(user_id,project_id)
    order by next_run_at asc, created_at asc
    limit 1
    for update skip locked;

    if not found then
      return null;
    end if;

    if v_job.attempt_count >= v_job.max_attempts then
      update public.export_jobs
      set
        status = 'failed',
        attempt_token = null,
        lease_expires_at = null,
        error_code = coalesce(error_code, 'internal_error'),
        error_message = coalesce(error_message, 'Max render attempts exceeded after worker interruption.'),
        stage_message = 'Render failed after max retries',
        completed_at = now()
      where id = v_job.id;

      continue;
    end if;

    v_token := gen_random_uuid();

    update public.export_jobs
    set
      status = 'rendering',
      stage_message = case
        when v_job.format = 'mp4' then format(
          'Rendering %s MP4',
          case when v_job.resolution_tier = 'original' then 'Original size' else upper(v_job.resolution_tier) end
        )
        else 'Rendering transparent ProRes 4444 MOV'
      end,
      attempt_count = v_job.attempt_count + 1,
      attempt_token = v_token,
      worker_id = p_worker_id,
      lease_expires_at = now() + make_interval(secs => greatest(15, p_lease_seconds)),
      started_at = coalesce(v_job.started_at, now()),
      error_code = null,
      error_message = null
    where id = v_job.id
    returning * into v_job;

    select * into v_project
    from public.projects
    where id = v_job.project_id;

    select * into v_revision
    from public.caption_revisions
    where id = v_job.revision_id;

    select * into v_asset
    from public.media_assets
    where project_id = v_job.project_id
      and status = 'uploaded'
    order by created_at asc
    limit 1;

    return jsonb_build_object(
      'jobId', v_job.id,
      'projectId', v_job.project_id,
      'revisionId', v_job.revision_id,
      'revisionNumber', v_job.revision_number,
      'userId', v_job.user_id,
      'format', v_job.format,
      'resolutionTier', coalesce(v_job.resolution_tier, '1080p'),
      'attemptCount', v_job.attempt_count,
      'maxAttempts', v_job.max_attempts,
      'attemptToken', v_job.attempt_token,
      'bucketId', v_job.bucket_id,
      'projectTitle', v_project.title,
      'mediaKind', coalesce(v_project.media_kind, v_asset.media_kind, 'video'),
      'durationMs', coalesce(v_project.duration_ms, v_asset.duration_ms),
      'previewObjectKey', v_project.preview_object_key,
      'previewWidth', v_project.preview_width,
      'previewHeight', v_project.preview_height,
      'sourceObjectKey', v_asset.object_key,
      'sourceWidth', v_asset.width,
      'sourceHeight', v_asset.height,
      'sourceRotationDeg', coalesce(v_asset.rotation_deg, 0),
      'style', v_revision.style,
      'cues', v_revision.cues
    );
  end loop;
end;
$$;

create or replace function public.bounded_upload_step(p_user uuid, p_asset uuid, p_mode text, p_offset bigint, p_chunk text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  asset public.media_assets%rowtype;
  allowance bigint;
  current_offset bigint;
  payload_bytes bytea;
begin
  if not clipcaptions_private.upload_admission_open() then return null; end if;
  if p_mode not in ('head','patch','read') or p_mode is null then
    raise exception 'Invalid upload operation' using errcode = '22023';
  end if;
  select * into asset from public.media_assets
    where id = p_asset and user_id = p_user and bucket_id = 'media' and status = 'pending'
    for update;
  if not found or not clipcaptions_private.scope_open(p_user,asset.project_id) then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,709823));
  if not clipcaptions_private.scope_open(p_user,asset.project_id) then return null; end if;
  select bytes into allowance from clipcaptions_private.upload_reservations
    where asset_id = p_asset and user_id = p_user
      and reserved_at > clock_timestamp() - interval '24 hours';
  if not found or allowance is distinct from asset.expected_size_bytes then return null; end if;

  select coalesce(max(start_offset + octet_length(payload)),0) into current_offset
    from clipcaptions_private.upload_chunks where asset_id = p_asset;

  if p_mode = 'head' then
    return jsonb_build_object('length', allowance, 'offset', current_offset);
  end if;
  if p_mode = 'read' then
    if current_offset <> allowance then return null; end if;
    return (select jsonb_build_object('chunk', encode(payload,'base64'))
      from clipcaptions_private.upload_chunks
      where asset_id = p_asset and start_offset = p_offset);
  end if;

  if p_offset is distinct from current_offset then
    return jsonb_build_object('conflict', true, 'offset', current_offset);
  end if;
  if p_chunk is null or length(p_chunk) > 1398104 or current_offset >= allowance then
    raise exception 'Invalid chunk length' using errcode = '22023';
  end if;
  payload_bytes := decode(p_chunk, 'base64');
  if octet_length(payload_bytes) <> least(1048576, allowance - current_offset) then
    raise exception 'Invalid chunk length' using errcode = '22023';
  end if;
  insert into clipcaptions_private.upload_chunks values (p_asset,current_offset,payload_bytes);
  return jsonb_build_object('offset',current_offset + octet_length(payload_bytes));
end;
$$;

create or replace function public.reserve_paid_work(p_kind text,p_user uuid,p_key text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  limits clipcaptions_private.paid_work_limits%rowtype;
  cutoff timestamptz;
  account_count bigint;
  total_count bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,709823));
  if not clipcaptions_private.scope_open(p_user,null) then return 'paused'; end if;
  update clipcaptions_private.paid_work_limits set kind = p_kind
    where kind = p_kind returning * into limits;
  if not found or not limits.enabled then return 'paused'; end if;
  cutoff := clock_timestamp() - interval '24 hours';
  if exists (
    select 1 from clipcaptions_private.paid_work_attempts
    where kind = p_kind and user_id = p_user and request_key = p_key
  ) then return 'duplicate'; end if;

  select count(*) filter (where user_id = p_user), count(*)
    into account_count,total_count
    from clipcaptions_private.paid_work_attempts
    where kind = p_kind and reserved_at > cutoff;
  if account_count >= limits.account_daily_attempts or total_count >= limits.global_daily_attempts then
    return 'limited';
  end if;

  insert into clipcaptions_private.paid_work_attempts(kind,user_id,request_key)
    values (p_kind,p_user,p_key);
  return 'reserved';
end;
$$;

create or replace function public.upload_publication_read(p_user uuid,p_asset uuid,p_token uuid,p_offset bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.media_assets where id=p_asset and user_id=p_user and status='pending' for update;
  if not found or not exists (
    select 1 from clipcaptions_private.upload_publications
    where asset_id=p_asset and token=p_token and state='publishing'
      and write_started and lease_until > clock_timestamp()
  ) then return null; end if;
  return public.bounded_upload_step(p_user,p_asset,'read',p_offset,null);
end;
$$;

create or replace function public.upload_publication_claim(p_user uuid,p_asset uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a public.media_assets%rowtype;
  p clipcaptions_private.upload_publications%rowtype;
  progress jsonb;
begin
  if not clipcaptions_private.upload_admission_open() then return null; end if;
  select * into a from public.media_assets where id=p_asset and user_id=p_user and status='pending' for update;
  if not found or not clipcaptions_private.scope_open(p_user,a.project_id) then return null; end if;
  select * into p from clipcaptions_private.upload_publications where asset_id=p_asset for update;
  if not found or p.state not in ('staged','publishing') or p.lease_until > clock_timestamp() then return null; end if;
  if not p.write_started then
    progress := public.bounded_upload_step(p_user,p_asset,'head',0,null);
    if progress is null or (progress->>'offset')::bigint <> p.bytes then return null; end if;
  end if;
  update clipcaptions_private.upload_publications
    set state='publishing', token=gen_random_uuid(), lease_until=clock_timestamp()+interval '2 minutes'
    where asset_id=p_asset returning * into p;
  return jsonb_build_object('token',p.token,'publicationId',p.publication_id,'mayWrite',not p.write_started);
end;
$$;

create or replace function public.upload_publication_start(p_user uuid,p_asset uuid,p_token uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not clipcaptions_private.upload_admission_open() then return false; end if;
  perform 1 from public.media_assets where id=p_asset and user_id=p_user and status='pending' and clipcaptions_private.scope_open(p_user,project_id) for update;
  if not found then return false; end if;
  update clipcaptions_private.upload_publications set write_started=true
    where asset_id=p_asset and token=p_token and state='publishing'
      and not write_started and lease_until > clock_timestamp();
  return found;
end;
$$;

create or replace function public.upload_publication_finish(p_user uuid,p_project uuid,p_asset uuid,p_token uuid,p_bytes bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a public.media_assets%rowtype;
  p clipcaptions_private.upload_publications%rowtype;
  result jsonb;
begin
  if not clipcaptions_private.upload_admission_open() then return null; end if;
  select * into a from public.media_assets where id=p_asset and project_id=p_project and user_id=p_user for update;
  if not found or not clipcaptions_private.scope_open(p_user,a.project_id) then return null; end if;
  select * into p from clipcaptions_private.upload_publications where asset_id=p_asset for update;
  if a.status='uploaded' then
    -- Existing finalizer remains idempotent for already-completed allocations.
    return public.finalize_upload_and_enqueue_ingest(p_user,p_project,p_asset,a.verified_size_bytes);
  end if;
  if a.status <> 'pending' or p.state is distinct from 'publishing'
     or p.token is distinct from p_token or p.lease_until <= clock_timestamp()
     or not p.write_started or p.bytes is distinct from p_bytes then return null; end if;

  -- Recovery still requires the original reservation to be valid.
  -- The legacy trigger still checks byte integrity. Keep expired attempts held
  -- until operator reconciliation rather than extending the original reservation.
  result := public.finalize_upload_and_enqueue_ingest(p_user,p_project,p_asset,p_bytes);
  update clipcaptions_private.upload_publications set state='complete',token=null,lease_until=null where asset_id=p_asset;
  return result;
end;
$$;

create or replace function public.expire_upload_publications(p_limit integer default 10)
returns integer language plpgsql security definer set search_path = '' as $$
declare item record; expired integer := 0;
begin
  for item in select a.id,a.user_id from public.media_assets a
    join clipcaptions_private.upload_publications p on p.asset_id=a.id
    join clipcaptions_private.upload_reservations r on r.asset_id=a.id
    where clipcaptions_private.scope_open(a.user_id,a.project_id) and p.state in ('staged','publishing') and r.reserved_at <= clock_timestamp()-interval '24 hours'
    order by r.reserved_at limit least(100,greatest(1,coalesce(p_limit,10)))
    for update of a skip locked
  loop
    perform public.cancel_upload_publication(item.user_id,item.id);
    expired := expired + 1;
  end loop;
  return expired;
end;
$$;
