begin;
select plan(5);

insert into public.organizations (id, slug, organization_type)
values ('52000000-0000-4000-8000-000000000001', 'multi-event-test', 'business');

-- Legacy inserts remain valid and receive an empty event array.
insert into public.lead_inquiries (id, organization_id)
values ('52000000-0000-4000-8000-000000000001', '52000000-0000-4000-8000-000000000001');

select is(
  (select event_details from public.lead_inquiries where id = '52000000-0000-4000-8000-000000000001'),
  '[]'::jsonb,
  'legacy enquiry defaults to an empty event schedule'
);

select ok(
  (select jsonb_typeof(event_details) = 'array' from public.lead_inquiries where id = '52000000-0000-4000-8000-000000000001'),
  'event_details is a JSON array'
);

update public.lead_inquiries
set event_details = '[{"name":"Haldi","date":"2027-02-10","guest_count":80},{"name":"Wedding","date":"2027-02-12","guest_count":350}]'::jsonb
where id = '52000000-0000-4000-8000-000000000001';

select is(
  jsonb_array_length((select event_details from public.lead_inquiries where id = '52000000-0000-4000-8000-000000000001')),
  2,
  'multiple event entries persist'
);

select is(
  (select event_details->1->>'date' from public.lead_inquiries where id = '52000000-0000-4000-8000-000000000001'),
  '2027-02-12',
  'individual event dates persist'
);

select throws_ok(
  $$update public.lead_inquiries set event_details = '{"name":"invalid"}'::jsonb where id = '52000000-0000-4000-8000-000000000001'$$,
  '23514',
  null,
  'non-array event details are rejected'
);

select * from finish();
rollback;
