-- Persistent couple vendor shortlist. Apply only through a reviewed Supabase migration.
create table if not exists public.saved_vendors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint saved_vendors_user_vendor_key unique (user_id, vendor_id)
);

create index if not exists saved_vendors_user_created_idx
  on public.saved_vendors (user_id, created_at desc);

alter table public.saved_vendors enable row level security;

drop policy if exists saved_vendors_select_own on public.saved_vendors;
create policy saved_vendors_select_own
  on public.saved_vendors for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists saved_vendors_insert_own_public_vendor on public.saved_vendors;
create policy saved_vendors_insert_own_public_vendor
  on public.saved_vendors for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.vendor_profiles vp
      where vp.id = vendor_id
        and vp.is_published = true
        and vp.verification_status = 'verified'
    )
  );

drop policy if exists saved_vendors_delete_own on public.saved_vendors;
create policy saved_vendors_delete_own
  on public.saved_vendors for delete to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, delete on public.saved_vendors to authenticated;
