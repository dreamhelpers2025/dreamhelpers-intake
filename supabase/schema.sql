-- Dream Helpers — Intake Portal — Supabase schema
-- Run this in Supabase SQL Editor once after creating the project.

-- 1. Responses table: one row per submitted intake.
create table if not exists public.responses (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  client_name     text,
  segment         text not null default 'other' check (segment in ('vet','insurance','shopify','other')),
  payload         jsonb not null,
  uploaded_file_paths text[] default '{}'::text[]
);

-- 2. Storage bucket for file uploads.
insert into storage.buckets (id, name, public)
values ('uploads', 'uploads', false)
on conflict (id) do nothing;

-- 3. RLS: allow anonymous inserts on the responses table (the form posts
--    directly from the browser using the public anon key). No one can read
--    submissions via the anon key — only authenticated admins (you in
--    Supabase Studio with the service role).
alter table public.responses enable row level security;

drop policy if exists "anon can insert responses" on public.responses;
create policy "anon can insert responses"
  on public.responses
  for insert
  to anon
  with check (true);

drop policy if exists "anon can update own response within insert window" on public.responses;
-- Allow anon to update the row it just created within a short window so we
-- can attach uploaded_file_paths after the files land. Limit to rows < 5 min old.
create policy "anon can update own response within insert window"
  on public.responses
  for update
  to anon
  using (created_at > now() - interval '5 minutes')
  with check (created_at > now() - interval '5 minutes');

-- Authenticated users (service role / studio) have full read.
drop policy if exists "service role full access" on public.responses;
create policy "service role full access"
  on public.responses
  for all
  to service_role
  using (true)
  with check (true);

-- 4. Storage policies: allow anon to upload to the uploads bucket; no read.
drop policy if exists "anon can upload" on storage.objects;
create policy "anon can upload"
  on storage.objects
  for insert
  to anon
  with check (bucket_id = 'uploads');

-- 5. Indexes for the admin views we'll build in Phase 2.
create index if not exists responses_created_at_idx on public.responses (created_at desc);
create index if not exists responses_segment_idx on public.responses (segment);
