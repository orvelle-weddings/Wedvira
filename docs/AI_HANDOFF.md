# WEDVIRA AI / ChatGPT Handoff

Purpose: Ensure WEDVIRA development can continue with any ChatGPT conversation, model, developer or tool. This file and the repository are the durable source of truth.

## Fixed direction
Read docs/WEDVIRA_MASTER_ROADMAP.md first. Do not change the zero-budget-first, global-first strategy without an explicit, informed owner decision. ChatGPT is not a production dependency.

## Repository baseline
- Repository: orvelle-weddings/Wedvira
- Active implementation branch: build/wedvira-platform-foundation
- Latest branch head before this audit note: 8d861f7f0325b662c17e6a215f22d65825aa6879.
- Do not assume main contains the current implementation.
- Stack observed: Next.js 15.5.9, React 19.1, TypeScript 5.8, Supabase SSR/client libraries.
- Existing App Router areas observed: public home, vendors, enquiry, login, auth callback, vendor join/onboarding, my-weddings, AI commander, privacy and terms.
- Existing API route tree observed: src/app/api/ai-commander only. This does not prove other business workflows are absent; Supabase Edge Functions implement several backend workflows.
- PWA assets observed: public/manifest.webmanifest, public/sw.js, public/offline.html, public/icons and src/components/InstallPrompt.tsx.
- Supabase project ID: jijqvteqnjozjdfrzynr (ap-south-1). Never put secrets, API keys, access tokens or personal data in this file.
- Recent SEO commits known:
  - e35ea0188dee79d22148fc375808dd76a6a42170 (layout metadata)
  - 53ca3b62fd637ef94380cfb5e49f67964a4701d9 (robots)
  - 46277ee9553e462019174423c1f50dad2aff92da (sitemap)
  - bea90adb69cac668acd4dc159d52f71c193eb0ec (llms.txt; CI passed in workflow run 50673183534)
- CI workflow .github/workflows/wedvira-ci.yml runs TypeScript check and Next production build on the implementation branch. It does not currently run lint or a test suite. Current latest CI state was not verified in this audit.
- package.json currently declares lint as `next lint`; verify compatibility and wire lint into CI before relying on it.
- Production deployment must not be claimed unless verified. Previous Vercel free-plan quota failure was observed; evaluate compliant free commercial hosting options before migration. Do not disable SSO/protection or change production settings without approval.

## 2026-12-21 audit snapshot
### GitHub/code audit
- Read the active branch package.json, README, master roadmap, this handoff, Next config, App Router directory, API directory, lib directory, PWA files and CI workflow.
- Confirmed the branch head was 8d861f7f0325b662c17e6a215f22d65825aa6879; that commit only updates governance documentation.
- Confirmed the existing Next.js + Supabase + PWA application should be reused, not rebuilt.
- Confirmed customer/vendor route areas and an AI commander API route. Live route behaviour and the full page/API source review remain pending.
- Added an audit note to this handoff in commit b5cf581f147d3a87bf5bf274cb3e48cd85b7e2ca. No application code, database schema, deployment settings or secrets were changed.

### Supabase live inventory (read-only)
- Project was reachable and healthy during the audit.
- Supabase returned 21 active Edge Functions, including public-lead-intake, lead-source-webhook, vendor-apply, vendor-portal, match-wedding-lead, customer-wedding, customer-quotes, vendor-submit-quote, customer-accept-quote, vendor-respond-booking, advance-booking-status, notification-worker, admin-leads, admin-dashboard, admin-vendor-applications, admin-vendor-publish, razorpay-create-order and razorpay-webhook.
- Database migration inventory returned 40 registered migrations through 2026-12-20.
- Aggregate live table counts: lead_inquiries=4, lead_source_integrations=2, lead_source_events=0, vendor_profiles=1, quotes=0, bookings=0, notification_outbox=1.
- LeadSetu and NeoDove integration rows are both status=active, but both last_received_at values are NULL; lead_source_events count is 0. Therefore inbound integration delivery has NOT been proven. Do not claim those sources are working until a real test event is received and traced.
- Security advisor findings: leaked-password protection is disabled (WARN). Nine RLS-enabled tables have no policies (INFO): four ai_ops tables, public.lead_intake_rate_limits, public.lead_source_events, public.lead_source_integrations, public.notification_outbox and public.user_notification_reads. Do not blindly add policies; inspect intended service-only access, grants and schema exposure first. Enable leaked-password protection only after reviewing the Auth setting and verifying impact.
- No database writes or configuration changes were made during this read-only inventory.

### What is not yet verified
- Authentication and customer/vendor journeys in a real browser.
- End-to-end lead intake and LeadSetu/NeoDove webhook delivery.
- Quote submission, customer acceptance and booking state transitions.
- Notification delivery and worker recovery.
- RLS policy/grant correctness and whether service-only tables are unreachable to anon/authenticated.
- Latest CI run, production deployment, domain health and production logs.

### Immediate next technical tasks
1. Inspect the actual route/page and Edge Function source for the enquiry-to-vendor-response flow.
2. Inspect RLS policies and grants for the nine advisor findings; classify internal/service-only versus user-facing before changing anything.
3. Run safe, non-sensitive test events through lead intake and external-source webhook; verify database event + lead + match trail.
4. Test vendor quote and customer acceptance/booking with dedicated test accounts and test data; never modify real customer records.
5. Review leaked-password protection and enable it if supported and safe.
6. Verify current CI and production deployment state. Record exact evidence and blockers before implementing fixes.

## Architecture resilience rules
1. ChatGPT must never be required for login, booking, vendor discovery, payments, notifications or core site operation.
2. AI calls must go through a server-side provider interface (e.g. generateText/task adapter), not be scattered across UI components.
3. Keep provider credentials only in server-side environment variables. Never commit .env files or secrets.
4. Store prompt templates/version identifiers in the repo. Store durable user/business records in the database, not chat history.
5. Add provider timeout, retry with bounded backoff, rate limiting, quota/budget limits and graceful fallback.
6. Core workflows must remain usable when AI is unavailable.
7. Keep database migrations, seed data (non-sensitive only), API contracts and deployment instructions version-controlled.
8. Use backups, tested restore instructions and staged deployments with rollback.
9. Maintain tests for auth, permissions, lead intake, booking/payment state transitions and critical API routes.
10. Use provider-neutral interfaces where practical; do not promise seamless model switching until compatibility is tested.

## Session protocol
At the start:
- Read this file and docs/WEDVIRA_MASTER_ROADMAP.md.
- Inspect current branch, latest commit, working tree, recent CI and deployment state.
- Inspect relevant code and existing database schema before changing anything.
- State what is verified and what remains unknown.

At the end:
- Update this file with the exact current state, files changed, commit SHA, tests and results, deployment status, blockers, and next exact task.
- Never write "done" unless the change was verified.
- Do not claim background work continues after the session.

## Current status
- Roadmap and governance are documented.
- Existing platform and backend workflow inventory are confirmed, but the critical customer journey is not yet end-to-end verified.
- Next priority: inspect and test lead intake through vendor response, then quote/booking, before feature expansion.


## 2026-12-21 critical workflow finding — lead / quote pipeline mismatch
- Inspected the live source for public-lead-intake, lead-source-webhook, match-wedding-lead, vendor-submit-quote and customer-accept-quote.
- The public website enquiry form (src/app/enquire/page.tsx) posts to public-lead-intake.
- public-lead-intake inserts into public.lead_inquiries and writes automatic matches to public.lead_vendor_matches.
- lead-source-webhook also inserts into public.lead_inquiries and updates public.lead_source_events.
- vendor-submit-quote reads public.enquiries and public.enquiry_vendor_matches, and writes public.quotes using enquiry_id.
- Live database inventory confirms both table pairs exist separately: lead_inquiries / lead_vendor_matches and enquiries / enquiry_vendor_matches. The tables have different columns and different relationship models.
- Current counts: 4 lead_inquiries; 0 lead_source_events; 0 quotes; 0 bookings; 1 vendor_profile. Both LeadSetu and NeoDove integration records have null last_received_at.
- This is a verified pipeline mismatch in the currently inspected source: the public enquiry endpoint's lead records/matches are not directly the records queried by vendor-submit-quote. A bridge, migration or unified workflow may exist elsewhere, so do not patch by assumption. Inspect admin-leads, vendor-portal, match-wedding-lead, customer-wedding and database RPC definitions to determine the intended canonical pipeline and safe migration.
- No writes to business data, no schema changes, no edge function deployments and no live customer/vendor messages were performed during this finding.
- Next exact task: map all read/write paths for both table families and their RPCs, choose one canonical pipeline, prepare a backward-compatible migration/adapter and test it with isolated synthetic records before any production rollout.


## 2026-12-21 extended workflow mapping
- admin-leads v10 is built around public.lead_inquiries for the WEDVIRA operations CRM.
- vendor-submit-quote v3 is built around public.enquiries + public.enquiry_vendor_matches.
- customer-wedding v12 is a separate authenticated customer flow: it creates wedding_projects, enquiries, enquiry_vendor_matches and wedding_bookings. This is the path that currently feeds the quote function's expected enquiry records.
- The public /enquire page inspected in src/app/enquire/page.tsx calls public-lead-intake, not customer-wedding. Therefore the public marketing enquiry and the authenticated customer booking/quote flow are separate workflows, not one continuous flow.
- admin-dashboard v5 counts both lead_inquiries and enquiries separately, which supports the finding that two pipelines are intentionally or historically present.
- vendor-portal v14 manages vendor profile/services; vendor-submit-quote is a separate endpoint and expects an assigned enquiry match.
- Do not assume that a public lead is automatically available in vendor quote inbox. Current source shows no such bridge in public-lead-intake or lead-source-webhook.
- Design decision required internally: decide whether public leads should remain WEDVIRA-admin managed until qualification/consent and then be converted into a customer wedding/enquiry, or whether a safe direct vendor workflow should be built on lead_inquiries. Do not expose contact details to vendors unless consent_to_share is explicitly true and the vendor match is authorized.
- No schema/code/deployment changes were made during this mapping. Next step: inspect SQL RPC definitions, table policies and the frontend vendor/customer pages; then prepare the smallest backward-compatible bridge and synthetic tests.


## 2026-12-21 security and permission audit (read-only)
- Read current Supabase changelog and current RLS documentation. No relevant breaking change found for the RLS/function work reviewed. Latest listed items include Edge Function skip-unchanged deploys (Dec 14) and unrelated platform changes.
- Ran Supabase Security and Performance Advisors. Security findings: leaked-password protection disabled (WARN); nine RLS-enabled/no-policy tables are internal service-role tables or rate-limit/notification support tables. Their inspected table grants are limited to postgres/service_role, so do not add broad client policies just to clear the INFO lints.
- Confirmed RLS is enabled on inspected lead/enquiry/quote tables.
- lead_inquiries: client roles have no table grants; platform CRM access is via admin-leads Edge Function using service role after Auth + organization membership check. Direct vendor match read policy checks active vendor membership and requires lead.consent_to_share = true.
- lead_vendor_matches: authenticated SELECT only; its policy permits platform admins or authorized vendor managers where the related lead has consent_to_share=true. No client INSERT/UPDATE/DELETE grants observed.
- enquiries: authenticated SELECT/INSERT grants with customer ownership policies. enquiry_vendor_matches: authenticated table grants include DML, but the inspected policies expose SELECT only; RLS blocks client writes. The vendor quote Edge Function uses service role after validating vendor membership and exact assigned match.
- quotes: authenticated SELECT/INSERT only. Read policy limits to enquiry customer or vendor member. Insert policy requires vendor membership and an existing matching enquiry_vendor_matches row.
- customer-accept-quote calls accept_wedvira_quote only after verifying the caller's Supabase access token; the RPC is SECURITY DEFINER but EXECUTE is granted only to postgres/service_role, not PUBLIC/anon/authenticated. RPC itself checks the supplied customer ID owns the enquiry before creating booking.
- review_vendor_application is SECURITY DEFINER with empty search_path and EXECUTE limited to postgres/service_role; function checks platform owner/admin membership before approving/rejecting.
- consume_lead_intake_rate_limit is SECURITY DEFINER with empty search_path and EXECUTE limited to postgres/service_role; used by server-side intake endpoint.
- rank_vendors_for_lead is SECURITY DEFINER with search_path public and EXECUTE limited to postgres/service_role. It is not directly callable by anon/authenticated. Keep it service-only; future hardening should schema-qualify all referenced objects and use an empty search_path, then verify behavior before deployment.
- Performance advisor: 7 unindexed foreign keys (all reported under ai_ops tables), 36 unused-index informational findings. No indexes were dropped or created; usage counters on a small/early-stage app are not enough evidence to remove indexes.
- Leaked-password protection should be enabled in Auth settings when the project owner can approve the setting change. This is a dashboard Auth configuration change; not changed in this audit.
- No production data was modified; no RLS policies, grants, functions, Auth settings, migrations or Edge Functions were changed.
- Verified architecture direction: keep public leads in platform CRM until an authorized team member qualifies them and customer consent permits any vendor disclosure. Keep authenticated customer booking/quote workflow as its own canonical path until a backward-compatible bridge is designed and tested.


## 2026-12-21 frontend-to-backend workflow trace
- Inspected the current branch frontend pages `src/app/enquire/page.tsx`, `src/app/my-weddings/page.tsx`, and `src/app/vendor/onboarding/page.tsx`, plus Edge Functions `customer-wedding` and `vendor-submit-quote`.
- `/enquire` submits to `public-lead-intake` and explicitly sends `consent_to_share:false`. This correctly keeps public enquiry details out of vendor-facing inboxes by default. The UI copy says details are shared only if the customer separately agrees, but the currently inspected public form has no separate consent-to-share control; this is a product/UI gap to address before any vendor handoff.
- `/my-weddings` creates `wedding_projects` and starter `wedding_tasks` directly. It does not create an `enquiries` row, invoke `customer-wedding`, or create a `wedding_bookings` record. This is a planning-only path, not the vendor quote path. Do not silently change the meaning of this action into a vendor enquiry.
- `customer-wedding` is a separate authenticated service-request path. It creates a project, an `enquiries` row, ranked `enquiry_vendor_matches`, and a `wedding_bookings` request. The vendor quote inbox reads only assigned `enquiry_vendor_matches` and corresponding `enquiries`.
- `vendor-submit-quote` authenticates the caller, verifies active vendor organization membership, resolves the vendor profile, requires an exact assigned enquiry match, rejects closed/converted enquiries, and writes versioned INR quotes. This does not read `lead_inquiries` or `lead_vendor_matches`.
- `customer-accept-quote` authenticates the caller then invokes `accept_wedvira_quote`; the RPC verifies enquiry ownership, quote status/expiry and creates the booking record. This is the current canonical quote-to-booking chain.
- `vendor/onboarding` inserts a new `vendor_applications` row for each submission. It loads only the latest application and shows its status; no update/upsert is used. The UI allows “submit another application” even if the latest one is pending/approved. This can create duplicate applications and needs a safe UX/constraint decision before code change.
- Immediate implementation recommendation: preserve two distinct entry points—(A) public assisted lead intake, held in platform CRM until a team member verifies the lead and obtains explicit share consent, and (B) authenticated customer vendor-request flow using `customer-wedding`. Add a clear separate consent step to the public form before any conversion/dispatch; design an audited admin conversion operation that creates a customer-owned project/enquiry and authorized vendor matches without copying personal data to vendors until consent is true.
- Do not directly map a public lead into the existing customer enquiry tables until identity/ownership, consent capture, deduplication, notification behavior, currency/country handling, and audit trail are specified. The current public intake has broader country/currency support than the `customer-wedding` function, which currently validates INR only.
- No frontend code or production schema was changed in this trace. No user contact data was exposed. Next engineering step is a backward-compatible conversion design plus tests for consent false/true, duplicate leads, cross-org isolation, vendor assignment, quote submission, quote expiry, and quote acceptance.


## 2026-12-21 consent control implementation (not deployed)
- Updated `src/app/enquire/page.tsx` to add a separate, optional vendor-sharing consent checkbox. The required contact consent remains separate. The form now submits the explicit `consent_to_share` value instead of hardcoding false.
- Commit: `65cfcc4a52658f10f516d1d2ebe544c868f3963d`.
- Inspected the deployed `match-wedding-lead` Edge Function and found that it selected `consent_to_share` but did not enforce it before querying vendors and creating `lead_vendor_matches`. This is a server-side consent enforcement gap.
- Added a guard to the repository-tracked function source at `supabase/functions/match-wedding-lead/index.ts`: if consent is not exactly true, return zero matches with `requires_consent:true` before vendor lookup or match writes.
- Commit: `ba4a75b8486f6c9777c46e78729a1a9ff08d740f`.
- Deployment status: NOT deployed. Supabase deploy replaces the live Edge Function immediately; this requires explicit production deployment approval. The frontend commit is also not live until the website is deployed.
- CI workflow run lookup for the frontend commit returned no push runs. No successful build is claimed. Next verification: run CI/build, add tests for consent false/true, then deploy Edge Function and website only after approval and verify with synthetic test records.


## 2026-12-21 consent revocation hardening
- Extended `supabase/functions/match-wedding-lead/index.ts`: when a lead's `consent_to_share` is not exactly true, the function now deletes any existing `lead_vendor_matches` for that lead before returning zero matches and `requires_consent:true`.
- This handles both initial no-consent and later consent withdrawal; vendor RLS already checks consent, and the matching function now also removes stale assignments.
- Commit: `a56a74b505e75f086fd3766e847a6f10f78a27ba`.
- Still repository-only; no live Edge Function deployment and no production lead records were modified.
- CI remains unverified. Existing CI workflow checks TypeScript and Next build only; no automated Deno Edge Function tests currently configured.
- Next: add Deno tests for no-consent, revoked consent, consented matching, unauthorized role, and cross-organization lead IDs; then verify GitHub CI. Live deployment requires explicit approval.


## 2026-12-21 consent test coverage
- Extracted strict opt-in predicate to `supabase/functions/match-wedding-lead/consent.ts`; only boolean `true` authorizes vendor matching.
- Added Deno tests for false, missing, null, string/number lookalikes, and explicit true in `consent_test.ts`.
- Wired the deployed-function source copy to the tested predicate.
- Updated `.github/workflows/wedvira-ci.yml` to install Deno and run the consent tests before TypeScript and Next build.
- Commits: `c50a542`, `e0dd6a7`, `ea6f7d2`, `e4232db`.
- GitHub Actions lookup for push event on `e4232db6615564d4bfd71388736fec6cc23db207` returned no workflow runs at check time; CI is therefore not verified.
- No live Supabase deployment was performed. Next step is to determine why the push workflow did not appear, then run the Deno tests and inspect downstream vendor-facing lead reads before any production release.


## 2026-12-21 CI failure found and corrected
- GitHub Actions run `50678622782` for commit `3f07d4ef0155c387533f5f3ee854d05bafeb14a6` did start; the earlier lookup was made before the run appeared.
- Deno consent tests failed at type-check because the test file lacked Deno namespace types (`Cannot find name 'Deno'`). The failure was in test typing, not an assertion failure.
- Added `/// <reference lib="deno.ns" />` to `consent_test.ts` in commit `a96481d2a0f7678fec340158a36741eb463b2b21`.
- Follow-up push run for the fix was not yet visible at the time of this note; rerun verification is pending. No test pass is claimed.


## 2026-12-21 public intake consent gate audit
- Reopened the live `public-lead-intake` Edge Function (v25). Found it directly queried vendor profiles and upserted `lead_vendor_matches` for every new lead, regardless of `consent_to_share`. This bypassed the separate `match-wedding-lead` consent guard.
- Added a repository source snapshot at `supabase/functions/public-lead-intake/index.ts`; matching now runs only when `shouldRunVendorMatching(consent_to_share)` returns true. Responses include `requires_consent` for no-consent leads.
- Added isolated predicate + Deno tests in `supabase/functions/public-lead-intake/consent.ts` and `consent_test.ts`. CI command now runs both matching-function and public-intake consent tests.
- Commits: `16cce0f`, `7b5d586`, `8fa6b86`, `805ea6b`, `fa45dd1`.
- Existing CI run `50678720998` for prior test fix completed as cancelled (not green). New CI run for latest commits was not yet available at time of this note.
- No live Edge Function was deployed. The live v25 function remains unchanged until explicit production approval.
- Follow-up security review: `lead-source-webhook` requires explicit contact consent before ingest, and only sets vendor-sharing consent from exact boolean true. `vendor-portal` currently manages vendor profile/services, not public lead contact details. Continue reviewing every lead/match reader and notifications before deployment.


## 2026-12-21 CI TypeScript boundary fix
- GitHub Actions run `50678851299` completed with failure. Both Deno consent test suites passed (6 passed, 0 failed).
- The failure was the Next app's `npx tsc --noEmit` glob including Deno Edge Function sources/tests. TypeScript then reported Deno globals, JSR/HTTPS imports and .ts extension errors because those files are intentionally compiled by Deno, not the Next app's TypeScript config.
- Updated root `tsconfig.json` to exclude `supabase/functions` from the Next app TypeScript check. Commit: `d00e0a079f3d1cea28fd98388c9cf62d36119765`.
- A new push workflow run for that commit was not visible at the time of this note; Next TypeScript/build status remains pending verification.
- No production data or live Edge Functions changed.


## 2026-12-21 CI green and vendor-reader audit checkpoint
- GitHub Actions run `50678969659` for commit `eb09620f35827094603cb49e335eca295b05b3a1` completed successfully.
- Verified steps: Deno consent tests passed; Next app TypeScript check passed; Next.js production build passed.
- Vendor-facing Edge Function `vendor-submit-quote` v3 reads `enquiries` joined to `wedding_projects` through `enquiry_vendor_matches`; it does not read `lead_inquiries` or `lead_vendor_matches`. Quote submission rechecks the authenticated vendor membership and exact assigned enquiry match. It is therefore a separate authenticated customer request pipeline, not a reader of public CRM leads.
- `customer-quotes` v3 reads enquiries filtered by authenticated `customer_id`, and then the corresponding quotes/projects. `customer-accept-quote` delegates acceptance to the ownership-checking RPC. No public lead CRM contact details are read by these customer quote functions.
- `notification-worker` v8 processes queued notification jobs and sends configured admin email/WhatsApp messages; it does not directly query public lead tables in the inspected source. Need separately inspect the producer that enqueues notification payloads before claiming end-to-end notification privacy.
- Repository currently has no checked-in source snapshots for the above deployed functions; live sources were inspected read-only. Do not deploy or modify live functions without approval.
- Remaining: audit every producer of notification_outbox, inspect any admin lead detail UI/handlers for consent display and export paths, and verify consent withdrawal behavior for existing assignments in live read policies. Then prepare a tested deployment bundle and request explicit approval before production rollout.


## 2026-12-21 notification producer and admin CRM audit
- Read-only inspection of live Supabase functions and trigger definitions; no production data or configuration changed.
- `notification-worker` v8 authenticates the caller with `auth.getUser`, then requires active WEDVIRA organization membership with owner/admin/manager role before processing the outbox. It sends only to configured WEDVIRA admin email/WhatsApp recipients. Message fields are lead name, city, event date, categories, follow-up time and lead ID; phone, email, free-text message, budget and internal notes are not included in the outbound message body.
- Worker claims jobs with a conditional status/lock update and retries failures with backoff, up to five attempts. It does not itself read the lead tables; it consumes outbox payloads.
- Database triggers on `lead_inquiries` enqueue new-lead and follow-up notifications. New-lead payload includes name, city, event date, guest count, categories, budget range, source and created_at; follow-up payload includes name, city, event date, categories and follow_up_at. Neither trigger includes phone, email, free-text message or internal notes. The outbox is an admin notification channel, not a vendor lead-disclosure mechanism.
- `capture_lead_inquiry_activity` records create/status/assignment/follow-up/internal-note changes in `lead_activities`; it does not copy phone/email or note contents into activity metadata.
- `admin-leads` v10 enforces Supabase user authentication and active WEDVIRA organization membership for owner/admin/manager before GET/PATCH. GET returns CRM contact fields to those authorized internal roles; PATCH supports status, team assignment, follow-up time and internal notes.
- **Open gap:** `admin-leads` v10 GET projection does not include `consent_to_share` (nor does its PATCH response). Therefore the current CRM API does not expose the sharing-consent state to the admin UI in its lead list response, making it difficult for an operator to reliably distinguish leads eligible for vendor disclosure. Do not implement a conversion/handoff action until the UI visibly presents consent state and the backend independently enforces `consent_to_share = true` at conversion time.
- `notification-inbox` v5 builds vendor notifications from `enquiry_vendor_matches` and booking events, not from public `lead_vendor_matches`/ `lead_inquiries`. It does not disclose public CRM leads. It uses the authenticated user's vendor memberships to scope vendor bookings and assigned enquiries.
- Next safe step: inspect the admin CRM frontend and existing consent field usage; then prepare a narrowly scoped source change to include the consent boolean and explicit UI status. Do not deploy to Supabase until the user approves production changes.


## 2026-12-21 Admin lead consent API source preparation
- Added `supabase/functions/admin-leads/index.ts` to the repository as a source snapshot based on the currently deployed v10 function.
- The source adds the boolean `consent_to_share` to both the admin GET lead-list projection and the PATCH response projection. Existing auth, WEDVIRA org membership checks, statuses, assignments, follow-up and internal-note behavior are preserved.
- This change is repository-only. It has not been deployed to Supabase; live `admin-leads` remains v10 and unchanged.
- No admin CRM frontend route/component exists in the current repository tree. Therefore the consent field is not yet visibly rendered in an admin UI, and no vendor conversion/handoff action has been added.
- Next required work: establish the admin CRM UI surface (or locate its actual external repository if separate), render consent as an explicit Yes/No status, then implement a server-side conversion operation that re-reads and requires `consent_to_share = true`, creates customer-owned project/enquiry and authorized matches atomically/idempotently, and records audit events. Do not expose phone/email to vendors before that gate.


## 2026-12-21 Admin CRM consent review UI
- Added `src/app/admin/leads/page.tsx` as an authenticated client-side CRM review screen. It verifies an active Supabase session, calls the `admin-leads` Edge Function, and relies on that function's server-side WEDVIRA owner/admin/manager membership check for authorization.
- UI displays lead contact and enquiry details to authorized internal users and makes vendor-sharing consent explicit: affirmative consent versus "do not share" state. Includes status filter, search and refresh.
- The page is review-only: it does not create vendor matches, convert leads, or send lead details to vendors.
- Depends on the repository source snapshot `supabase/functions/admin-leads/index.ts` that adds `consent_to_share` to GET/PATCH response projections.
- Both source additions are repository-only. Live Supabase `admin-leads` v10 has not been deployed/changed. CI status for this commit must be checked before treating the change as validated.


## 2026-12-21 Admin CRM lead operations controls
- Extended `src/app/admin/leads/page.tsx` with status updates, follow-up date/time and internal notes controls. Writes call the existing `admin-leads` PATCH endpoint; the Edge Function authenticates the caller and checks active WEDVIRA owner/admin/manager membership before applying supported updates.
- Consent remains display-only. No vendor handoff, lead conversion or vendor contact disclosure was added.
- Commit: `ab68bf6eaf858a62e540cb8e86959eb472b75cc2`.
- GitHub Actions run `50679633621` (run 58) was reported as pending at last check; job details were not yet available. Do not claim this commit passed CI until a completed successful run is observed.
- The CRM page and source snapshot are on `build/wedvira-platform-foundation`; they are not confirmed deployed to the public website. Live Supabase `admin-leads` remains v10; the repository snapshot has not been deployed.


## 2026-12-21 Public CRM to customer booking bridge — read-only design audit
- Re-opened live `customer-wedding` Edge Function v12 and inspected live PostgreSQL function metadata, table columns and constraints. No production writes were made.
- Confirmed `customer-wedding` is an authenticated customer self-service flow. It creates a `wedding_projects` row, then an `enquiries` row, ranks published/verified vendors by category and city, creates `enquiry_vendor_matches`, and creates a separate `wedding_bookings` planning record.
- This flow is not a safe direct conversion target for an assisted public CRM lead: it requires a customer auth user ID and validates INR budget/category inputs, while public `lead_inquiries` supports international country/currency values and may be unclaimed by a customer account.
- Live schema confirms `lead_inquiries.consent_to_share` is NOT NULL with default false. `enquiry_vendor_matches` has a unique (enquiry_id, vendor_id) constraint. The customer quote workflow expects an `enquiries` parent and assigned `enquiry_vendor_matches` rows. The current `lead_inquiries` schema has no visible customer_id, converted_enquiry_id, or conversion idempotency key column.
- Therefore, do not implement a frontend-only conversion or copy the lead into `customer-wedding`. A safe bridge needs an explicit customer identity/claim strategy, country/currency mapping, atomic transaction/RPC, idempotency, consent re-check inside the transaction, authorized vendor selection, and an audit link from the original lead to the created project/enquiry. Consent withdrawal must block new handoff and revoke any still-active public lead matches.
- Recommended next engineering unit: draft and review a database migration + transaction RPC contract (without applying it) that adds a durable conversion link/status and performs the consent check, customer ownership binding, project/enquiry/match creation and audit record atomically. Then add integration tests against a disposable Supabase environment before any production rollout.
- Live `customer-wedding` v12 and production schema were inspected read-only. No migrations, policies, data, functions, secrets or production settings were changed.


## 2026-12-21 Conversion implementation contract drafted
- Added `docs/LEAD_CONVERSION_IMPLEMENTATION_CONTRACT.md` (commit `4d28e8fb234d2cef3bc5c53b3d19dd273e98dc09`).
- Contract defines admin authorization, exact verified-email account linking, explicit consent checks, INR-only guard pending currency-aware quotes, atomic project/enquiry/vendor-match creation, idempotency, audit references, rollback and test cases.
- This is a design artifact, not an executable migration. The Supabase MCP/CLI environment did not expose the required `supabase migration new` workflow; no migration filename was fabricated and no production DDL or Edge Function was applied.
- Before implementation, inspect exact existing `wedding_projects` / `enquiries` / `vendor_profiles` columns and status values, choose a private schema and function owner, and verify service-role-only RPC grants with advisors. Do not pass a client-supplied actor ID as authorization.


## 2026-12-21 Conversion eligibility guard and tests
- Added pure validation helper `supabase/functions/convert-consented-lead/eligibility.ts` with deterministic block reasons for missing sharing/contact consent, unqualified lead, unsupported currency, missing/unverified customer email, and exact-email mismatch.
- Added Deno unit tests covering valid eligibility, normalization, each block condition, and USD rejection.
- Added the new test file to the existing GitHub Actions Deno test step.
- Commits: helper `373bf57f3e43a5659588320d684928f8cbda5eca`; tests `add235a32e0ffb51cd890d166dc1045d2a85fb65`; CI wiring `55e8c61bd85ab84d377f47f49570bd5c9069fda3`.
- This is only a pure eligibility guard; no Edge Function entrypoint, RPC, migration, production deployment or data change exists yet. Do not claim conversion works end-to-end.


## 2026-12-21 Live schema mapping follow-up
- Inspected live constraints/columns for `lead_inquiries`, `wedding_projects`, `enquiries`, `enquiry_vendor_matches`, `vendor_profiles`, and `vendor_services`.
- Confirmed `enquiries` has no category column and `enquiry_vendor_matches` is the actual gate into vendor quote submission. Multi-category lead conversion therefore needs a lossless structured category design before implementation; do not collapse categories.
- Inspected live `customer-wedding` v12 and `vendor-submit-quote` v3. Customer flow writes projects + enquiries + matches + separate wedding_bookings; vendor quote inbox reads enquiries/projects and requires a match. Do not create duplicate wedding_bookings in conversion without product requirement.
- Confirmed Auth schema contains `auth.users.email` and `email_confirmed_at`. Customer identity check must use authenticated token + server-read Auth record + non-null email_confirmed_at, then normalized email comparison; never trust browser-provided email/verification claims.
- Updated `docs/LEAD_CONVERSION_IMPLEMENTATION_CONTRACT.md` with these live-schema findings.
- Latest contract commits: `f4f470d56b74cf4e196da1ea4005bdc00aa57eae`, `10b163805ad6c5debabfdbea2c41d0f3e9595fbb`.
- No production schema, data, Edge Function or deployment was changed.

## 2026-12-21 WedMeGood capability benchmark and parity audit
- Owner direction: WEDVIRA should reach the functional breadth of a full wedding marketplace/planning platform comparable to WedMeGood, while keeping original WEDVIRA branding, design, copy and licensed/original media. This is a capability benchmark, not a pixel clone.
- Public WedMeGood feature review covered vendor/venue categories, profiles, photos, real weddings, editorial ideas, e-invites, shortlist, checklist, app inbox, notifications and collaboration. Revenue research indicates WedMeGood publicly describes subscriptions/advertising as its primary revenue and no general booking commission; WEDVIRA will validate both subscriptions and transparent booking commissions rather than copy the competitor's model.
- Read-only repository tree audit: current App Router routes are home, vendors, vendor profile, enquiry, login, vendor join/onboarding, my-weddings, admin leads, admin vendor applications and AI commander. No first-class inspiration, real-wedding, reviews, shortlist or couple inbox routes were found in this branch tree.
- Read-only live schema audit: portfolio_assets exists with is_public, asset_type, storage_path, caption and display order; its RLS read policy only exposes public assets belonging to published + verified vendors. No persistent shortlist or review table was found in the inspected public schema.
- Read-only Storage audit: only wedding-cloud bucket exists and it is private. Object policies limit authenticated access to the owner's folder. Do not expose this bucket publicly or reuse it for public vendor portfolios.
- Existing vendor directory cards show a monogram; vendor profile page does not render portfolio assets. This is a clear product-quality gap for marketplace trust and conversion.
- Existing /my-weddings has project basics and six starter tasks; it is not yet a full budget, collaboration, inspiration-board and inbox experience.
- Known workflow boundary remains: public assisted lead intake is in lead_inquiries / lead_vendor_matches; authenticated vendor quote/booking is in enquiries / enquiry_vendor_matches. Keep separate until an audited, consent-safe, idempotent conversion bridge exists.
- Latest code changes: commit 6b8bb3f3f1decaa311a8a2a826a5dc6e9fa2550e corrected homepage category default and planning button auth error handling; CI run 50735580181 succeeded including Deno tests, TypeScript, Next build, Docker build and smoke test. Commit caae84012b31de2a3af34c5909cfdf30e895ec6a corrected the Supabase-unavailable loading state; CI run 50735944480 succeeded.
- Render blueprint commit d6e0445e4e16898a73ddcb00485d5dc9cdafb794 was committed earlier; its run was cancelled after a newer push. Render account connection and first deploy remain pending. Vercel deployment quota previously blocked deployment. No production domain cutover.
- No production DB writes, migrations, Storage changes, Edge Function deploys or real customer data changes were made in this audit.
- Next exact work: design dedicated public vendor portfolio bucket + RLS + upload workflow as a reviewed, versioned change; then persistent shortlist model. Do not alter production until explicit approval and a complete migration/restore plan.


## 2026-12-21 execution checkpoint — vendor bookings and CI recovery
- Active branch head at checkpoint: `04333d0ceba2e2986f713ab6078408644f07c186`.
- Added vendor booking management UI at `src/app/vendor/bookings/page.tsx`, linked from vendor inbox and approved onboarding.
- Added `supabase/functions/vendor-update-booking-status/index.ts` with authenticated vendor organization manager/owner/admin checks, vendor ownership checks, and guarded transitions: requested → confirmed/cancelled; confirmed → in_progress/cancelled; in_progress → completed. The function uses service-role access only after server-side auth and membership validation. It is repository-only and NOT deployed to Supabase.
- Fixed CI Deno module resolution by adding root `deno.json` with `nodeModulesDir: "auto"` (commit `be5133a18d67e44d115fba7b5145d473295373a3`).
- Fixed `vendor-submit-quote` joined enquiry relation handling to safely normalize either an object or array before checking status (commit `04333d0ceba2e2986f713ab6078408644f07c186`).
- GitHub Actions run `50741758625` (run 207) completed SUCCESS. Verified all 11 steps: dependency install, Deno setup, Edge Function type-check, consent tests, TypeScript, Next.js production build, Docker build, and Docker runtime smoke test.
- Vercel deployment for this exact commit was checked read-only and no deployment record exists. Earlier Vercel API deployment attempt returned HTTP 402 `api-deployments-free-per-day` with `retryAfter: 86400`; do not claim the current branch is live.
- Main branch is the empty/base starting point and the implementation branch is 256 commits ahead, 0 behind at this checkpoint. No pull request or merge was created. Do not merge or change production routing without explicit release approval.
- No production Supabase migrations, Edge Function deployments, data writes, DNS changes or domain cutover were performed.
- Immediate next work: validate the lead/quote/customer journey against isolated synthetic records and reconcile remaining branch-only migrations/Edge Functions into a staged release checklist. Preserve the boundary between public CRM leads and authenticated customer enquiries; never expose public lead details to vendors without explicit sharing consent and a verified conversion path.


## 2026-12-21 vendor booking live-backend reuse
- Read-only production inspection confirmed existing ACTIVE Edge Functions: `vendor-respond-booking` v9 and `advance-booking-status` v4. Their backing SECURITY DEFINER RPCs are already live and enforce vendor manager membership, booking ownership, allowed status transitions, row locking and booking_events insertion in one transaction.
- `vendor-respond-booking` GET returns bookings scoped to the signed-in vendor organization; POST supports requested → confirmed/declined. `advance-booking-status` supports confirmed → in_progress and in_progress → completed. The live RPCs record the event atomically with the status update, avoiding the separate-write consistency weakness in the newly drafted `vendor-update-booking-status` function.
- Confirmed the live `booking_events_participant_read` RLS policy permits signed-in booking participants to read their own booking timeline; no broad read policy was added.
- Updated `src/app/vendor/bookings/page.tsx` in commit `a1c4aa38c5389d3c2a334fe7edae26d90cc3a674` to reuse those already-deployed functions and the existing RLS-scoped timeline read. The page now maps vendor actions to the existing server RPCs instead of requiring a new Edge Function deployment.
- This change is GitHub-branch-only until the website is deployed. The CI run for this exact commit had not appeared at checkpoint; do not claim it passed until observed.
- No production writes, new migrations, Edge Function deployments or DNS changes were made. Supabase has no development branches available in this project, so a synthetic end-to-end booking test cannot safely be run against an isolated Supabase branch yet.
- Next: verify CI for `a1c4aa38`, then inspect and test the couple-side booking view/cancellation and the vendor booking UI against a disposable staging environment. Keep production untouched until a reviewed release path is available.


## 2026-12-21 couple + vendor booking actions
- Vendor booking workspace now calls existing live `vendor-respond-booking` for requested booking confirm/decline and existing live `advance-booking-status` for vendor start/complete. Timeline reads use the existing participant-scoped `booking_events` SELECT policy.
- Customer booking workspace now offers cancellation only for `requested` or `confirmed` records, asks for explicit browser confirmation, then calls existing live `advance-booking-status` with `customer_cancel`. The production RPC enforces customer ownership and writes the status/event transactionally.
- Commits: vendor integration `a1c4aa38c5389d3c2a334fe7edae26d90cc3a674`; customer cancellation `45f9db4462f132787d85f7d68dac6f63e63b445a`.
- CI for vendor-only commit was cancelled by the next push (run 50742302303). CI for latest application commit `45f9db44` is pending as run 50742373137 at checkpoint. Do not claim a pass until completed.
- These are branch-only website changes. Existing Supabase RPCs/functions are already deployed; no new function or database deployment was performed.


## 2026-12-21 production rollout and release-readiness checkpoint
- Latest code branch at checkpoint: `build/wedvira-platform-foundation`, commit `39a4f1c3658b8ea004b81c5c3b95876098503669`.
- Vendor onboarding fix: rejected applicants can now correct their details and submit a fresh application. Pending, under-review and approved applications remain locked against duplicate submissions. Backend `vendor-apply` accepts only pending/under_review/approved as active states and returns 409 for an existing active application. CI run 217 (`50744896935`) was still in progress when checked; do not claim this commit is green until it completes.
- Latest confirmed green CI remains run 216 (`50743313164`) at commit `976ef029d8f53cd15ccd04f93f86b0ea0924e3c7`. It passed Deno type-checks, consent/contract tests, TypeScript, Next production build, Docker build and Docker runtime smoke test.
- Production Supabase migrations successfully applied and verified:
  - `vendor_portfolio_storage`: private `vendor-portfolio` bucket, 10 MB image limit, JPEG/PNG/WebP allowlist, manager-scoped upload/delete and verified/published-only public read policy.
  - `saved_vendor_shortlists`: `saved_vendors` table with owner-only RLS.
  - `wedding_budget_items`: couple-owned budget items with owner RLS.
  - Verified all three tables/bucket and expected RLS/storage policies after application. No customer records were inserted or changed.
- Production Edge Functions are ACTIVE at `public-lead-intake` v26 and `match-wedding-lead` v4. Retrieved deployed source confirms explicit vendor-sharing consent gates matching, duplicate enquiries persist consent changes, and withdrawn consent removes stale vendor matches. JWT verification flags remain unchanged (public intake false; manual matching true).
- Production security check: health advisor returned no findings. Security advisor still warns leaked-password protection is disabled. Nine RLS-enabled/no-policy INFO findings remain; read-only grants audit confirmed no anon/authenticated table grants on the five public service-only tables among those findings. Do not add broad policies. Performance advisor reported seven unindexed FKs in internal `ai_ops` tables and unused-index notices; investigate with workload evidence before changing indexes.
- Vercel project `wedvira` latest confirmed READY preview is `dpl_5EnsLZvjsYPztsFLmyFpoBdTnnAJ`, commit `976ef029d8f53cd15ccd04f93f86b0ea0924e3c7`, URL `https://wedvira-fc7d5ie3l-jivman09-6872.vercel.app`. This is a preview, not production. No preview deployment was found for commit `39a4f1c` at checkpoint.
- Production custom domain `wedvira.com` is verified and redirects to `www.wedvira.com`. Current production deployment remains old commit `032fe7bd839787f31204f22e323b638948a76078`. Vercel production deployment attempts return HTTP 402 `api-deployments-free-per-day` with 24-hour retry window. Do not claim new frontend is live, change DNS, upgrade billing or migrate hosting without owner approval.
- Vercel runtime error query for the previous 24 hours returned no runtime errors.
- Repository audit found no open GitHub issues or pull requests. `main` remains the initial commit; implementation work is on the feature branch. Do not merge or change the production branch without explicit release approval.
- Remaining launch blockers / owner decisions:
  1. Replace the preliminary Privacy and Terms placeholders with legally reviewed policies and the correct legal entity, contact/grievance details, retention and deletion practices.
  2. Enable leaked-password protection after owner review of the Auth setting.
  3. Perform browser-based end-to-end tests for auth, enquiry consent, vendor application/reapplication, portfolio upload, quote, booking, shortlist and budget using isolated synthetic data. The project currently has no Supabase development branch, so do not write synthetic test data into production.
  4. Review and approve metered AI budget before setting `WEDVIRA_ALLOW_METERED_AI=true`; AI Commander remains intentionally paused by default.
  5. Production frontend release remains blocked by Vercel deployment quota. Resolve within the existing Vercel project/team or obtain explicit approval for a compliant hosting migration; do not bypass quotas or alter DNS.
- LeadSetu and NeoDove integrations remain intentionally deprioritized per owner direction; native WEDVIRA intake/CRM is the current path. Do not claim external webhook delivery is working without a real consent-safe event test.
- No production customer records were created, updated or exported in this checkpoint.
