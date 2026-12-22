begin;
select plan(11);

insert into auth.users(id) values
 ('52000000-0000-4000-8000-000000000011'),
 ('52000000-0000-4000-8000-000000000012'),
 ('52000000-0000-4000-8000-000000000013')
on conflict (id) do nothing;

-- Model a genuine vendor account using the repository's organization membership
-- and vendor profile schema, rather than treating a second customer as a vendor.
insert into public.organizations(id,slug,organization_type)
values ('53000000-0000-4000-8000-000000000001','draft-rls-vendor-test','vendor')
on conflict (id) do nothing;
insert into public.vendor_profiles(id,organization_id,verification_status,is_published)
values ('54000000-0000-4000-8000-000000000001','53000000-0000-4000-8000-000000000001','verified',true)
on conflict (id) do nothing;
insert into public.organization_members(organization_id,user_id,role)
values ('53000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000013','vendor')
on conflict do nothing;

select ok((select relrowsecurity from pg_class where oid='public.customer_enquiry_drafts'::regclass), 'draft table has RLS enabled');
select ok((select count(*)=4 from pg_policies where schemaname='public' and tablename='customer_enquiry_drafts'), 'four owner-only CRUD policies exist');
select ok(not has_table_privilege('anon','public.customer_enquiry_drafts','select'), 'anonymous users cannot read drafts');
select ok(has_table_privilege('authenticated','public.customer_enquiry_drafts','select,insert,update,delete'), 'authenticated role has CRUD subject to RLS');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"52000000-0000-4000-8000-000000000011","role":"authenticated"}',true);
insert into public.customer_enquiry_drafts(customer_id,draft_data)
values ('52000000-0000-4000-8000-000000000011','{"event_types":["Haldi","Wedding"]}'::jsonb);
select is((select count(*)::integer from public.customer_enquiry_drafts),1,'customer A can resume own saved draft');
update public.customer_enquiry_drafts
set draft_data = draft_data || '{"resume_marker":"customer-a-resumed"}'::jsonb
where customer_id='52000000-0000-4000-8000-000000000011';
select is((select draft_data->>'resume_marker' from public.customer_enquiry_drafts where customer_id='52000000-0000-4000-8000-000000000011'),'customer-a-resumed','customer A can update own resumed draft');

select set_config('request.jwt.claims','{"sub":"52000000-0000-4000-8000-000000000012","role":"authenticated"}',true);
select is((select count(*)::integer from public.customer_enquiry_drafts),0,'customer B cannot read customer A draft');
update public.customer_enquiry_drafts
set draft_data='{"cross_account_overwrite":true}'::jsonb
where customer_id='52000000-0000-4000-8000-000000000011';
select is((select draft_data->>'cross_account_overwrite' from public.customer_enquiry_drafts where customer_id='52000000-0000-4000-8000-000000000011'),null,'customer B cannot overwrite customer A draft');

select set_config('request.jwt.claims','{"sub":"52000000-0000-4000-8000-000000000013","role":"authenticated"}',true);
select is((select count(*)::integer from public.customer_enquiry_drafts),0,'real vendor organization member cannot read customer draft');
update public.customer_enquiry_drafts
set draft_data='{"vendor_overwrite":true}'::jsonb
where customer_id='52000000-0000-4000-8000-000000000011';
select is((select draft_data->>'vendor_overwrite' from public.customer_enquiry_drafts where customer_id='52000000-0000-4000-8000-000000000011'),null,'real vendor cannot overwrite customer draft');
select throws_ok(
  'insert into public.customer_enquiry_drafts(customer_id,draft_data) values (''52000000-0000-4000-8000-000000000011'',''{}''::jsonb)',
  '42501',
  null,
  'vendor cannot create or spoof a customer-owned draft'
);
select * from finish();
rollback;
