-- Private request records. The service role performs mutations after server-side identity checks.
create table public.upload_acceptances (
  user_id uuid not null references auth.users(id) on delete cascade,
  policy_version text not null,
  accepted_at timestamptz not null default now(),
  primary key (user_id, policy_version)
);

create table public.copyright_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_email text not null,
  reporter_name text not null,
  kind text not null check (kind in ('notice', 'counter_notice')),
  details text not null,
  received_at timestamptz not null default now(),
  status text not null default 'received' check (status in ('received','reviewing','resolved'))
);

-- Queue rows deliberately survive the deletion of the associated project/user.
create table public.erasure_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  project_id uuid,
  created_at timestamptz not null default now(),
  run_after timestamptz not null default now(),
  lease_token uuid,
  lease_until timestamptz,
  first_sweep_done boolean not null default false
);
create unique index erasure_project_once on public.erasure_requests(project_id) where project_id is not null;
create unique index erasure_account_once on public.erasure_requests(user_id) where project_id is null;
create index erasure_schedule on public.erasure_requests(run_after);

alter table public.upload_acceptances enable row level security;
alter table public.copyright_reports enable row level security;
alter table public.erasure_requests enable row level security;
revoke all on public.upload_acceptances, public.copyright_reports, public.erasure_requests from public, anon, authenticated;
grant select, insert, update, delete on public.upload_acceptances, public.copyright_reports, public.erasure_requests to service_role;

-- Serialize new projects with account deletion even if a request got past getUser earlier.
create function public.guard_project_owner_erasure() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text, 475198));
  if exists (select 1 from public.erasure_requests where user_id = new.user_id and project_id is null) then
    raise exception 'Account deletion pending' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_project_owner_erasure() from public, anon, authenticated;
create trigger projects_guard_erasure before insert on public.projects
for each row execute function public.guard_project_owner_erasure();

create function public.request_erasure(p_user uuid, p_project uuid)
returns boolean language plpgsql set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text, 475198));
  if p_project is null then
    insert into public.erasure_requests(user_id) values (p_user) on conflict do nothing;
    delete from public.projects where user_id = p_user;
    delete from public.caption_presets where user_id = p_user;
    delete from public.upload_acceptances where user_id = p_user;
  else
    if not exists (select 1 from public.projects where id = p_project and user_id = p_user for update) then
      return exists (select 1 from public.erasure_requests where project_id = p_project and user_id = p_user);
    end if;
    insert into public.erasure_requests(user_id, project_id) values (p_user, p_project) on conflict do nothing;
    delete from public.projects where id = p_project and user_id = p_user;
  end if;
  return true;
end;
$$;

-- Keep authenticated object reads in step with project visibility, including pending originals.
create policy media_objects_require_live_project on storage.objects as restrictive
for select to authenticated using (
  bucket_id <> 'media' or exists (
    select 1 from public.projects p
    where p.user_id = auth.uid() and p.id::text = (storage.foldername(name))[2]
  )
);

create function public.claim_erasure()
returns setof public.erasure_requests language sql set search_path = '' as $$
  with pending as (
    select id from public.erasure_requests
    where run_after <= now() and (lease_until is null or lease_until <= now())
    order by run_after
    for update skip locked limit 1
  )
  update public.erasure_requests r
  set lease_token = gen_random_uuid(), lease_until = now() + interval '25 minutes'
  from pending where r.id = pending.id returning r.*;
$$;

-- Only list names in the claimed owner's prefix, including untracked artifacts.
-- Physical deletion uses the Storage API rather than deleting SQL metadata.
create function public.erasure_object_names(p_id uuid, p_token uuid)
returns table (name text) language sql set search_path = '' as $$
  select o.name from public.erasure_requests r join storage.objects o
    on o.bucket_id = 'media'
    and o.name like r.user_id::text || '/' || coalesce(r.project_id::text || '/', '') || '%'
  where r.id = p_id and r.lease_token = p_token and r.lease_until > now()
  order by o.name limit 100;
$$;

revoke all on function public.request_erasure(uuid, uuid), public.claim_erasure(), public.erasure_object_names(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.request_erasure(uuid, uuid), public.claim_erasure(), public.erasure_object_names(uuid, uuid)
  to service_role;
