create index if not exists lead_conversions_actor_user_id_idx
  on public.lead_conversions (actor_user_id);
create index if not exists lead_conversions_customer_user_id_idx
  on public.lead_conversions (customer_user_id);
create index if not exists lead_inquiries_converted_by_idx
  on public.lead_inquiries (converted_by) where converted_by is not null;
create index if not exists lead_inquiries_converted_customer_id_idx
  on public.lead_inquiries (converted_customer_id) where converted_customer_id is not null;
