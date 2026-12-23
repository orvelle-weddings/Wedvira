-- Retire external lead-provider adapters; preserve WEDVIRA-native intake and CRM.
delete from public.lead_source_integrations
where lower(provider) in ('leadsetu', 'neodove');

alter table public.lead_source_integrations
  drop constraint if exists lead_source_integrations_provider_check;

alter table public.lead_source_integrations
  add constraint lead_source_integrations_provider_check
  check (provider = any (array['meta','google_ads','partner','crm','other','n8n']::text[]));
