-- Keep vendor/customer membership checks behind the existing SECURITY DEFINER helper.
-- Direct reads of organization_members from RLS policies can fail for authenticated
-- clients because that table is intentionally not directly granted to them.
alter table public.vendor_profiles enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_events enable row level security;

drop policy if exists vendor_profiles_read on public.vendor_profiles;
create policy vendor_profiles_read
  on public.vendor_profiles for select to anon, authenticated
  using (
    (is_published = true and verification_status = 'verified')
    or (auth.uid() is not null and public.is_org_member(organization_id))
  );

drop policy if exists bookings_customer_or_vendor_read on public.bookings;
create policy bookings_customer_or_vendor_read
  on public.bookings for select to authenticated
  using (
    customer_id = (select auth.uid())
    or exists (
      select 1
      from public.vendor_profiles v
      where v.id = bookings.vendor_id
        and public.is_org_member(v.organization_id)
    )
  );

drop policy if exists booking_events_participant_read on public.booking_events;
create policy booking_events_participant_read
  on public.booking_events for select to authenticated
  using (
    exists (
      select 1
      from public.bookings b
      where b.id = booking_events.booking_id
        and (
          b.customer_id = (select auth.uid())
          or exists (
            select 1
            from public.vendor_profiles v
            where v.id = b.vendor_id
              and public.is_org_member(v.organization_id)
          )
        )
    )
  );

revoke all on function public.is_org_member(uuid) from public, anon;
grant execute on function public.is_org_member(uuid) to authenticated;
