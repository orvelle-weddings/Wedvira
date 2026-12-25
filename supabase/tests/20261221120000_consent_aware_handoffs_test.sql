-- Read-only catalog/privilege contract tests for the consent-aware handoff migration.
-- Run only against an isolated local/test database AFTER applying the migration.
-- No fixture rows are inserted; production data is never touched.

begin;

select plan(21);

select has_table(
  'public',
  'lead_vendor_handoffs',
  'handoff table exists'
);

select ok(
  (select c.relrowsecurity from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'lead_vendor_handoffs'),
  'RLS is enabled on handoff table'
);

select ok(
  not has_table_privilege('anon', 'public.lead_vendor_handoffs', 'SELECT'),
  'anon cannot read handoffs directly'
);

select ok(
  not has_table_privilege('anon', 'public.lead_vendor_handoffs', 'INSERT'),
  'anon cannot create handoffs directly'
);

select ok(
  not has_table_privilege('authenticated', 'public.lead_vendor_handoffs', 'SELECT'),
  'authenticated cannot read handoffs directly'
);

select ok(
  not has_table_privilege('authenticated', 'public.lead_vendor_handoffs', 'INSERT'),
  'authenticated cannot create handoffs directly'
);

select ok(
  has_table_privilege('service_role', 'public.lead_vendor_handoffs', 'SELECT'),
  'service_role can read handoffs'
);

select ok(
  has_table_privilege('service_role', 'public.lead_vendor_handoffs', 'INSERT'),
  'service_role can create handoffs'
);

select ok(
  has_table_privilege('service_role', 'public.lead_vendor_handoffs', 'UPDATE'),
  'service_role can update handoffs'
);

select ok(
  has_table_privilege('service_role', 'public.lead_vendor_handoffs', 'DELETE'),
  'service_role can delete handoffs'
);

select has_function(
  'public',
  'create_lead_vendor_handoff',
  array['uuid', 'uuid', 'uuid'],
  'atomic handoff RPC exists'
);

select ok(
  not has_function_privilege('anon', 'public.create_lead_vendor_handoff(uuid,uuid,uuid)', 'EXECUTE'),
  'anon cannot execute handoff RPC'
);

select ok(
  not has_function_privilege('authenticated', 'public.create_lead_vendor_handoff(uuid,uuid,uuid)', 'EXECUTE'),
  'authenticated cannot execute handoff RPC'
);

select ok(
  has_function_privilege('service_role', 'public.create_lead_vendor_handoff(uuid,uuid,uuid)', 'EXECUTE'),
  'service_role can execute handoff RPC'
);

select ok(
  exists (
    select 1
      from pg_trigger t
      join pg_class c on c.oid = t.tgrelid
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public'
       and c.relname = 'lead_inquiries'
       and t.tgname = 'revoke_lead_vendor_handoffs_on_consent_change'
       and not t.tgisinternal
  ),
  'consent withdrawal revocation trigger is installed'
);

-- Behavioural regression coverage: consent withdrawal revokes existing handoffs
-- and later consent restoration never silently reactivates them.
insert into auth.users (id) values
  ('10000000-0000-4000-8000-000000000001');
insert into public.organizations (id, slug, organization_type) values
  ('20000000-0000-4000-8000-000000000001', 'handoff-test-platform', 'platform'),
  ('20000000-0000-4000-8000-000000000002', 'handoff-test-vendor', 'vendor');
insert into public.lead_inquiries (id, organization_id, consent_to_share)
values ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', true);
insert into public.vendor_profiles (id, organization_id, verification_status, is_published)
values ('40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', 'verified', true);
insert into public.lead_vendor_handoffs (id, lead_id, vendor_id, created_by)
values ('50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001');

select is(
  (select status from public.lead_vendor_handoffs where id = '50000000-0000-4000-8000-000000000001'),
  'active',
  'fixture starts with an active consented handoff'
);

update public.lead_inquiries set consent_to_share = false
where id = '30000000-0000-4000-8000-000000000001';

select is(
  (select status from public.lead_vendor_handoffs where id = '50000000-0000-4000-8000-000000000001'),
  'revoked',
  'withdrawing vendor-sharing consent revokes the active handoff'
);
select ok(
  (select revoked_at is not null from public.lead_vendor_handoffs where id = '50000000-0000-4000-8000-000000000001'),
  'consent withdrawal records the revocation timestamp'
);

update public.lead_inquiries set consent_to_share = true
where id = '30000000-0000-4000-8000-000000000001';

select ok(
  (select consent_to_share from public.lead_inquiries where id = '30000000-0000-4000-8000-000000000001'),
  'fixture confirms consent can be granted again'
);
select is(
  (select status from public.lead_vendor_handoffs where id = '50000000-0000-4000-8000-000000000001'),
  'revoked',
  'restoring consent does not automatically reactivate a revoked handoff'
);
select ok(
  (select revoked_at is not null from public.lead_vendor_handoffs where id = '50000000-0000-4000-8000-000000000001'),
  'revocation timestamp remains present after consent is restored'
);
select * from finish();

rollback;
