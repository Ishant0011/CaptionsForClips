create table clipcaptions_private.paid_work_limits (
  kind text primary key check (kind in ('gemini','deepgram','export')),
  enabled boolean not null default false,
  account_daily_attempts integer not null check (account_daily_attempts > 0),
  global_daily_attempts integer not null check (global_daily_attempts > 0)
);
insert into clipcaptions_private.paid_work_limits values
  ('gemini',false,20,200), ('deepgram',false,10,100), ('export',false,10,100);

create table clipcaptions_private.paid_work_attempts (
  kind text not null references clipcaptions_private.paid_work_limits(kind),
  user_id uuid not null,
  request_key text not null check (length(request_key) between 1 and 96),
  reserved_at timestamptz not null default clock_timestamp(),
  primary key (kind,user_id,request_key)
);
create index paid_work_window on clipcaptions_private.paid_work_attempts(kind,reserved_at);
alter table clipcaptions_private.paid_work_limits enable row level security;
alter table clipcaptions_private.paid_work_attempts enable row level security;
revoke all on clipcaptions_private.paid_work_limits, clipcaptions_private.paid_work_attempts from public, anon, authenticated;

create function public.reserve_paid_work(p_kind text,p_user uuid,p_key text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  limits clipcaptions_private.paid_work_limits%rowtype;
  cutoff timestamptz;
  account_count bigint;
  total_count bigint;
begin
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
revoke all on function public.reserve_paid_work(text,uuid,text) from public, anon, authenticated;
grant execute on function public.reserve_paid_work(text,uuid,text) to service_role;