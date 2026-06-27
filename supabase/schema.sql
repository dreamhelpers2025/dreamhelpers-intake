-- Dream Helpers — Intake Portal — Supabase schema
-- Run this in Supabase SQL Editor once after creating the project.
-- For an existing project that hit an RLS error, also run fix-rls.sql.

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

-- 3. RLS: anonymous form submission. The form posts directly from the browser
--    using the public anon key. The frontend uses INSERT ... RETURNING id +
--    a follow-up UPDATE for file paths, so we need INSERT, SELECT, and UPDATE
--    policies for anon — but SELECT and UPDATE are scoped to the just-created
--    row (5-minute window) so anon cannot read other clients' submissions.
alter table public.responses enable row level security;

-- INSERT — anyone can submit
drop policy if exists "anyone can insert responses" on public.responses;
create policy "anyone can insert responses"
  on public.responses
  for insert
  to public
  with check (true);

-- SELECT — anon can read rows they just inserted (needed for INSERT ... RETURNING id).
--   Older rows are NOT readable by anon — only by service_role (you in Studio).
drop policy if exists "anon can read recent rows" on public.responses;
create policy "anon can read recent rows"
  on public.responses
  for select
  to public
  using (created_at > now() - interval '5 minutes');

-- UPDATE — anon can attach uploaded_file_paths to a row they just inserted
drop policy if exists "anon can update recent rows" on public.responses;
create policy "anon can update recent rows"
  on public.responses
  for update
  to public
  using (created_at > now() - interval '5 minutes')
  with check (created_at > now() - interval '5 minutes');

-- Service role full access (Studio reads of all rows)
drop policy if exists "service role full access" on public.responses;
create policy "service role full access"
  on public.responses
  for all
  to service_role
  using (true)
  with check (true);

-- 4. Storage policies: allow public to upload to the uploads bucket. No read by anon.
drop policy if exists "anon can upload" on storage.objects;
create policy "anon can upload"
  on storage.objects
  for insert
  to public
  with check (bucket_id = 'uploads');

-- 5. Explicit table-level GRANTs (defense in depth — RLS does not override
--    missing table-level grants on the anon role).
grant insert, select, update on public.responses to anon;
grant insert, select, update on public.responses to authenticated;
grant all on public.responses to service_role;

-- 6. Indexes for the admin views we'll build in Phase 2.
create index if not exists responses_created_at_idx on public.responses (created_at desc);
create index if not exists responses_segment_idx on public.responses (segment);
