# Dream Helpers — Intake Portal

Custom audit intake form. Replaces Tally / Google Forms. Built tonight as our own dogfood project — we own the constraint instead of fighting platform tier limits.

## What it is

A single-page Astro + React form that:

- Reads `clientName` and `segment` from URL parameters (sent by Make.com after a Calendly booking)
- Renders the universal Sections A, B, E, F, G + an "H" section for `segment=other`
- Conditionally renders Section C (tool stack) and Section D (touch points) variants based on segment: `vet`, `insurance`, `shopify`, or `other`
- Accepts file uploads (rate sheets, paper-workflow photos, SOPs)
- Submits to Supabase (Postgres row + Storage objects)
- Redirects to a thank-you page

Hosted on GitHub Pages at `https://dreamhelpers2025.github.io/dreamhelpers-intake/`.

## Local development

```bash
npm install
cp .env.example .env.local      # paste your Supabase URL + anon key
npm run dev
```

Open http://localhost:4321 (Astro default).

To preview a specific segment, append URL params:

- `?segment=vet&clientName=Test%20Vet`
- `?segment=insurance&clientName=Test%20Agency`
- `?segment=shopify&clientName=Test%20Store`
- `?segment=other&clientName=Soil%20Detective`

## Supabase setup (one-time)

In your Supabase project's SQL editor, run the migration in `supabase/schema.sql`. This creates the `responses` table and the `uploads` storage bucket with the right RLS policies.

## Deploy

Push to `main` and the GitHub Actions workflow deploys to GitHub Pages. Repository secrets needed:

- `PUBLIC_SUPABASE_URL`
- `PUBLIC_SUPABASE_ANON_KEY`

Add them at Settings → Secrets and variables → Actions.

## What's NOT in this repo

- No backend code — Supabase handles the database and storage
- No notification email — drives off a Supabase database trigger that hits Resend (see `supabase/notify.sql`)
- No admin view — read submissions directly in Supabase Studio for v1; dashboard integration is Phase 2
