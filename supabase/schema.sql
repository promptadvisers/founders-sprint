-- Founders Sprint schema
-- Run in the Supabase SQL editor (or `supabase db push`).

create extension if not exists "pgcrypto";

create table if not exists public.participants (
  id                uuid primary key default gen_random_uuid(),
  email             text not null unique,
  name              text,
  goal              text not null,
  timezone          text,
  sprint_start_date date not null default (now() at time zone 'utc')::date,
  status            text not null default 'active'
                      check (status in ('active', 'completed', 'unsubscribed')),
  emails_enabled    boolean not null default true,
  consent_at        timestamptz,
  last_sent_day     integer not null default 0,
  created_at        timestamptz not null default now(),
  unsubscribed_at   timestamptz
);

create index if not exists participants_status_idx on public.participants (status);

create table if not exists public.email_log (
  id              bigint generated always as identity primary key,
  participant_id  uuid not null references public.participants (id) on delete cascade,
  day             integer not null,
  subject         text,
  resend_id       text,
  status          text not null default 'sent',
  sent_at         timestamptz not null default now(),
  unique (participant_id, day)
);

create index if not exists email_log_participant_idx on public.email_log (participant_id);

-- Lock down: only the service role (server) touches these tables.
alter table public.participants enable row level security;
alter table public.email_log enable row level security;
