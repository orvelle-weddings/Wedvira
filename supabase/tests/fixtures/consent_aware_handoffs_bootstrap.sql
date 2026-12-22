-- Minimal isolated base schema for the consent-aware handoff pgTAP contract.
-- Run in a fresh template0 database so no Supabase-managed auth schema ownership
-- interferes with this disposable fixture. Never used against production.

create extension if not exists pgtap;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
end
$$;

create schema auth;
create table auth.users (
  id uuid primary key
);

create function auth.jwt()
returns jsonb
language sql
stable
as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
$$;

create function auth.uid()
returns uuid
language sql
stable
as $uid$
  select nullif(auth.jwt()->>'sub', '')::uuid;
$uid$;



create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  status text not null default 'active',
  organization_type text not null
);

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null
);

create function public.is_org_member(target_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $membership$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = target_org and m.user_id = auth.uid()
  );
$membership$;
grant execute on function public.is_org_member(uuid) to authenticated;

create table public.lead_inquiries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  consent_to_share boolean not null default false
);

create table public.vendor_profiles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  verification_status text not null default 'pending',
  is_published boolean not null default false
);

create table public.lead_vendor_matches (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.lead_inquiries(id) on delete cascade,
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade
);

grant usage on schema public to anon, authenticated, service_role;
grant usage on schema auth to anon, authenticated, service_role;
grant select on auth.users to anon, authenticated, service_role;

-- Additional minimal schema required by the assisted lead-conversion migration.
alter table auth.users
  add column email text,
  add column email_confirmed_at timestamptz;

alter table public.organizations
  add column service_city text,
  add column service_areas text[] not null default '{}'::text[];

alter table public.lead_inquiries
  add column full_name text not null default 'Test lead',
  add column email text,
  add column status text not null default 'new',
  add column consent_to_contact boolean not null default false,
  add column currency_code text not null default 'INR',
  add column event_date date,
  add column city text,
  add column guest_count integer,
  add column budget_min numeric,
  add column budget_max numeric,
  add column categories text[] not null default '{}'::text[],
  add column message text,
  add column source text not null default 'website',
  add column event_types text[] not null default '{}'::text[];

alter table public.vendor_profiles
  add column display_name text not null default 'Test vendor',
  add column slug text not null default 'test-vendor',
  add column primary_category text not null default 'Other',
  add column categories text[] not null default '{}'::text[];

create table public.wedding_projects (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'My Wedding',
  event_date date,
  city text,
  venue_location text,
  guest_count integer,
  budget_min numeric,
  budget_max numeric,
  currency char(3) not null default 'INR',
  status text not null default 'planning',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (budget_min is null or budget_max is null or budget_max >= budget_min),
  check (status in ('planning','enquiry','booked','completed','cancelled'))
);

create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  wedding_project_id uuid not null references public.wedding_projects(id) on delete cascade,
  customer_id uuid not null references auth.users(id) on delete cascade,
  subject text,
  message text,
  status text not null default 'new' check (status in ('new','matching','sent','responded','shortlisted','converted','closed')),
  source text not null default 'website',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.enquiry_vendor_matches (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries(id) on delete cascade,
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  status text not null default 'invited' check (status in ('invited','viewed','interested','declined','quoted','selected')),
  assigned_at timestamptz not null default now(),
  unique (enquiry_id, vendor_id)
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id),
  vendor_id uuid not null references public.vendor_profiles(id)
);
create table public.booking_events (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id)
);
grant select on public.bookings, public.booking_events, public.vendor_profiles to authenticated;

create table public.vendor_services (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  name text not null default 'Service',
  category text not null,
  is_active boolean not null default true
);


-- Minimal quotes table/policy fixture for the quote-write authorization contract.
create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null,
  vendor_id uuid not null,
  version integer not null default 1,
  amount numeric not null,
  currency char(3) not null default 'INR',
  scope jsonb not null default '{}'::jsonb,
  exclusions text,
  valid_until date,
  status text not null default 'draft',
  created_by uuid,
  created_at timestamptz not null default now()
);
alter table public.quotes enable row level security;
grant select, insert on public.quotes to authenticated;
grant all privileges on public.quotes to service_role;
create policy quotes_vendor_insert on public.quotes
  for insert to authenticated with check (true);

grant all privileges on all tables in schema public to service_role;
