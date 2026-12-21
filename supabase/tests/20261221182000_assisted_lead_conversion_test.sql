-- Assisted lead conversion contract tests. Run only in the isolated CI database.
begin;
select plan(38);

select has_schema('private', 'private schema exists for privileged conversion logic');
select has_table('public', 'lead_conversions', 'durable conversion audit table exists');
select has_column('public', 'lead_inquiries', 'converted_at', 'lead has conversion timestamp');
select has_column('public', 'lead_inquiries', 'converted_customer_id', 'lead stores verified customer link');
select has_column('public', 'lead_inquiries', 'converted_project_id', 'lead stores project link');
select has_column('public', 'lead_inquiries', 'converted_enquiry_id', 'lead stores enquiry link');
select has_column('public', 'enquiries', 'categories', 'enquiry preserves all service categories');

select ok(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='lead_conversions'),
  'RLS is enabled on conversion audit table'
);
select ok(not has_table_privilege('anon','public.lead_conversions','SELECT'),'anon cannot read conversion audit');
select ok(not has_table_privilege('authenticated','public.lead_conversions','SELECT'),'authenticated cannot read conversion audit');
select ok(has_table_privilege('service_role','public.lead_conversions','SELECT'),'service_role can read conversion audit');

select has_function('private','convert_consented_lead',array['uuid','uuid','uuid','uuid'],'private atomic conversion RPC exists');
select ok(not has_function_privilege('anon','private.convert_consented_lead(uuid,uuid,uuid,uuid)','EXECUTE'),'anon cannot execute private conversion RPC');
select ok(not has_function_privilege('authenticated','private.convert_consented_lead(uuid,uuid,uuid,uuid)','EXECUTE'),'authenticated cannot execute private conversion RPC');
select ok(has_function_privilege('service_role','private.convert_consented_lead(uuid,uuid,uuid,uuid)','EXECUTE'),'service_role can execute private conversion RPC');
select has_function('public','convert_consented_lead',array['uuid','uuid','uuid','uuid'],'public PostgREST wrapper exists');
select ok(not has_function_privilege('anon','public.convert_consented_lead(uuid,uuid,uuid,uuid)','EXECUTE'),'anon cannot execute PostgREST wrapper');
select ok(not has_function_privilege('authenticated','public.convert_consented_lead(uuid,uuid,uuid,uuid)','EXECUTE'),'authenticated cannot execute PostgREST wrapper');
select ok(has_function_privilege('service_role','public.convert_consented_lead(uuid,uuid,uuid,uuid)','EXECUTE'),'service_role can execute PostgREST wrapper');

insert into auth.users (id,email,email_confirmed_at) values
  ('10000000-0000-4000-8000-000000000001','admin@wedvira.test',now()),
  ('10000000-0000-4000-8000-000000000002','customer@example.com',now()),
  ('10000000-0000-4000-8000-000000000003','unverified@example.com',null),
  ('10000000-0000-4000-8000-000000000004','different@example.com',now()),
  ('10000000-0000-4000-8000-000000000005','outsider@wedvira.test',now());

insert into public.organizations (id,slug,status,organization_type,service_city,service_areas) values
  ('20000000-0000-4000-8000-000000000001','wedvira','active','platform',null,'{}'),
  ('20000000-0000-4000-8000-000000000002','photo-vendor','active','vendor','Mumbai',array['Mumbai','Pune']),
  ('20000000-0000-4000-8000-000000000003','delhi-vendor','active','vendor','Delhi',array['Delhi']),
  ('20000000-0000-4000-8000-000000000004','inactive-vendor','inactive','vendor','Mumbai',array['Mumbai']);

insert into public.organization_members (organization_id,user_id,role)
values ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','admin');

insert into public.vendor_profiles (id,organization_id,display_name,slug,primary_category,categories,verification_status,is_published) values
  ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','Eligible vendor','eligible-vendor','Photography',array['Photography'],'verified',true),
  ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','Pending vendor','pending-vendor','Photography',array['Photography'],'pending',true),
  ('30000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000002','Unpublished vendor','unpublished-vendor','Photography',array['Photography'],'verified',false),
  ('30000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000003','Wrong city vendor','wrong-city-vendor','Photography',array['Photography'],'verified',true),
  ('30000000-0000-4000-8000-000000000005','20000000-0000-4000-8000-000000000004','Inactive vendor','inactive-vendor','Photography',array['Photography'],'verified',true);

insert into public.vendor_services (vendor_id,name,category,is_active)
values ('30000000-0000-4000-8000-000000000001','Decor service','Decor',true);

insert into public.lead_inquiries
  (id,organization_id,full_name,email,status,consent_to_share,consent_to_contact,currency_code,event_date,city,guest_count,budget_min,budget_max,categories,message,event_types)
values
  ('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Customer',' Customer@Example.com ','qualified',true,true,'INR','2027-11-20','Mumbai',250,500000,800000,array['Photography','Decor'],'Please arrange photography and decor. customer@example.com','{wedding,reception}'),
  ('40000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','Customer','customer@example.com','qualified',true,true,'USD','2027-11-20','Mumbai',250,500000,800000,array['Photography'],'Requirements','{wedding}'),
  ('40000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001','Customer','customer@example.com','qualified',false,true,'INR','2027-11-20','Mumbai',250,500000,800000,array['Photography'],'Requirements','{wedding}'),
  ('40000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000001','Customer','customer@example.com','qualified',true,false,'INR','2027-11-20','Mumbai',250,500000,800000,array['Photography'],'Requirements','{wedding}'),
  ('40000000-0000-4000-8000-000000000005','20000000-0000-4000-8000-000000000001','Customer','customer@example.com','new',true,true,'INR','2027-11-20','Mumbai',250,500000,800000,array['Photography'],'Requirements','{wedding}'),
  ('40000000-0000-4000-8000-000000000006','20000000-0000-4000-8000-000000000001','Customer','customer@example.com','qualified',true,true,'INR','2027-11-20','Mumbai',250,500000,800000,array['Photography'],'Requirements','{wedding}'),
  ('40000000-0000-4000-8000-000000000007','20000000-0000-4000-8000-000000000001','Customer','unverified@example.com','qualified',true,true,'INR','2027-11-20','Mumbai',250,500000,800000,array['Photography'],'Requirements','{wedding}'),
  ('40000000-0000-4000-8000-000000000008','20000000-0000-4000-8000-000000000001','Customer','customer@example.com','qualified',true,true,'INR','2027-11-20','Mumbai',250,500000,800000,array[]::text[],'Requirements','{wedding}');

set local role service_role;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000005"}',true);
select throws_ok(
  $$select public.convert_consented_lead('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001')$$,
  'P0001','service_role_required','RPC rejects a non-service-role JWT even when called from a privileged SQL role'
);
select set_config('request.jwt.claims','{"role":"service_role"}',true);

select is(
  (public.convert_consented_lead('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001')->>'vendor_match_count'),
  '1',
  'conversion matches only active, verified, published vendors in the requested city'
);
select is((select count(*)::text from public.wedding_projects),'1','exactly one wedding project is created');
select is((select count(*)::text from public.enquiries),'1','exactly one enquiry is created');
select is((select categories::text from public.enquiries limit 1),'{Decor,Photography}','all lead categories are preserved losslessly');
select ok((select converted_at is not null and converted_customer_id='10000000-0000-4000-8000-000000000002'::uuid
  and converted_project_id is not null and converted_enquiry_id is not null from public.lead_inquiries
  where id='40000000-0000-4000-8000-000000000001'),'lead has durable conversion metadata');
select is((select count(*)::text from public.lead_conversions),'1','one append-only audit record is stored');

select is(
  (public.convert_consented_lead('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001')->>'already_converted'),
  'true',
  'replayed request with the same idempotency key returns the existing conversion'
);
select is(
  public.convert_consented_lead('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001')
    - 'project_id' - 'enquiry_id' - 'vendor_match_count' - 'already_converted',
  '{}'::jsonb,
  'conversion response contains identifiers and counts only, not customer PII'
);
select throws_ok(
  $$select public.convert_consented_lead('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001')$$,
  'P0001','lead_already_converted','a different key cannot convert the same lead twice'
);
select throws_ok(
  $$select public.convert_consented_lead('40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002')$$,
  'P0001','unsupported_currency','non-INR leads are rejected'
);
select throws_ok(
  $$select public.convert_consented_lead('40000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000003')$$,
  'P0001','sharing_consent_required','missing vendor-sharing consent is rejected'
);
select throws_ok(
  $$select public.convert_consented_lead('40000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000004')$$,
  'P0001','contact_consent_required','missing contact consent is rejected'
);
select throws_ok(
  $$select public.convert_consented_lead('40000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000005')$$,
  'P0001','lead_must_be_qualified','unqualified leads are rejected'
);
select throws_ok(
  $$select public.convert_consented_lead('40000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000006')$$,
  'P0001','customer_email_mismatch','a different verified customer email is rejected'
);
select throws_ok(
  $$select public.convert_consented_lead('40000000-0000-4000-8000-000000000007','10000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000007')$$,
  'P0001','verified_customer_email_required','unverified customer email is rejected'
);
select throws_ok(
  $$select public.convert_consented_lead('40000000-0000-4000-8000-000000000008','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000008')$$,
  'P0001','service_categories_required','leads without service categories are rejected'
);
select throws_ok(
  $$select public.convert_consented_lead('40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000005','60000000-0000-4000-8000-000000000002')$$,
  'P0001','admin_access_required','non-admin actors are rejected');
select is((select count(*)::text from public.wedding_projects),'1','all rejected conversions roll back without partial projects');

select * from finish();
rollback;
