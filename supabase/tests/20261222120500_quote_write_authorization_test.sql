-- Quote writes must go through the authenticated vendor-submit-quote Edge Function.
-- Run only in the isolated CI database after the quote authorization migration.
begin;
select plan(5);
select ok(not has_table_privilege('authenticated','public.quotes','INSERT'),
  'authenticated role cannot insert quotes directly');
select ok(not has_table_privilege('anon','public.quotes','INSERT'),
  'anon role cannot insert quotes');
select ok(has_table_privilege('service_role','public.quotes','INSERT'),
  'service_role used by vendor-submit-quote can insert quotes');
select ok(not exists (
  select 1 from pg_policies
   where schemaname='public' and tablename='quotes'
     and policyname='quotes_vendor_insert'
), 'legacy vendor insert policy is removed');
set local role service_role;
insert into public.quotes(enquiry_id,vendor_id,amount,currency,scope,status)
values(gen_random_uuid(),gen_random_uuid(),12500,'INR','{"deliverables":["photo"]}'::jsonb,'submitted');
reset role;
select is((select count(*)::integer from public.quotes),1,
  'privileged Edge Function database role can persist a quote');
select * from finish();
rollback;
