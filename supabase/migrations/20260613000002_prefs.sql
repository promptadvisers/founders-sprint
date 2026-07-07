-- Explicit consent + a per-participant emails on/off switch.
alter table public.participants
  add column if not exists emails_enabled boolean not null default true,
  add column if not exists consent_at timestamptz;
