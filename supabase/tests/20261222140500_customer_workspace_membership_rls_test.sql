begin;
select plan(6);

select ok(
  exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='vendor_profiles'
      and policyname='vendor_profiles_read'
      and qual ilike '%is_org_member%'
      and qual not ilike '%organization_members%'
  ),
  'vendor profile read policy delegates membership checks to the safe helper'
);

select ok(
  exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='bookings'
      and policyname='bookings_customer_or_vendor_read'
      and qual ilike '%is_org_member%'
      and qual not ilike '%organization_members%'
  ),
  'booking read policy delegates membership checks to the safe helper'
);

select ok(
  exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='booking_events'
      and policyname='booking_events_participant_read'
      and qual ilike '%is_org_member%'
      and qual not ilike '%organization_members%'
  ),
  'booking event read policy delegates membership checks to the safe helper'
);

select ok(
  has_function_privilege('authenticated', 'public.is_org_member(uuid)', 'EXECUTE'),
  'authenticated can execute the membership helper used by workspace RLS'
);

select ok(
  not has_function_privilege('anon', 'public.is_org_member(uuid)', 'EXECUTE'),
  'anonymous users cannot execute the membership helper'
);

select ok(
  exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
      and p.proname='is_org_member'
      and pg_get_function_identity_arguments(p.oid)='target_org uuid'
      and p.prosecdef
      and coalesce(array_to_string(p.proconfig, ','), '') like '%search_path=""%'
      and pg_get_functiondef(p.oid) ilike '%auth.uid()%'
  ),
  'membership helper is SECURITY DEFINER with an empty search_path and auth.uid identity check'
);

select * from finish();
rollback;
