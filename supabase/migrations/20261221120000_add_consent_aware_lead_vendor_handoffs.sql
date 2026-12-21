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
