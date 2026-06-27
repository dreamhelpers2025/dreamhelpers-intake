-- Dream Helpers — Intake Portal — Notification trigger
-- Sends an email via Resend whenever a new row lands in public.responses.
-- Run this in Supabase SQL Editor AFTER schema.sql.
--
-- SECURITY NOTE: this file contains a placeholder for the Resend API key.
-- Replace YOUR_RESEND_API_KEY below before running. Do NOT commit a real key.
-- Production move: store the key in Supabase Vault (vault.secrets) and read it
-- from there inside the function. For tonight's MVP we hardcode.

-- 1. Enable pg_net (Supabase ships this; the extension lives in the `extensions` schema).
create extension if not exists pg_net with schema extensions;

-- 2. Function: POST to Resend with intake summary.
create or replace function public.notify_resend()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  request_id bigint;
  resend_key text := 'YOUR_RESEND_API_KEY';  -- ⚠️ replace before running
  email_to text := 'dreamhelpers2025@gmail.com';
  email_from text := 'Dream Helpers Intake <onboarding@resend.dev>';
  studio_url text := 'https://supabase.com/dashboard/project/vmewqxmnvyszbwioqiby/editor';
begin
  select net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', format('Bearer %s', resend_key)
    ),
    body := jsonb_build_object(
      'from', email_from,
      'to', jsonb_build_array(email_to),
      'subject', format('[Audit] New intake: %s (%s)', coalesce(new.client_name, 'unknown'), new.segment),
      'html', format(
        '<h2>New audit intake submitted</h2>'
        '<p><strong>Client:</strong> %s</p>'
        '<p><strong>Segment:</strong> %s</p>'
        '<p><strong>Submitted:</strong> %s UTC</p>'
        '<p><strong>Files uploaded:</strong> %s</p>'
        '<p><a href="%s">Open Supabase Studio →</a></p>'
        '<hr/>'
        '<p style="color:#888;font-size:12px">Sent automatically by the Dream Helpers intake portal.</p>',
        coalesce(new.client_name, '(no name)'),
        new.segment,
        new.created_at::text,
        coalesce(array_length(new.uploaded_file_paths, 1), 0),
        studio_url
      )
    )
  ) into request_id;

  return new;
end;
$$;

-- 3. Trigger: AFTER INSERT on responses → fire notify_resend.
drop trigger if exists notify_on_response_insert on public.responses;
create trigger notify_on_response_insert
  after insert on public.responses
  for each row
  execute function public.notify_resend();

-- 4. Sanity check: this select should run without error.
-- select net.http_get(url := 'https://api.resend.com/domains') as test;
