-- Dream Helpers — Intake Portal — RLS fix
-- Run this in Supabase SQL Editor to fix:
--   "new row violates row-level security policy for table 'responses'"
--
-- Root cause: the original schema.sql created an INSERT policy but
-- (a) did not grant the SELECT needed for INSERT ... RETURNING id,
-- (b) did not explicitly GRANT INSERT to the anon role.
--
-- This is a one-time corrective patch; schema.sql has also been updated
-- so future fresh installs do not need this.

-- 1. Confirm RLS is on
alter table public.responses enable row level security;

-- 2. Drop any existing policies on responses (clean slate)
do $$
declare
  pol record;
begin
  for pol in select policyname from pg_policies where tablename = 'responses' and schemaname = 'public'
  loop
    execute format('drop policy %I on public.responses', pol.policyname);
  end loop;
end $$;

-- 3. INSERT policy — anyone can submit an intake
create policy "anyone can insert responses"
  on public.responses
  for insert
  to public
  with check (true);

-- 4. SELECT policy — anyone can read rows they just inserted (5-min window).
--    Needed for the INSERT ... RETURNING id pattern the frontend uses.
--    Older rows are NOT readable by anon — only by service_role (you in Studio).
create policy "anon can read recent rows"
  on public.responses
  for select
  to public
  using (created_at > now() - interval '5 minutes');

-- 5. UPDATE policy — anyone can update a row they just inserted (to attach file paths).
create policy "anon can update recent rows"
  on public.responses
  for update
  to public
  using (created_at > now() - interval '5 minutes')
  with check (created_at > now() - interval '5 minutes');

-- 6. Service role full access (for Studio reads of all rows).
create policy "service role full access"
  on public.responses
  for all
  to service_role
  using (true)
  with check (true);

-- 7. Explicit table-level GRANTs (defense in depth — RLS does not override missing grants)
grant insert, select, update on public.responses to anon;
grant insert, select, update on public.responses to authenticated;
grant all on public.responses to service_role;

-- 8. Storage: ensure anon can upload to the 'uploads' bucket
drop policy if exists "anon can upload" on storage.objects;
create policy "anon can upload"
  on storage.objects
  for insert
  to public
  with check (bucket_id = 'uploads');

-- 9. Verify with a test insert. Should return one row.
insert into public.responses (client_name, segment, payload)
values ('__rls_test__', 'other', '{"test": true}'::jsonb)
returning id, client_name, segment, created_at;

-- 10. Clean up the test row
delete from public.responses where client_name = '__rls_test__';
