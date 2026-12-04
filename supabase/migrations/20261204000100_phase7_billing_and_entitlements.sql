-- Phase 7: India Test Billing (Razorpay Subscriptions), Durable Caption-Minute Ledger, and Entitlements
-- All billing mutations are strictly server-controlled via service_role RPCs.

create table if not exists public.billing_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id text not null check (plan_id in ('first_cut', 'jump_cut', 'match_cut', 'master_cut')),
  provider text not null default 'razorpay' check (provider in ('razorpay')),
  provider_subscription_id text not null unique,
  provider_customer_id text,
  provider_plan_id text not null,
  status text not null check (
    status in (
      'created',
      'authenticated',
      'active',
      'pending',
      'halted',
      'cancelled',
      'completed',
      'expired'
    )
  ),
  cancel_at_cycle_end boolean not null default false,
  current_period_start timestamptz,
  current_period_end timestamptz,
  paid_through_at timestamptz,
  last_event_created_at bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists billing_subscriptions_user_idx
  on public.billing_subscriptions (user_id, updated_at desc);

create table if not exists public.billing_webhook_events (
  provider text not null default 'razorpay',
  event_id text not null,
  event_type text not null,
  provider_subscription_id text,
  payload_sha256 text not null,
  event_created_at bigint not null default 0,
  outcome text not null default 'applied',
  processed_at timestamptz not null default now(),
  primary key (provider, event_id)
);

create table if not exists public.caption_minute_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  period_key text not null,
  job_key text not null,
  project_id uuid references public.projects (id) on delete set null,
  asset_id uuid references public.media_assets (id) on delete set null,
  status text not null check (status in ('reserved', 'committed', 'released')),
  reserved_seconds integer not null check (reserved_seconds >= 0),
  committed_seconds integer check (committed_seconds is null or committed_seconds >= 0),
  release_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, job_key)
);

create index if not exists caption_minute_ledger_user_period_idx
  on public.caption_minute_ledger (user_id, period_key, status);

alter table public.billing_subscriptions enable row level security;
alter table public.billing_webhook_events enable row level security;
alter table public.caption_minute_ledger enable row level security;

drop policy if exists "billing_subscriptions_select_own" on public.billing_subscriptions;
create policy "billing_subscriptions_select_own"
  on public.billing_subscriptions
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "caption_minute_ledger_select_own" on public.caption_minute_ledger;
create policy "caption_minute_ledger_select_own"
  on public.caption_minute_ledger
  for select
  to authenticated
  using (auth.uid() = user_id);

revoke all on public.billing_subscriptions from anon, authenticated;
grant select on public.billing_subscriptions to authenticated;

revoke all on public.caption_minute_ledger from anon, authenticated;
grant select on public.caption_minute_ledger to authenticated;

revoke all on public.billing_webhook_events from anon, authenticated;

-- Atomic transactional webhook deduplication + out-of-order guard + subscription update
create or replace function public.apply_razorpay_webhook_event(
  p_event_id text,
  p_event_type text,
  p_provider_subscription_id text,
  p_payload_sha256 text,
  p_event_created_at bigint,
  p_new_status text,
  p_cancel_at_cycle_end boolean default null,
  p_current_period_start timestamptz default null,
  p_current_period_end timestamptz default null,
  p_paid_through_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inserted integer;
  v_sub public.billing_subscriptions%rowtype;
begin
  insert into public.billing_webhook_events (
    provider,
    event_id,
    event_type,
    provider_subscription_id,
    payload_sha256,
    event_created_at,
    outcome
  )
  values (
    'razorpay',
    p_event_id,
    p_event_type,
    p_provider_subscription_id,
    p_payload_sha256,
    coalesce(p_event_created_at, 0),
    'processing'
  )
  on conflict (provider, event_id) do nothing;

  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    return jsonb_build_object('applied', false, 'reason', 'duplicate_event');
  end if;

  select *
    into v_sub
    from public.billing_subscriptions
   where provider = 'razorpay'
     and provider_subscription_id = p_provider_subscription_id
   for update;

  if not found then
    update public.billing_webhook_events
       set outcome = 'unknown_subscription'
     where provider = 'razorpay' and event_id = p_event_id;
    return jsonb_build_object('applied', false, 'reason', 'unknown_subscription');
  end if;

  if coalesce(p_event_created_at, 0) < v_sub.last_event_created_at then
    update public.billing_webhook_events
       set outcome = 'stale_out_of_order'
     where provider = 'razorpay' and event_id = p_event_id;
    return jsonb_build_object('applied', false, 'reason', 'stale_out_of_order');
  end if;

  update public.billing_subscriptions
     set status = p_new_status,
         cancel_at_cycle_end = coalesce(p_cancel_at_cycle_end, cancel_at_cycle_end),
         current_period_start = coalesce(p_current_period_start, current_period_start),
         current_period_end = coalesce(p_current_period_end, current_period_end),
         paid_through_at = coalesce(p_paid_through_at, paid_through_at),
         last_event_created_at = greatest(last_event_created_at, coalesce(p_event_created_at, 0)),
         updated_at = now()
   where id = v_sub.id;

  update public.billing_webhook_events
     set outcome = 'applied'
   where provider = 'razorpay' and event_id = p_event_id;

  return jsonb_build_object(
    'applied', true,
    'subscription_id', v_sub.id,
    'status', p_new_status
  );
end;
$$;

-- Concurrency-safe caption-minute reservation with retry idempotency
create or replace function public.reserve_caption_minutes(
  p_user_id uuid,
  p_period_key text,
  p_job_key text,
  p_project_id uuid,
  p_asset_id uuid,
  p_requested_seconds integer,
  p_allowance_seconds integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.caption_minute_ledger%rowtype;
  v_used_seconds integer;
begin
  perform pg_advisory_xact_lock(hashtext(p_user_id::text || ':' || p_period_key));

  select *
    into v_existing
    from public.caption_minute_ledger
   where user_id = p_user_id
     and job_key = p_job_key;

  if found then
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'status', v_existing.status,
      'reserved_seconds', v_existing.reserved_seconds
    );
  end if;

  select coalesce(sum(
    case
      when status = 'committed' then coalesce(committed_seconds, reserved_seconds)
      when status = 'reserved' then reserved_seconds
      else 0
    end
  ), 0)
    into v_used_seconds
    from public.caption_minute_ledger
   where user_id = p_user_id
     and period_key = p_period_key
     and status in ('reserved', 'committed');

  if v_used_seconds + p_requested_seconds > p_allowance_seconds then
    return jsonb_build_object(
      'ok', false,
      'reason', 'allowance_exceeded',
      'used_seconds', v_used_seconds,
      'allowance_seconds', p_allowance_seconds,
      'requested_seconds', p_requested_seconds
    );
  end if;

  insert into public.caption_minute_ledger (
    user_id,
    period_key,
    job_key,
    project_id,
    asset_id,
    status,
    reserved_seconds
  )
  values (
    p_user_id,
    p_period_key,
    p_job_key,
    p_project_id,
    p_asset_id,
    'reserved',
    greatest(1, p_requested_seconds)
  );

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'used_seconds', v_used_seconds + p_requested_seconds,
    'allowance_seconds', p_allowance_seconds
  );
end;
$$;

create or replace function public.release_caption_minute_reservation(
  p_user_id uuid,
  p_job_key text,
  p_reason text default 'job_failed'
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated integer;
begin
  update public.caption_minute_ledger
     set status = 'released',
         release_reason = p_reason,
         updated_at = now()
   where user_id = p_user_id
     and job_key = p_job_key
     and status = 'reserved';

  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$;

revoke all on function public.apply_razorpay_webhook_event(text, text, text, text, bigint, text, boolean, timestamptz, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.apply_razorpay_webhook_event(text, text, text, text, bigint, text, boolean, timestamptz, timestamptz, timestamptz) to service_role;

revoke all on function public.reserve_caption_minutes(uuid, text, text, uuid, uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.reserve_caption_minutes(uuid, text, text, uuid, uuid, integer, integer) to service_role;

revoke all on function public.release_caption_minute_reservation(uuid, text, text) from public, anon, authenticated;
grant execute on function public.release_caption_minute_reservation(uuid, text, text) to service_role;
