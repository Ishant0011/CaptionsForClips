-- Direct authenticated uploads require an independent Storage-side switch.
-- Existing permissive owner policies still apply. These restrictive policies
-- also apply if another permissive upload policy is added later.
create schema if not exists clipcaptions_private;
revoke all on schema clipcaptions_private from public, anon, authenticated;
grant usage on schema clipcaptions_private to authenticated;

create table clipcaptions_private.upload_admission (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false
);
alter table clipcaptions_private.upload_admission enable row level security;
revoke all on table clipcaptions_private.upload_admission from public, anon, authenticated;
insert into clipcaptions_private.upload_admission (enabled) values (false);

create function clipcaptions_private.upload_admission_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select enabled from clipcaptions_private.upload_admission where singleton),
    false
  );
$$;
revoke all on function clipcaptions_private.upload_admission_open() from public, anon, authenticated;
grant execute on function clipcaptions_private.upload_admission_open() to authenticated;

create policy media_admission_insert on storage.objects
  as restrictive for insert to authenticated
  with check (
    bucket_id <> 'media' or (
      clipcaptions_private.upload_admission_open()
      and exists (
        select 1 from public.media_assets as asset
        where asset.bucket_id = storage.objects.bucket_id
          and asset.object_key = storage.objects.name
          and asset.user_id = (select auth.uid())
          and asset.status = 'pending'
          and asset.created_at > now() - interval '24 hours'
      )
    )
  );

create policy media_admission_update on storage.objects
  as restrictive for update to authenticated
  using (
    bucket_id <> 'media' or clipcaptions_private.upload_admission_open()
  )
  with check (
    bucket_id <> 'media' or (
      clipcaptions_private.upload_admission_open()
      and exists (
        select 1 from public.media_assets as asset
        where asset.bucket_id = storage.objects.bucket_id
          and asset.object_key = storage.objects.name
          and asset.user_id = (select auth.uid())
          and asset.status = 'pending'
          and asset.created_at > now() - interval '24 hours'
      )
    )
  );
