-- Consent-aware bridge from public lead CRM to the existing vendor inbox.
create table if not exists public.lead_vendor_handoffs (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.lead_inquiries(id) on delete cascade,
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('active','revoked')),
  consent_verified_at timestamptz not null default now(),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (lead_id, vendor_id),
  check ((status = 'active' and revoked_at is null) or (status = 'revoked' and revoked_at is not null))
);

create index if not exists lead_vendor_handoffs_vendor_active_idx
  on public.lead_vendor_handoffs (vendor_id, created_at desc) where status = 'active';
create index if not exists lead_vendor_handoffs_lead_idx
  on public.lead_vendor_handoffs (lead_id, status);

alter table public.lead_vendor_handoffs enable row level security;
revoke all on public.lead_vendor_handoffs from anon, authenticated;
grant all on public.lead_vendor_handoffs to service_role;

create or replace function public.revoke_lead_vendor_handoffs_without_consent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.consent_to_share is distinct from true then
    update public.lead_vendor_handoffs
       set status = 'revoked', revoked_at = now()
     where lead_id = new.id and status = 'active';
  end if;
  return new;
end;
$$;

revoke all on function public.revoke_lead_vendor_handoffs_without_consent() from public, anon, authenticated;

drop trigger if exists revoke_lead_vendor_handoffs_on_consent_change on public.lead_inquiries;
create trigger revoke_lead_vendor_handoffs_on_consent_change
after update of consent_to_share on public.lead_inquiries
for each row
when (new.consent_to_share is distinct from true)
execute function public.revoke_lead_vendor_handoffs_without_consent();

-- Serialize consent verification and handoff creation against consent withdrawal.
create or replace function public.create_lead_vendor_handoff(
  p_lead_id uuid,
  p_vendor_id uuid,
  p_actor_id uuid
)
returns table (id uuid, lead_id uuid, vendor_id uuid, status text, created_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lead public.lead_inquiries%rowtype;
  v_handoff public.lead_vendor_handoffs%rowtype;
  v_wedvira_org_id uuid;
  v_vendor_id uuid;
begin
  select id into v_wedvira_org_id
    from public.organizations
   where slug = 'wedvira' and status = 'active' and organization_type = 'platform';
  if v_wedvira_org_id is null then
    raise exception 'WEDVIRA workspace unavailable';
  end if;

  -- Defense in depth: the Edge Function checks the caller too, but the
  -- privileged RPC independently verifies the actor's WEDVIRA membership.
  if p_actor_id is null or not exists (
    select 1 from public.organization_members m
     where m.organization_id = v_wedvira_org_id
       and m.user_id = p_actor_id
       and m.role in ('owner', 'admin', 'manager')
  ) then
    raise exception 'Admin access required';
  end if;

  select * into v_lead
    from public.lead_inquiries
   where id = p_lead_id and organization_id = v_wedvira_org_id
   for update;
  if not found then
    raise exception 'Lead not found';
  end if;
  if v_lead.consent_to_share is distinct from true then
    raise exception 'Customer vendor-sharing consent is required';
  end if;
  -- Lock the vendor profile and organization while checking eligibility,
  -- so an unpublish/deactivation cannot race the handoff creation.
  select vp.id into v_vendor_id
    from public.vendor_profiles vp
    join public.organizations o on o.id = vp.organization_id
   where vp.id = p_vendor_id
     and vp.verification_status = 'verified'
     and vp.is_published = true
     and o.status = 'active'
     and o.organization_type = 'vendor'
   for share of vp, o;
  if v_vendor_id is null then
    raise exception 'Vendor must be active, verified and published';
  end if;
  if not exists (
    select 1 from public.lead_vendor_matches m
     where m.lead_id = p_lead_id and m.vendor_id = p_vendor_id
  ) then
    raise exception 'Vendor is not matched to this lead';
  end if;

  insert into public.lead_vendor_handoffs (lead_id, vendor_id, status, consent_verified_at, created_by, revoked_at)
  values (p_lead_id, p_vendor_id, 'active', now(), p_actor_id, null)
  on conflict (lead_id, vendor_id) do update
    set status = 'active', consent_verified_at = now(), created_by = excluded.created_by, revoked_at = null
  returning * into v_handoff;

  return query select v_handoff.id, v_handoff.lead_id, v_handoff.vendor_id, v_handoff.status, v_handoff.created_at;
end;
$$;

revoke all on function public.create_lead_vendor_handoff(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.create_lead_vendor_handoff(uuid, uuid, uuid) to service_role;
