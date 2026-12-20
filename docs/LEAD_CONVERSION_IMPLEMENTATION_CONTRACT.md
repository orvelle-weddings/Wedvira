# WEDVIRA assisted-lead conversion — implementation contract

Status: design artifact only. Not a migration; not applied to Supabase.

## Why conversion is a privileged operation
Public CRM records live in `public.lead_inquiries`. Vendor quote and customer acceptance workflows use the separate `enquiries` / `enquiry_vendor_matches` / `quotes` / `bookings` family. Live `customer-wedding` v12 cannot safely be reused as a public-lead conversion endpoint: it creates its own project/enquiry, is scoped to the signed-in customer, and its current input model is INR-only.

## Required request
An authenticated WEDVIRA owner/admin/manager initiates conversion with:
- `lead_id` (UUID)
- `customer_user_id` (UUID of an existing, verified customer account)
- explicit confirmation that the customer account is the person who submitted the lead

Do not permit arbitrary email-only account linking. Before conversion, the server must compare the authenticated account's verified email with the CRM lead email using a normalized exact match. If the lead has no email, the account is unverified, or emails differ, stop and use a separately designed customer-claim/OTP workflow. Do not accept a user ID from an untrusted client without checking it against `auth.users`.

## Transaction/RPC contract
Proposed private-schema function (name subject to final migration review):
`private.convert_consented_lead(p_lead_id uuid, p_customer_user_id uuid, p_actor_user_id uuid)`

The function must:
1. Lock the lead row `FOR UPDATE` and scope it to the active WEDVIRA organization.
2. Validate `p_actor_user_id = auth.uid()` only if called with a customer JWT; for the intended service-role Edge Function path, do not rely on caller-supplied identity. The Edge Function must validate the JWT with `auth.getUser` and active `organization_members` role owner/admin/manager, then pass the verified actor ID. RPC execution must be revoked from PUBLIC, anon and authenticated and granted only to service_role.
3. Require `consent_to_share IS TRUE`, `consent_to_contact IS TRUE`, lead status qualified, and no existing conversion link.
4. Require a verified customer account with exact normalized email equality to the lead's email. Reject missing/unverified/mismatched email.
5. Create one `wedding_projects` row and one `enquiries` row for that customer, preserving event date, city, guest count, budget and category/requirements. Currency must not be silently converted: if `currency_code <> 'INR'`, stop with an explicit unsupported-currency result until a currency-aware quote pipeline exists.
6. Select only active, published, verified vendors matching the lead's service categories and city. Re-check consent before creating any `enquiry_vendor_matches`. Use the unique (enquiry_id, vendor_id) constraint to avoid duplicate assignment.
7. Persist a durable lead-to-project/enquiry conversion reference and actor/time audit metadata in the same transaction. Add a unique constraint so one lead can convert only once.
8. Return IDs and counts only; do not return customer PII to the calling client.
9. On any error, roll back every insert and conversion marker.

## Schema prerequisite (not yet present)
Live schema inspection found no conversion status, converted project/enquiry ID, or conversion idempotency key on `lead_inquiries`. A reviewed migration must add durable conversion metadata (at minimum `converted_at timestamptz`, `converted_by uuid`, `converted_customer_id uuid`, `converted_project_id uuid`, `converted_enquiry_id uuid`) with foreign keys and a check/unique strategy. Consider a dedicated append-only conversion audit table rather than storing only mutable columns. Do not add columns until exact existing migration state and naming conventions are checked.

## Consent revocation
A conversion is an irreversible disclosure event once vendors have viewed data. If consent is withdrawn before conversion, the RPC must reject. If withdrawn after vendor assignment, a separate revocation workflow must close/withdraw outstanding matches and notify vendors to stop processing; do not imply that previously viewed data can be recalled.

## Tests required before rollout
- Non-admin actor denied.
- Inactive/non-WEDVIRA membership denied.
- Missing consent or contact consent denied.
- Lead not qualified denied.
- Customer email absent, unverified, or mismatched denied.
- Non-INR lead rejected without conversion.
- Duplicate/replayed request returns existing conversion or a deterministic conflict without creating duplicates.
- Injected failure after each insert rolls back all writes.
- Concurrent duplicate requests result in exactly one conversion.
- Vendor matching uses only eligible active/verified/published profiles and only after consent check.
- No PII returned in conversion response.
- RLS and function grants verified with Supabase advisors.

## Current verified state
- Live `admin-leads` function is v10; repository source snapshot is not deployed.
- Live `customer-wedding` function is v12.
- `lead_inquiries.consent_to_share` defaults false and is NOT NULL.
- `enquiry_vendor_matches` has a unique (enquiry_id, vendor_id) constraint.
- Public CRM and authenticated customer booking pipelines remain separate.
- No production data or schema was changed while preparing this contract.
