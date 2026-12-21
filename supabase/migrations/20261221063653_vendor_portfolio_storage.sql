-- WEDVIRA vendor portfolio storage (private bucket; public assets are signed only after publication).
-- Matches the production-applied migration version 20261221063653. Keep this file in sync with the live migration history.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'vendor-portfolio',
  'vendor-portfolio',
  false,
  10485760,
  array['image/jpeg','image/png','image/webp']::text[]
)
on conflict (id) do update
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "vendor_portfolio_read_listed_assets" on storage.objects;
create policy "vendor_portfolio_read_listed_assets"
on storage.objects for select
to anon, authenticated
using (
  bucket_id = 'vendor-portfolio'
  and exists (
    select 1
    from public.portfolio_assets pa
    join public.vendor_profiles vp on vp.id = pa.vendor_id
    where pa.storage_path = storage.objects.name
      and (
        (pa.is_public = true and vp.is_published = true and vp.verification_status = 'verified')
        or exists (
          select 1
          from public.organization_members om
          where om.organization_id = vp.organization_id
            and om.user_id = auth.uid()
        )
      )
  )
);

drop policy if exists "vendor_portfolio_upload_by_vendor_managers" on storage.objects;
create policy "vendor_portfolio_upload_by_vendor_managers"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'vendor-portfolio'
  and array_length(storage.foldername(name), 1) >= 1
  and exists (
    select 1
    from public.vendor_profiles vp
    join public.organization_members om on om.organization_id = vp.organization_id
    where vp.id::text = (storage.foldername(name))[1]
      and om.user_id = auth.uid()
      and om.role in ('owner','admin','manager')
  )
);

drop policy if exists "vendor_portfolio_delete_by_vendor_managers" on storage.objects;
create policy "vendor_portfolio_delete_by_vendor_managers"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'vendor-portfolio'
  and array_length(storage.foldername(name), 1) >= 1
  and exists (
    select 1
    from public.vendor_profiles vp
    join public.organization_members om on om.organization_id = vp.organization_id
    where vp.id::text = (storage.foldername(name))[1]
      and om.user_id = auth.uid()
      and om.role in ('owner','admin','manager')
  )
);
