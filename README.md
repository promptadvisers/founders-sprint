# Founders Sprint

A build-in-public accountability engine. Someone signs up, names what they'll ship in 15 days, and a daily email (Claude, tuned to *their* goal) prods, roasts, and keeps them honest until they finish.

## Stack
- **Next.js 16** (App Router) + Tailwind v4
- **Supabase** Postgres (participants + email log)
- **Resend** for delivery (from `aiexpertnetwork.com`)
- **Claude via OpenRouter** for the daily tailored roast
- **Vercel Cron** fires the daily send

## How it works
1. `/` — signup. Name, email, the 15-day goal. Saves the participant and sends a welcome.
2. `/api/cron/send-daily` — runs once a day. For each active participant it computes the day number, asks Claude for a roast tuned to their goal + phase, sends it, logs it.
3. `/unsubscribe?u=<id>` — one-click opt out.

## Setup
1. `pnpm install`
2. Copy `.env.example` to `.env.local` and fill it in.
3. Create a **new** Supabase project (not Health OS). Run `supabase/schema.sql` in the SQL editor. Paste `SUPABASE_URL` + service role key into `.env.local`.
4. `pnpm dev`

## Deploy (Vercel)
- `vercel link` then set all env vars (`vercel env add ...`), including `CRON_SECRET`.
- `vercel.json` already declares the daily cron. Vercel sends `Authorization: Bearer $CRON_SECRET`.
- Set `NEXT_PUBLIC_SITE_URL` to the production URL so unsubscribe links resolve.

## Test the daily send locally
```
curl "http://localhost:3000/api/cron/send-daily"
```
(With no `CRON_SECRET` set it runs unguarded for local dev.)

## Config knobs
- `OPENROUTER_MODEL` — swap the roast model (default `anthropic/claude-sonnet-4.6`).
- `SPRINT_TOTAL_DAYS` — sprint length.
- `SPRINT_FROM_EMAIL` / `SPRINT_REPLY_TO` — sender identity.
