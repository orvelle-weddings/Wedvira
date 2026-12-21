-- Atomic, consent-aware conversion of a qualified public CRM lead into the existing customer enquiry pipeline.
-- This migration is additive. It does not rewrite existing customer or vendor records.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

alter table public.enquiries
  add column if not exists categories text[] not null default '{}'::text[];

alter table public.lead_inquiries
  add column if not exists converted_at timestamptz,
  add column if not exists converted_by uuid references auth.users(id) on delete restrict,
  add column if not exists converted_customer_id uuid references auth.users(id) on delete restrict,
  add column if not exists converted_project_id uuid references public.wedding_projects(id) on delete restrict,
  add column if not exists converted_enquiry_id uuid references public.enquiries(id) on delete restrict,
  add column if not exists conversion_idempotency_key uuid;

create unique index if not exists lead_inquiries_converted_project_id_uidx
  on public.lead_inquiries (converted_project_id) where converted_project_id is not null;
create unique index if not exists lead_inquiries_converted_enquiry_id_uidx
  on public.lead_inquiries (converted_enquiry_id) where converted_enquiry_id is not null;
create unique index if not exists lead_inquiries_conversion_idempotency_key_uidx
  on public.lead_inquiries (conversion_idempotency_key) where conversion_idempotency_key is not null;

alter table public.lead_inquiries
  add constraint lead_inquiries_conversion_metadata_complete_check
  check (
    (converted_at is null and converted_by is null and converted_customer_id is null
      and converted_project_id is null and converted_enquiry_id is null and conversion_idempotency_key is null)
    or
    (converted_at is not null and converted_by is not null and converted_customer_id is not null
      and converted_project_id is not null and converted_enquiry_id is not null and conversion_idempotency_key is not null)
  );

create table public.lead_conversions (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null unique references public.lead_inquiries(id) on delete restrict,
  idempotency_key uuid not null unique,
  customer_user_id uuid not null references auth.users(id) on delete restrict,
  project_id uuid not null unique references public.wedding_projects(id) on delete restrict,
  enquiry_id uuid not null unique references public.enquiries(id) on delete restrict,
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  vendor_match_count integer not null default 0 check (vendor_match_count >= 0),
  requirements_snapshot jsonb not null default '{}'::jsonb,
  converted_at timestamptz not null default now()
);

alter table public.lead_conversions enable row level security;
revoke all on public.lead_conversions from public, anon, authenticated;
grant select, insert on public.lead_conversions to service_role;

create or replace function private.prevent_lead_conversion_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'lead_conversions_is_append_only';
end;
$$;

revoke all on function private.prevent_lead_conversion_mutation() from public, anon, authenticated, service_role;

drop trigger if exists lead_conversions_append_only on public.lead_conversions;
create trigger lead_conversions_append_only
before update or delete on public.lead_conversions
for each row execute function private.prevent_lead_conversion_mutation();

create or replace function private.convert_consented_lead(
  p_lead_id uuid,
  p_customer_user_id uuid,
  p_actor_user_id uuid,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org_id uuid;
  v_lead public.lead_inquiries%rowtype;
  v_existing public.lead_conversions%rowtype;
  v_customer_email text;
  v_customer_email_confirmed_at timestamptz;
  v_categories text[];
  v_project_id uuid;
  v_enquiry_id uuid;
  v_match_count integer := 0;
  v_converted_at timestamptz;
begin
  -- This SECURITY DEFINER RPC is callable only from the trusted Edge Function's service-role JWT.
  if coalesce(auth.jwt()->>'role', '') <> 'service_role' or auth.uid() is not null then
    raise exception 'service_role_required';
  end if;

  if p_lead_id is null or p_customer_user_id is null or p_actor_user_id is null or p_idempotency_key is null then
    raise exception 'conversion_parameters_required';
  end if;

  select o.id into v_org_id
    from public.organizations o
   where o.slug = 'wedvira'
     and o.status = 'active'
     and o.organization_type = 'platform';
  if v_org_id is null then
    raise exception 'wedvira_workspace_unavailable';
  end if;

  if not exists (
    select 1 from public.organization_members m
     where m.organization_id = v_org_id
       and m.user_id = p_actor_user_id
       and m.role in ('owner', 'admin', 'manager')
  ) then
    raise exception 'admin_access_required';
  end if;

  -- Fast idempotency path. The caller is still authenticated and authorized above.
  select * into v_existing
    from public.lead_conversions c
   where c.idempotency_key = p_idempotency_key;
  if found then
    if v_existing.lead_id <> p_lead_id or v_existing.customer_user_id <> p_customer_user_id then
      raise exception 'idempotency_key_conflict';
    end if;
    return jsonb_build_object(
      'project_id', v_existing.project_id,
      'enquiry_id', v_existing.enquiry_id,
      'vendor_match_count', v_existing.vendor_match_count,
      'already_converted', true
    );
  end if;

  -- Serialize all conversion attempts for this lead, then re-check idempotency.
  select * into v_lead
    from public.lead_inquiries l
   where l.id = p_lead_id
     and l.organization_id = v_org_id
   for update;
  if not found then
    raise exception 'lead_not_found';
  end if;

  select * into v_existing
    from public.lead_conversions c
   where c.lead_id = p_lead_id;
  if found then
    if v_existing.idempotency_key = p_idempotency_key
       and v_existing.customer_user_id = p_customer_user_id then
      return jsonb_build_object(
        'project_id', v_existing.project_id,
        'enquiry_id', v_existing.enquiry_id,
        'vendor_match_count', v_existing.vendor_match_count,
        'already_converted', true
      );
    end if;
    raise exception 'lead_already_converted';
  end if;

  if v_lead.converted_at is not null or v_lead.conversion_idempotency_key is not null then
    raise exception 'lead_conversion_metadata_inconsistent';
  end if;
  if v_lead.consent_to_share is distinct from true then
    raise exception 'sharing_consent_required';
  end if;
  if v_lead.consent_to_contact is distinct from true then
    raise exception 'contact_consent_required';
  end if;
  if v_lead.status <> 'qualified' then
    raise exception 'lead_must_be_qualified';
  end if;
  if upper(btrim(coalesce(v_lead.currency_code, ''))) <> 'INR' then
    raise exception 'unsupported_currency';
  end if;
  if v_lead.budget_min is not null and v_lead.budget_max is not null
     and v_lead.budget_max < v_lead.budget_min then
    raise exception 'invalid_budget_range';
  end if;

  select lower(btrim(u.email)), u.email_confirmed_at
    into v_customer_email, v_customer_email_confirmed_at
    from auth.users u
   where u.id = p_customer_user_id;
  if not found or v_customer_email is null or v_customer_email_confirmed_at is null
     or nullif(btrim(v_lead.email), '') is null then
    raise exception 'verified_customer_email_required';
  end if;
  if lower(btrim(v_lead.email)) <> v_customer_email then
    raise exception 'customer_email_mismatch';
  end if;

  select array(
    select distinct btrim(category)
      from unnest(coalesce(v_lead.categories, '{}'::text[])) as item(category)
     where nullif(btrim(category), '') is not null
     order by btrim(category)
  ) into v_categories;
  if coalesce(cardinality(v_categories), 0) = 0 then
    raise exception 'service_categories_required';
  end if;

  v_converted_at := clock_timestamp();

  insert into public.wedding_projects (
    customer_id, title, event_date, city, guest_count, budget_min, budget_max, currency, status
  ) values (
    p_customer_user_id,
    'Wedding planning' || case when nullif(btrim(v_lead.city), '') is null then '' else ' — ' || btrim(v_lead.city) end,
    v_lead.event_date, v_lead.city, v_lead.guest_count, v_lead.budget_min, v_lead.budget_max, 'INR', 'planning'
  ) returning id into v_project_id;

  -- Do not copy the public CRM message into the vendor-visible enquiry message:
  -- the original requirements are retained in the service-role-only audit snapshot.
  insert into public.enquiries (
    wedding_project_id, customer_id, subject, message, status, source, categories
  ) values (
    v_project_id, p_customer_user_id, 'Wedding services enquiry',
    'Customer requested: ' || array_to_string(v_categories, ', '),
    'new', 'lead_conversion', v_categories
  ) returning id into v_enquiry_id;

  with eligible_vendors as materialized (
    select vp.id
      from public.vendor_profiles vp
      join public.organizations o on o.id = vp.organization_id
     where vp.verification_status = 'verified'
       and vp.is_published is true
       and o.status = 'active'
       and o.organization_type = 'vendor'
       and exists (
         select 1
           from unnest(v_categories) as requested(category)
          where lower(btrim(requested.category)) = lower(btrim(vp.primary_category))
             or exists (
               select 1 from unnest(coalesce(vp.categories, '{}'::text[])) as profile_category(category)
                where lower(btrim(profile_category.category)) = lower(btrim(requested.category))
             )
             or exists (
               select 1 from public.vendor_services vs
                where vs.vendor_id = vp.id
                  and vs.is_active is true
                  and lower(btrim(vs.category)) = lower(btrim(requested.category))
             )
       )
       and (
         nullif(btrim(v_lead.city), '') is null
         or lower(btrim(coalesce(o.service_city, ''))) = lower(btrim(v_lead.city))
         or exists (
           select 1 from unnest(coalesce(o.service_areas, '{}'::text[])) as area(city)
            where lower(btrim(area.city)) = lower(btrim(v_lead.city))
         )
       )
     for share of vp, o
  )
  insert into public.enquiry_vendor_matches (enquiry_id, vendor_id, status)
  select v_enquiry_id, eligible_vendors.id, 'invited'
    from eligible_vendors
  on conflict (enquiry_id, vendor_id) do nothing;
  get diagnostics v_match_count = row_count;

  insert into public.lead_conversions (
    lead_id, idempotency_key, customer_user_id, project_id, enquiry_id,
    actor_user_id, vendor_match_count, requirements_snapshot, converted_at
  ) values (
    p_lead_id, p_idempotency_key, p_customer_user_id, v_project_id, v_enquiry_id,
    p_actor_user_id, v_match_count,
    jsonb_build_object(
      'message', v_lead.message,
      'categories', v_categories,
      'event_types', coalesce(v_lead.event_types, '{}'::text[]),
      'source', v_lead.source
    ),
    v_converted_at
  );

  update public.lead_inquiries
     set converted_at = v_converted_at,
         converted_by = p_actor_user_id,
         converted_customer_id = p_customer_user_id,
         converted_project_id = v_project_id,
         converted_enquiry_id = v_enquiry_id,
         conversion_idempotency_key = p_idempotency_key
   where id = p_lead_id;

  return jsonb_build_object(
    'project_id', v_project_id,
    'enquiry_id', v_enquiry_id,
    'vendor_match_count', v_match_count,
    'already_converted', false
  );
end;
$$;

revoke all on function private.convert_consented_lead(uuid, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function private.convert_consented_lead(uuid, uuid, uuid, uuid) to service_role;

-- PostgREST exposes public by default. This narrowly-granted invoker wrapper lets
-- the Edge Function call the private transaction without exposing the private schema.
create or replace function public.convert_consented_lead(
  p_lead_id uuid,
  p_customer_user_id uuid,
  p_actor_user_id uuid,
  p_idempotency_key uuid
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.convert_consented_lead($1, $2, $3, $4);
$$;

revoke all on function public.convert_consented_lead(uuid, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.convert_consented_lead(uuid, uuid, uuid, uuid) to service_role;
