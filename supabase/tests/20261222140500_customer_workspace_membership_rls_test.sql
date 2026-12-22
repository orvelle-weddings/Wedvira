begin;
select plan(3);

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

select * from finish();
rollback;
