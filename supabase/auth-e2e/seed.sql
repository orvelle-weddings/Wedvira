-- Disposable Auth/browser-E2E fixture only. Applied to the ephemeral local Supabase stack.
-- This schema intentionally contains only the customer-owned draft contract exercised
-- through the real Auth, PostgREST, Next.js middleware and browser session cookies.
create table public.customer_enquiry_drafts (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null unique references auth.users(id) on delete cascade,
  draft_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customer_enquiry_drafts_data_object check (jsonb_typeof(draft_data) = 'object')
);

alter table public.customer_enquiry_drafts enable row level security;
revoke all on public.customer_enquiry_drafts from anon;
grant select, insert, update, delete on public.customer_enquiry_drafts to authenticated;

create policy customer_enquiry_drafts_owner_select
  on public.customer_enquiry_drafts for select to authenticated
  using (customer_id = (select auth.uid()));

create policy customer_enquiry_drafts_owner_insert
  on public.customer_enquiry_drafts for insert to authenticated
  with check (customer_id = (select auth.uid()));

create policy customer_enquiry_drafts_owner_update
  on public.customer_enquiry_drafts for update to authenticated
  using (customer_id = (select auth.uid()))
  with check (customer_id = (select auth.uid()));

create policy customer_enquiry_drafts_owner_delete
  on public.customer_enquiry_drafts for delete to authenticated
  using (customer_id = (select auth.uid()));
