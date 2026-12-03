-- Phase 4 #15: Personal Brand Dictionary (owner-isolated spellings for names, products, and Hinglish terms)

create table if not exists public.brand_dictionary_terms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  spoken_term text not null check (char_length(trim(spoken_term)) between 1 and 80),
  preferred_term text not null check (char_length(trim(preferred_term)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists brand_dictionary_terms_user_spoken_uidx
  on public.brand_dictionary_terms (user_id, lower(trim(spoken_term)));

alter table public.brand_dictionary_terms enable row level security;

drop policy if exists "brand_dictionary_select_own" on public.brand_dictionary_terms;
create policy "brand_dictionary_select_own"
  on public.brand_dictionary_terms
  for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "brand_dictionary_insert_own" on public.brand_dictionary_terms;
create policy "brand_dictionary_insert_own"
  on public.brand_dictionary_terms
  for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "brand_dictionary_update_own" on public.brand_dictionary_terms;
create policy "brand_dictionary_update_own"
  on public.brand_dictionary_terms
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "brand_dictionary_delete_own" on public.brand_dictionary_terms;
create policy "brand_dictionary_delete_own"
  on public.brand_dictionary_terms
  for delete
  to authenticated
  using (user_id = auth.uid());
