create table clipcaptions_private.upload_publications (
  asset_id uuid primary key references public.media_assets(id),
  user_id uuid not null,
  bytes bigint not null check (bytes > 0),
  state text not null check (state in ('staged','publishing','complete','cancel_pending','cancelled')),
  publication_id uuid not null default gen_random_uuid(),
  token uuid,
  lease_until timestamptz,
  write_started boolean not null default false
);
alter table clipcaptions_private.upload_publications enable row level security;
revoke all on clipcaptions_private.upload_publications from public, anon, authenticated;

-- Existing pending allocations may have attempted a write under the old route.
-- Quarantine them rather than assume they have no object or trust its size.
insert into clipcaptions_private.upload_publications(asset_id,user_id,bytes,state,write_started)
select a.id,a.user_id,r.bytes,'cancel_pending',true
from public.media_assets a join clipcaptions_private.upload_reservations r on r.asset_id=a.id
where a.status='pending';
update public.media_assets set status='failed' where id in (
  select asset_id from clipcaptions_private.upload_publications where state='cancel_pending'
);

alter table clipcaptions_private.budget_limits
  add column account_outstanding_uploads integer not null default 3 check (account_outstanding_uploads > 0),
  add column global_outstanding_uploads integer not null default 50 check (global_outstanding_uploads > 0),
  add column account_staged_bytes bigint not null default 314572800 check (account_staged_bytes > 0),
  add column global_staged_bytes bigint not null default 3145728000 check (global_staged_bytes > 0);

create function clipcaptions_private.open_upload_publication()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  limits clipcaptions_private.budget_limits%rowtype;
  account_uploads bigint; total_uploads bigint;
  account_bytes bigint; total_bytes bigint;
begin
  -- The allocation RPC already holds this row. All admissions serialize here.
  select * into strict limits from clipcaptions_private.budget_limits where singleton for update;
  select count(*) filter (where user_id=new.user_id),count(*),
    coalesce(sum(bytes) filter (where user_id=new.user_id),0),coalesce(sum(bytes),0)
    into account_uploads,total_uploads,account_bytes,total_bytes
  from clipcaptions_private.upload_publications
  where state in ('staged','publishing','cancel_pending');
  if account_uploads >= limits.account_outstanding_uploads
     or total_uploads >= limits.global_outstanding_uploads
     or account_bytes + new.bytes > limits.account_staged_bytes
     or total_bytes + new.bytes > limits.global_staged_bytes then
    raise exception 'Outstanding upload budget reached' using errcode='P0429';
  end if;
  insert into clipcaptions_private.upload_publications(asset_id,user_id,bytes,state)
    values (new.asset_id,new.user_id,new.bytes,'staged');
  return new;
end;
$$;
create trigger open_upload_publication after insert on clipcaptions_private.upload_reservations
for each row execute function clipcaptions_private.open_upload_publication();

create function public.upload_publication_claim(p_user uuid,p_asset uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a public.media_assets%rowtype;
  p clipcaptions_private.upload_publications%rowtype;
  progress jsonb;
begin
  if not clipcaptions_private.upload_admission_open() then return null; end if;
  select * into a from public.media_assets where id=p_asset and user_id=p_user and status='pending' for update;
  if not found then return null; end if;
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

-- Commit the write intent before dispatch. An ambiguous result can only be
-- reconciled, never redispatched automatically.
create function public.upload_publication_start(p_user uuid,p_asset uuid,p_token uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not clipcaptions_private.upload_admission_open() then return false; end if;
  perform 1 from public.media_assets where id=p_asset and user_id=p_user and status='pending' for update;
  if not found then return false; end if;
  update clipcaptions_private.upload_publications set write_started=true
    where asset_id=p_asset and token=p_token and state='publishing'
      and not write_started and lease_until > clock_timestamp();
  return found;
end;
$$;

-- Put the token fence around the existing transactional ingest finalizer.
create function public.upload_publication_finish(p_user uuid,p_project uuid,p_asset uuid,p_token uuid,p_bytes bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a public.media_assets%rowtype;
  p clipcaptions_private.upload_publications%rowtype;
  result jsonb;
begin
  if not clipcaptions_private.upload_admission_open() then return null; end if;
  select * into a from public.media_assets where id=p_asset and project_id=p_project and user_id=p_user for update;
  if not found then return null; end if;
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

create function public.cancel_upload_publication(p_user uuid,p_asset uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare p clipcaptions_private.upload_publications%rowtype;
begin
  perform 1 from public.media_assets where id=p_asset and user_id=p_user for update;
  if not found then return null; end if;
  select * into p from clipcaptions_private.upload_publications where asset_id=p_asset for update;
  if not found then return null; end if;
  if p.state in ('complete','cancel_pending','cancelled') then return p.state; end if;
  update public.media_assets set status='failed' where id=p_asset and status='pending';
  delete from clipcaptions_private.upload_chunks where asset_id=p_asset;
  update clipcaptions_private.upload_publications
    set state=case when write_started then 'cancel_pending' else 'cancelled' end,
        token=null,lease_until=null
    where asset_id=p_asset returning * into p;
  return p.state;
end;
$$;

revoke all on function clipcaptions_private.open_upload_publication() from public,anon,authenticated;
revoke execute on function public.finalize_upload_and_enqueue_ingest(uuid,uuid,uuid,bigint,timestamptz) from service_role;
revoke all on function public.upload_publication_claim(uuid,uuid), public.upload_publication_start(uuid,uuid,uuid),
  public.upload_publication_finish(uuid,uuid,uuid,uuid,bigint), public.cancel_upload_publication(uuid,uuid)
  from public,anon,authenticated;
grant execute on function public.upload_publication_claim(uuid,uuid), public.upload_publication_start(uuid,uuid,uuid),
  public.upload_publication_finish(uuid,uuid,uuid,uuid,bigint), public.cancel_upload_publication(uuid,uuid) to service_role;
create function public.upload_publication_read(p_user uuid,p_asset uuid,p_token uuid,p_offset bigint)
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

create function public.expire_upload_publications(p_limit integer default 10)
returns integer language plpgsql security definer set search_path = '' as $$
declare item record; expired integer := 0;
begin
  for item in select a.id,a.user_id from public.media_assets a
    join clipcaptions_private.upload_publications p on p.asset_id=a.id
    join clipcaptions_private.upload_reservations r on r.asset_id=a.id
    where p.state in ('staged','publishing') and r.reserved_at <= clock_timestamp()-interval '24 hours'
    order by r.reserved_at limit least(100,greatest(1,coalesce(p_limit,10)))
    for update of a skip locked
  loop
    perform public.cancel_upload_publication(item.user_id,item.id);
    expired := expired + 1;
  end loop;
  return expired;
end;
$$;
revoke all on function public.upload_publication_read(uuid,uuid,uuid,bigint), public.expire_upload_publications(integer)
from public,anon,authenticated;
grant execute on function public.upload_publication_read(uuid,uuid,uuid,bigint), public.expire_upload_publications(integer)
to service_role;
revoke execute on function public.prune_expired_upload_chunks(integer) from service_role;

-- Only use this maintenance interface after proof that old publication
-- requests have drained. A database lease cannot cancel a remote write.
create function public.list_cancelled_upload_objects()
returns table(asset_id uuid, object_key text)
language plpgsql security definer set search_path = '' as $$
begin
  if clipcaptions_private.upload_admission_open() then
    raise exception 'Close database upload admission before Storage cleanup';
  end if;
  return query select a.id,a.object_key from public.media_assets a
  join clipcaptions_private.upload_publications p on p.asset_id=a.id
  where p.state='cancel_pending' and a.status='failed' and a.bucket_id='media'
  order by a.created_at,a.id limit 10;
end;
$$;
create function public.confirm_cancelled_upload_cleanup(p_asset uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if clipcaptions_private.upload_admission_open() then return false; end if;
  update clipcaptions_private.upload_publications set state='cancelled'
    where asset_id=p_asset and state='cancel_pending';
  return found or exists (select 1 from clipcaptions_private.upload_publications
    where asset_id=p_asset and state='cancelled');
end;
$$;
revoke all on function public.list_cancelled_upload_objects(),public.confirm_cancelled_upload_cleanup(uuid)
from public,anon,authenticated;
grant execute on function public.list_cancelled_upload_objects(),public.confirm_cancelled_upload_cleanup(uuid)
to service_role;
