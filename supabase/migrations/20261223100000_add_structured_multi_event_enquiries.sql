-- Structured multi-event details for universal celebration enquiries.
-- Additive and backward-compatible: existing event_date, event_types and message remain intact.
alter table public.lead_inquiries
  add column if not exists event_details jsonb not null default '[]'::jsonb;

alter table public.lead_inquiries
  add constraint lead_inquiries_event_details_is_array
  check (jsonb_typeof(event_details) = 'array') not valid;

alter table public.lead_inquiries
  validate constraint lead_inquiries_event_details_is_array;

comment on column public.lead_inquiries.event_details is
  'Structured per-function schedule: name, date, times, city, venue, guests and special requirements. Legacy enquiries use an empty array.';
