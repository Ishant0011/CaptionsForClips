-- Browser allocations now use authenticated app ingress. Even if a legacy
-- permissive policy remains, browser roles cannot write media objects.
create policy media_no_direct_insert on storage.objects as restrictive
for insert to anon, authenticated with check (bucket_id <> 'media');
create policy media_no_direct_update on storage.objects as restrictive
for update to anon, authenticated using (bucket_id <> 'media') with check (bucket_id <> 'media');

create table clipcaptions_private.upload_chunks (
  asset_id uuid not null references public.media_assets(id) on delete cascade,
  start_offset bigint not null check (start_offset >= 0),
  payload bytea not null check (octet_length(payload) between 1 and 1048576),
  primary key (asset_id, start_offset)
);
alter table clipcaptions_private.upload_chunks enable row level security;
revoke all on clipcaptions_private.upload_chunks from public, anon, authenticated;

create function public.bounded_upload_step(p_user uuid, p_asset uuid, p_mode text, p_offset bigint, p_chunk text)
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
  if not found then return null; end if;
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
revoke all on function public.bounded_upload_step(uuid,uuid,text,bigint,text) from public, anon, authenticated;
grant execute on function public.bounded_upload_step(uuid,uuid,text,bigint,text) to service_role;

create function clipcaptions_private.clear_finalized_upload_chunks()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from clipcaptions_private.upload_chunks where asset_id = new.id;
  return new;
end;
$$;
revoke all on function clipcaptions_private.clear_finalized_upload_chunks() from public, anon, authenticated;
create trigger clear_finalized_upload_chunks after update of status on public.media_assets
for each row when (old.status = 'pending' and new.status = 'uploaded')
execute function clipcaptions_private.clear_finalized_upload_chunks();

-- Operator-run, bounded cleanup. Expired sessions cannot accept new chunks.
create function public.prune_expired_upload_chunks(p_limit integer default 10)
returns integer language sql security definer set search_path = '' as $$
  with expired as (
    select asset.id from public.media_assets asset
    join clipcaptions_private.upload_reservations r on r.asset_id = asset.id
    where r.reserved_at <= clock_timestamp() - interval '24 hours'
      and exists (select 1 from clipcaptions_private.upload_chunks where asset_id = asset.id)
    order by r.reserved_at limit least(100,greatest(1,coalesce(p_limit,10)))
    for update of asset skip locked
  ), removed as (
    delete from clipcaptions_private.upload_chunks c using expired e
    where c.asset_id = e.id returning 1
  )
  select count(*)::integer from removed;
$$;
revoke all on function public.prune_expired_upload_chunks(integer) from public, anon, authenticated;
grant execute on function public.prune_expired_upload_chunks(integer) to service_role;