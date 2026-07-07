# Founders Sprint

A build-in-public accountability engine. Someone signs up, names what they'll ship in 15 days, and every morning a Claude-written email tuned to *their* goal and *their* day number prods, roasts, and keeps them honest until they finish.

This is the exact system that ran the Early AI-dopters Founders Sprint, with the personal config moved into env vars so you can run your own.

## Stack

- **Next.js** (App Router) + Tailwind v4
- **Supabase** Postgres (participants + email log)
- **Resend** for delivery
- **Claude via OpenRouter** writes each day's email
- **Vercel Cron** fires the daily send

## Architecture

The whole personalization trick is one insight. The sending logic is identical for everyone; the personalization is just the prompt reading each person's goal and day number.

**Data layer** (`supabase/schema.sql`)
- `participants` stores name, email, the committed goal, and `sprint_start_date`. Day numbers count from each person's own start date, so everyone runs on their own clock. Someone who joined 3 days ago gets a day 3 email the same morning someone else gets day 9.
- `email_log` has one row per participant per day with a `unique(participant_id, day)` index. That single constraint is the idempotency backbone.

**Trigger** (`vercel.json` + `src/app/api/cron/send-daily/route.ts`)
- Two Vercel crons hit the same endpoint, a primary and a backup 30 minutes later. Because every send checks `email_log` first, the backup is a no-op when the primary already ran, and a rescue when it didn't.
- The route builds the due list, then a small worker pool (default 5 concurrent) generates and sends in parallel, with a wall-clock budget that stops starting new work before Vercel's function limit so nothing gets killed mid-send. Anyone deferred is picked up by the next trigger.

**Generation** (`src/lib/ai.ts`)
- Each person's goal + day number goes to Claude with a system prompt that defines the voice (one concrete AI-workflow tip specific to their project first, accountability tied to the day, one playful roast, 120-180 words) and a per-day focus that follows a 15-day arc: scope the smallest shippable version, plan and scaffold, build the core, accelerate with agents, test, polish, ship.
- Claude returns `{subject, body}` as JSON.

**Delivery** (`src/lib/email.ts`, `src/lib/resend.ts`)
- The body drops into a dark HTML template with the day counter and goes out through Resend, plus a plain-text fallback.
- After each real run the endpoint emails you a receipt (sent count, per-day breakdown, failures) so you know it went out without checking anything. Set `SPRINT_REPORT_EMAIL` to turn that on.

**Routes**
1. `/` - signup. Name, email, the 15-day goal. Saves the participant and sends a welcome email.
2. `/api/cron/send-daily` - the daily send described above. Supports `?dry=1` (generate but don't send) and `?dry=1&samples=N` (return N rendered emails to eyeball).
3. `/preferences?u=<id>` and `/unsubscribe?u=<id>` - self-serve email management, no external list needed.

## Setup

1. `pnpm install`
2. Copy `.env.example` to `.env.local` and fill it in.
3. Create a Supabase project. Run `supabase/schema.sql` in the SQL editor. Paste `SUPABASE_URL` + service role key into `.env.local`.
4. `pnpm dev`

## Deploy (Vercel)

- `vercel link` then set all env vars (`vercel env add ...`), including `CRON_SECRET`.
- `vercel.json` already declares the daily crons (13:00 and 13:30 UTC, adjust to your morning). Vercel sends `Authorization: Bearer $CRON_SECRET`.
- Set `NEXT_PUBLIC_SITE_URL` to the production URL so unsubscribe links resolve.

## Test the daily send locally

```
curl "http://localhost:3000/api/cron/send-daily?dry=1&samples=2"
```

(With no `CRON_SECRET` set it runs unguarded for local dev.)

## Config knobs

- `SPRINT_HOST_NAME` / `SPRINT_COMMUNITY_NAME` / `NEXT_PUBLIC_SPRINT_HOST` - whose sprint this is.
- `OPENROUTER_MODEL` - swap the writing model (default `anthropic/claude-sonnet-4.6`).
- `SPRINT_TOTAL_DAYS` - sprint length.
- `SPRINT_FROM_EMAIL` / `SPRINT_REPLY_TO` - sender identity.
- `SPRINT_SEND_CONCURRENCY` / `SPRINT_SEND_BUDGET_MS` - send tuning; defaults clear a few hundred people comfortably.
- `SKOOL_COMMUNITY_URL` - where the email CTA points (any URL works, Skool or otherwise).

## Deliverability notes

- Send from a subdomain you don't use for anything else (e.g. `sprint.yourdomain.com`) so cold outreach or marketing history can't drag these into promotions/spam.
- Verify the domain in Resend with DKIM + SPF before the first real send.
