-- Prefix Day 5 database schema (Supabase PostgreSQL)
-- Run in the Supabase SQL Editor or via `supabase db push`.
-- Never run destructive migrations against a production database without backup.

create extension if not exists pgcrypto;

-- 1. Immutable sanitized report snapshots (no PII or user free-text names)
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique check (public_id ~ '^[A-Za-z0-9_-]{20,40}$'),
  schema_version integer not null check (schema_version >= 1),
  pricing_version text not null check (char_length(pricing_version) between 1 and 40),
  pricing_checked date not null,
  savings_band text not null check (savings_band in ('low', 'moderate', 'high')),
  baseline_monthly numeric(18, 6) not null check (baseline_monthly >= 0),
  optimized_monthly numeric(18, 6) not null check (optimized_monthly >= 0),
  monthly_savings numeric(18, 6) not null check (monthly_savings >= 0),
  annual_savings numeric(18, 6) not null check (annual_savings >= 0),
  workloads_snapshot jsonb not null,
  report_snapshot jsonb not null,
  revoked_at timestamptz null,
  created_at timestamptz not null default now()
);

create index if not exists reports_created_at_idx on public.reports (created_at desc);

-- 2. Private lead records (never exposed publicly)
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) between 3 and 254),
  company text null check (company is null or char_length(company) <= 120),
  role text null check (role is null or char_length(role) <= 120),
  monthly_spend_band text null check (
    monthly_spend_band is null or monthly_spend_band in (
      'Under $50',
      '$50–$249',
      '$250–$999',
      '$1,000–$4,999',
      '$5,000–$19,999',
      '$20,000+'
    )
  ),
  intent text not null check (intent in ('save_report', 'consultation', 'price_drop')),
  consent_report_delivery boolean not null default true,
  consent_consultation_contact boolean not null default false,
  consent_price_drop_updates boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists leads_created_at_idx on public.leads (created_at desc);
create index if not exists leads_intent_idx on public.leads (intent);

-- 3. Private join + idempotency + email delivery tracking
create table if not exists public.report_leads (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  lead_id uuid not null references public.leads (id) on delete cascade,
  idempotency_key text not null unique check (char_length(idempotency_key) between 16 and 128),
  email_status text not null default 'pending' check (
    email_status in ('pending', 'sent', 'failed', 'skipped_unconfigured', 'rate_limited')
  ),
  email_provider_id text null check (email_provider_id is null or char_length(email_provider_id) <= 128),
  email_attempts integer not null default 0 check (email_attempts >= 0),
  email_last_error text null check (email_last_error is null or char_length(email_last_error) <= 160),
  email_sent_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists report_leads_report_id_idx on public.report_leads (report_id);
create index if not exists report_leads_lead_id_idx on public.report_leads (lead_id);

-- Strict RLS: deny ALL direct anonymous / authenticated browser access.
-- Only the server-side `service_role` (via SUPABASE_SECRET_KEY) may access these tables.
alter table public.reports enable row level security;
alter table public.leads enable row level security;
alter table public.report_leads enable row level security;

revoke all on table public.reports from public, anon, authenticated;
revoke all on table public.leads from public, anon, authenticated;
revoke all on table public.report_leads from public, anon, authenticated;

-- Atomic transaction: idempotently creates report + private lead + join row.
create or replace function public.create_report_with_lead(
  p_idempotency_key text,
  p_public_id text,
  p_schema_version integer,
  p_pricing_version text,
  p_pricing_checked date,
  p_savings_band text,
  p_baseline_monthly numeric,
  p_optimized_monthly numeric,
  p_monthly_savings numeric,
  p_annual_savings numeric,
  p_workloads_snapshot jsonb,
  p_report_snapshot jsonb,
  p_email text,
  p_company text,
  p_role text,
  p_monthly_spend_band text,
  p_intent text,
  p_consent_report_delivery boolean,
  p_consent_consultation_contact boolean,
  p_consent_price_drop_updates boolean
)
returns table (
  report_public_id text,
  email_status text,
  created_at timestamptz,
  is_duplicate boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing record;
  v_report_id uuid;
  v_lead_id uuid;
  v_created_at timestamptz;
begin
  -- Advisory lock on the idempotency key prevents concurrent duplicate races cleanly.
  perform pg_advisory_xact_lock(hashtextextended(p_idempotency_key, 0));

  select r.public_id, rl.email_status, r.created_at
    into v_existing
    from public.report_leads rl
    join public.reports r on r.id = rl.report_id
   where rl.idempotency_key = p_idempotency_key;

  if found then
    return query select v_existing.public_id, v_existing.email_status, v_existing.created_at, true;
    return;
  end if;

  insert into public.reports (
    public_id,
    schema_version,
    pricing_version,
    pricing_checked,
    savings_band,
    baseline_monthly,
    optimized_monthly,
    monthly_savings,
    annual_savings,
    workloads_snapshot,
    report_snapshot
  )
  values (
    p_public_id,
    p_schema_version,
    p_pricing_version,
    p_pricing_checked,
    p_savings_band,
    p_baseline_monthly,
    p_optimized_monthly,
    p_monthly_savings,
    p_annual_savings,
    p_workloads_snapshot,
    p_report_snapshot
  )
  returning id, reports.created_at into v_report_id, v_created_at;

  insert into public.leads (
    email,
    company,
    role,
    monthly_spend_band,
    intent,
    consent_report_delivery,
    consent_consultation_contact,
    consent_price_drop_updates
  )
  values (
    p_email,
    p_company,
    p_role,
    p_monthly_spend_band,
    p_intent,
    p_consent_report_delivery,
    p_consent_consultation_contact,
    p_consent_price_drop_updates
  )
  returning id into v_lead_id;

  insert into public.report_leads (
    report_id,
    lead_id,
    idempotency_key,
    email_status
  )
  values (
    v_report_id,
    v_lead_id,
    p_idempotency_key,
    'pending'
  );

  return query select p_public_id, 'pending'::text, v_created_at, false;
end;
$$;

-- Updates email delivery state by idempotency key without exposing lead UUIDs.
create or replace function public.update_report_email_delivery(
  p_idempotency_key text,
  p_email_status text,
  p_provider_id text default null,
  p_last_error text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.report_leads
     set email_status = p_email_status,
         email_provider_id = coalesce(p_provider_id, email_provider_id),
         email_attempts = email_attempts + 1,
         email_last_error = left(p_last_error, 160),
         email_sent_at = case when p_email_status = 'sent' then now() else email_sent_at end,
         updated_at = now()
   where idempotency_key = p_idempotency_key;
end;
$$;

revoke all on function public.create_report_with_lead(
  text, text, integer, text, date, text, numeric, numeric, numeric, numeric,
  jsonb, jsonb, text, text, text, text, text, boolean, boolean, boolean
) from public, anon, authenticated;

revoke all on function public.update_report_email_delivery(
  text, text, text, text
) from public, anon, authenticated;

grant execute on function public.create_report_with_lead(
  text, text, integer, text, date, text, numeric, numeric, numeric, numeric,
  jsonb, jsonb, text, text, text, text, text, boolean, boolean, boolean
) to service_role;

grant execute on function public.update_report_email_delivery(
  text, text, text, text
) to service_role;
