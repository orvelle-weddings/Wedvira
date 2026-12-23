-- Quote creation is a privileged workflow: only vendor-submit-quote may write quotes.
-- The Edge Function authenticates the user, validates active vendor membership,
-- assignment, INR amount, quote scope, validity and sets created_by from auth.
drop policy if exists quotes_vendor_insert on public.quotes;
revoke insert on table public.quotes from anon, authenticated;
grant insert on table public.quotes to service_role;
