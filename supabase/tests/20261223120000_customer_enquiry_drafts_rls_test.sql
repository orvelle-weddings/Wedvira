begin;
select plan(8);
insert into auth.users(id) values
 ('52000000-0000-4000-8000-000000000011'),
 ('52000000-0000-4000-8000-000000000012')
on conflict (id) do nothing;

select ok((select relrowsecurity from pg_class where oid='public.customer_enquiry_drafts'::regclass), 'draft table has RLS enabled');
select ok((select count(*)=4 from pg_policies where schemaname='public' and tablename='customer_enquiry_drafts'), 'four owner-only CRUD policies exist');
select ok(not has_table_privilege('anon','public.customer_enquiry_drafts','select'), 'anonymous users cannot read drafts');
select ok(has_table_privilege('authenticated','public.customer_enquiry_drafts','select,insert,update,delete'), 'authenticated role has CRUD subject to RLS');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"52000000-0000-4000-8000-000000000011","role":"authenticated"}',true);
insert into public.customer_enquiry_drafts(customer_id,draft_data)
values ('52000000-0000-4000-8000-000000000011','{"event_types":["Haldi","Wedding"]}'::jsonb);
select is((select count(*)::integer from public.customer_enquiry_drafts),1,'customer can see only own draft');
select set_config('request.jwt.claims','{"sub":"52000000-0000-4000-8000-000000000012","role":"authenticated"}',true);
select is((select count(*)::integer from public.customer_enquiry_drafts),0,'another customer cannot see the draft');
select is((select count(*)::integer from public.customer_enquiry_drafts),0,'vendor identity cannot read customer draft');
select throws_ok(
  $insert$ into public.customer_enquiry_drafts(customer_id,draft_data) values ('52000000-0000-4000-8000-000000000011','{}'::jsonb)$insert$,
  '42501',
  null,
  'vendor cannot create or spoof a customer-owned draft'
);
select * from finish();
rollback;
