-- Minimal isolated base schema for the consent-aware handoff pgTAP contract.
-- This is test-only scaffolding, not a production migration or a schema dump.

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

-- The Supabase PostgreSQL image pre-creates the auth schema and owns it with
-- supabase_auth_admin. Create the minimal auth.users stub as that owner so
-- the migration's FK can be validated without modifying any real auth data.
set role supabase_auth_admin;
create table if not exists auth.users (
  id uuid primary key
);
grant references on auth.users to postgres;
reset role;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  status text not null default 'active',
  organization_type text not null
);

create table if not exists public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null
);

create table if not exists public.lead_inquiries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  consent_to_share boolean not null default false
);

create table if not exists public.vendor_profiles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  verification_status text not null default 'pending',
  is_published boolean not null default false
);

create table if not exists public.lead_vendor_matches (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.lead_inquiries(id) on delete cascade,
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade
);

grant usage on schema public to anon, authenticated, service_role;
grant usage on schema auth to anon, authenticated, service_role;
grant select on auth.users to anon, authenticated, service_role;
grant all privileges on all tables in schema public to service_role;
