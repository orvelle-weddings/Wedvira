-- Isolated CI-only fixture for concurrent duplicate conversion requests.
insert into auth.users (id,email,email_confirmed_at) values
  ('11000000-0000-4000-8000-000000000001','concurrency-admin@example.test',now()),
  ('11000000-0000-4000-8000-000000000002','concurrency-customer@example.test',now());

insert into public.organizations (id,slug,status,organization_type)
values ('21000000-0000-4000-8000-000000000001','wedvira','active','platform');

insert into public.organization_members (organization_id,user_id,role)
values ('21000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001','admin');

insert into public.lead_inquiries
  (id,organization_id,full_name,email,status,consent_to_share,consent_to_contact,currency_code,city,event_date,guest_count,budget_min,budget_max,categories,message,source,event_types)
values
  ('41000000-0000-4000-8000-000000000001','21000000-0000-4000-8000-000000000001',
   'Concurrent Test Customer','concurrency-customer@example.test','qualified',true,true,'INR',
   'Mumbai','2027-12-12',120,50000,100000,array['Photography'],'Concurrency test only','ci_test',array['wedding']);

create function public.test_conversion_concurrency_delay()
returns trigger
language plpgsql
set search_path = ''
as 'begin
  perform pg_catalog.pg_sleep(0.75);
  return new;
end;';

create trigger test_conversion_concurrency_delay_before_project
before insert on public.wedding_projects
for each row execute function public.test_conversion_concurrency_delay();
