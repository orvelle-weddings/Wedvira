# WEDVIRA assisted-lead conversion — implementation contract

Status as of 2026-12-21: implementation migrations are applied to the WEDVIRA Supabase production project and the conversion/admin/vendor Edge Functions are deployed. The development-branch UI is not yet live because Vercel's daily deployment API limit is active. This document remains the behavioral contract; do not replay the already-applied migrations.

## Implementation record
- Applied migration versions: `20261221182211_assisted_lead_conversion` and `20261221182237_index_lead_conversion_audit_fks`.
- Database API: `private.convert_consented_lead(uuid, uuid, uuid, uuid)`, exposed through the service-role-only `public.convert_consented_lead(uuid, uuid, uuid, uuid)` wrapper.
- Edge Functions deployed: `convert-consented-lead`, `admin-leads`, and updated `vendor-submit-quote` (structured enquiry categories are returned to vendors).
- Development UI: admin lead conversion controls and structured categories in the vendor quote inbox are committed on `build/wedvira-platform-foundation`.
- Verification: 46 pgTAP assertions, failure-injection rollback checks, concurrent duplicate conversion, Edge Function checks, TypeScript and Next.js production build have passed in the current CI run; portable Docker runtime smoke tests are still running.
- Conversion creates a wedding project and a categorized enquiry with consent-gated vendor matches. It does not create a booking; booking/payment remains a separate customer/vendor workflow.
- A separate post-conversion consent-revocation workflow is still required for outstanding vendor matches. Do not imply that information already viewed by a vendor can be recalled.
- Migration-history limitation: Supabase reports 48 applied migration versions, while this branch contains only 6 corresponding SQL migration files. The 42 historical SQL files are absent; do not treat a clean database replay as reproducible until the migration history is restored or a reviewed schema baseline is created.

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


## Verified live-schema mapping (2026-12-21)
The live database schema and current Edge Function source were inspected before writing any conversion SQL.

### Existing target columns
- `wedding_projects`: required `customer_id`; available `title`, `event_date`, `city`, `guest_count`, `budget_min`, `budget_max`, `currency`, `status`. There is no service-category column.
- `enquiries`: required `wedding_project_id` and `customer_id`; available `subject`, `message`, `status`, `source`. There is no service-category or lead-origin column.
- `enquiry_vendor_matches`: required `enquiry_id`, `vendor_id`; unique constraint on the pair; status defaults to `invited`.
- `vendor_profiles`: required `organization_id`, `display_name`, `slug`, `primary_category`; eligibility columns include `categories`, `verification_status`, `is_published`.
- `vendor_services`: `vendor_id`, `category`, `is_active` support service matching.
- `lead_inquiries`: has `email`, `city`, `event_date`, `guest_count`, `budget_min/max`, `categories[]`, `message`, `country_code`, `currency_code`, `consent_to_share`, `consent_to_contact`, `status`, and `organization_id`.

### Existing flow implications
- The live `customer-wedding` function inserts one `wedding_projects` row, one `enquiries` row, eligible vendor matches, and a separate `wedding_bookings` row. Its current flow is a sequence of service-role REST writes with compensating deletes, not one database transaction.
- The vendor quote inbox reads `enquiries` joined to `wedding_projects`, and quote submission requires a matching `enquiry_vendor_matches` row. Therefore conversion must create the actual `enquiries` + `enquiry_vendor_matches` records to enter the existing quote pipeline.
- Category must be preserved in a defined structured field or mapping. The current `enquiries` schema has no category column; do not silently put a multi-category lead into an arbitrary single category. A migration is needed to preserve categories structurally (or a documented, lossless mapping).
- Vendor matching must mirror verified/published/active checks and active `vendor_services` categories. Location matching should use the organization service city/areas, as in the existing customer flow.
- Existing unique constraint `(enquiry_id, vendor_id)` protects duplicate vendor-match pairs, but does not by itself prevent duplicate lead conversions. A unique lead conversion link/idempotency constraint is still required.

### Identity and data-integrity checks still required
- The live lead table stores an email string, while customer identity is in `auth.users`. Before finalizing verified-email matching, inspect the actual Auth user email confirmation field and ensure the Edge Function uses the authenticated account's server-verified identity, not request-body claims.
- Current target project currency is a fixed three-character field defaulting to INR; lead `currency_code` is text. Until a complete multi-currency quote path is implemented, reject non-INR conversion.
- Preserve all lead categories. If a lead has multiple categories, create an explicit category-aware enquiry/match model or separate enquiries transactionally; do not collapse categories into one.
- Do not create `wedding_bookings` automatically unless the product explicitly requires a second planning record. The vendor quote workflow uses `enquiries`; the separate booking table is not its quote inbox.
- Do not copy lead phone/email/message to vendors unless the current consent and vendor authorization rules permit the exact fields. The conversion response should return identifiers/counts, not PII.

No database objects or production functions were changed during this schema review.

- Auth schema inspection confirmed `auth.users.email` and `auth.users.email_confirmed_at` exist. The final RPC/Edge Function should require a non-null `email_confirmed_at` and compare normalized `auth.users.email` to normalized `lead_inquiries.email` after authenticating the customer token; never accept a claimed email or confirmation flag from the browser.
