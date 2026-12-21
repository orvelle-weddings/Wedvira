-- Couple budget line items. Apply only through a reviewed Supabase migration.
create table if not exists public.wedding_budget_items (
  id uuid primary key default gen_random_uuid(),
  wedding_project_id uuid not null references public.wedding_projects(id) on delete cascade,
  category text not null default 'Other' check (char_length(category) between 1 and 60),
  title text not null check (char_length(title) between 1 and 160),
  estimated_amount numeric(12,2) not null default 0 check (estimated_amount >= 0),
  actual_amount numeric(12,2) check (actual_amount is null or actual_amount >= 0),
  status text not null default 'planned' check (status in ('planned','booked','paid')),
  notes text,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists wedding_budget_items_project_created_idx
  on public.wedding_budget_items (wedding_project_id, created_at desc);

alter table public.wedding_budget_items enable row level security;

drop policy if exists wedding_budget_items_owner_all on public.wedding_budget_items;
create policy wedding_budget_items_owner_all
  on public.wedding_budget_items for all to authenticated
  using (
    exists (
      select 1 from public.wedding_projects w
      where w.id = wedding_budget_items.wedding_project_id
        and w.customer_id = (select auth.uid())
    )
  )
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.wedding_projects w
      where w.id = wedding_budget_items.wedding_project_id
        and w.customer_id = (select auth.uid())
    )
  );

grant select, insert, update, delete on public.wedding_budget_items to authenticated;
