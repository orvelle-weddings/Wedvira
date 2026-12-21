# WEDVIRA Provider Dependency Inventory

Audit date: 2026-12-21
Repository branch: build/wedvira-platform-foundation
Live Supabase project: jijqvteqnjozjdfrzynr

This inventory separates WEDVIRA-owned business records and rules from external services. A provider is replaceable only after its adapter, data export, credentials, and recovery procedure have been tested.

## Current dependency map

| Capability | Current dependency | What WEDVIRA owns | Risk / exit requirement |
|---|---|---|---|
| Web runtime | Vercel for current production | Next.js source, standard Node.js standalone output, Dockerfile | Production remains on Vercel. Docker build and container smoke test are now part of CI; do not claim portability until that job passes and an alternate host restore is tested. |
| Database | Supabase PostgreSQL 17.12 | Business tables, policies, functions, triggers, indexes and schema snapshots | Critical dependency. 42 applied migration records exist but original SQL migration files are missing from Git. A complete encrypted data export and clean restore test remain outstanding. |
| Login / identity | Supabase Auth | Application authorization and organization membership tables | Auth provider is not yet replaceable without a user identity/session migration plan. Do not migrate Auth or alter production login in this audit. |
| File storage | Supabase Storage | Bucket metadata and object references | Storage bytes require separate export from PostgreSQL. Current inventory showed one bucket with zero objects at audit time. Recheck before a migration. |
| Source control | GitHub | Application and Edge Function source, docs, lockfile | GitHub is still the main source host. Independent Git mirror/archive is not yet proven. |
| Lead intake | Supabase Edge Functions; LeadSetu and NeoDove adapters | Canonical lead records, consent flags, idempotency/event records | Provider test events and duplicate replay tests have not yet been verified. Keep manual lead entry/CSV as fallback. |
| AI | OpenRouter free-model pool in wedvira-ai-chat; Gemini or Vercel AI Gateway in AI Commander route | Prompt rules and application workflow | Optional, not a system of record. Free model availability is not guaranteed. Metered Next.js AI route is default-deny in the development branch unless WEDVIRA_ALLOW_METERED_AI=true; this guard is not confirmed on production. |
| Email notifications | Resend API | Notification outbox and message intent/status | External delivery provider. If not configured, messages remain queued/waiting for config; manual admin follow-up remains required. |
| WhatsApp notifications | Meta WhatsApp Cloud API | Consent, notification outbox and delivery state | External channel and account/policy dependency. Keep email/in-app/manual fallback; no claim of provider independence. |
| Digital product payments | Razorpay Edge Functions exist in Supabase | Payment ledger tables and subscription activation routine | Two Razorpay functions are active, but no frontend invocation was found in the inspected application source. They are not approved for WEDVIRA product checkout. Do not wire or enable; Google Play one-time billing is the owner requirement where Play policy applies. |
| Deno module distribution | esm.sh import used by notification worker | Function source | The live worker and its GitHub source backup currently use a floating @2 import, so dependency resolution is not fully reproducible. Pinning is a future release task after a controlled compatibility test; do not deploy a source-only change. |
| Domains / DNS | wedvira.com and subdomains | Domain names, app routes and DNS documentation | Registrar and DNS account ownership/MFA and DNS export still need a separate check. |

## Verified application code changes in this audit

1. The public enquiry page no longer hardcodes the live Supabase project URL. It resolves the Edge Function endpoint from NEXT_PUBLIC_SUPABASE_URL, so the project endpoint can be changed through environment configuration.
2. The portable Docker build now installs from package-lock.json using npm ci, rather than resolving fresh package versions with npm install.
3. CI now builds the Docker image and starts the resulting container, then checks the homepage returns HTTP 200.
4. The notification worker source backup currently matches the live deployed source exactly. It still imports Supabase JS through a floating esm.sh @2 URL; do not claim reproducible dependency resolution until a pinned version passes a controlled compatibility test.
5. The source scan of the current Next.js app routes/components found no frontend reference to the Razorpay order function or a Razorpay checkout SDK. This is a source-code inspection, not a production network trace.

## No-cost policy controls

- Do not enable a paid provider, billing upgrade, usage overage, paid add-on, or auto-renewing trial without explicit owner approval.
- Keep AI, external notifications and payment integrations optional. They must not be required to create/read the canonical lead, vendor, booking, consent or payment ledger records.
- Never use a provider dashboard as the only transaction or customer record.
- Do not create a second Vercel project or paid infrastructure to bypass current quotas.
- When a free provider is unavailable or rate-limited, pause that optional feature or use the manual fallback; do not auto-upgrade.

## Remaining blockers before declaring independence

1. Recover or create a reviewed, complete PostgreSQL migration baseline from a trusted export; do not invent the 42 missing migration SQL files.
2. Create an encrypted full database backup outside Supabase, including roles, schema and data; export Storage objects separately.
3. Restore into an isolated, owner-approved PostgreSQL target and compare data, RLS, functions, triggers, auth behavior and Storage objects.
4. Verify LeadSetu and NeoDove with real provider test events and duplicate replays.
5. Verify a full notification delivery and manual fallback flow.
6. Test Docker image deployment on an alternate owner-controlled runtime without introducing an unapproved paid service.
7. Establish an independent Git mirror/archive and test cloning from it.

**Status:** WEDVIRA has a stronger source/deployment portability path, but it is not yet provider-independent. The live Supabase database and Supabase Auth remain the largest operational dependencies.


## Live Supabase security and performance lint (2026-12-21)

A read-only live project audit was run after the CI verification:

- Project status: ACTIVE_HEALTHY; PostgreSQL 17.12; region ap-south-1.
- Security/performance/health checks completed.
- Nine tables have RLS enabled with no table policies. A direct privilege check confirmed that neither anon nor authenticated has SELECT or INSERT on these tables. The four `ai_ops` tables checked also deny those roles; the five public operational tables grant SELECT/INSERT to service_role only. This is an intentional deny-by-default posture unless an application use case proves otherwise; do not add broad policies to silence the linter.
- Supabase Auth reports leaked-password protection disabled. Current product login is passwordless Magic Link; if password login is introduced, enable and test this control before launch.
- Seven unindexed foreign-key findings are in internal `ai_ops` tables. These are performance recommendations, not evidence of public data exposure. Review query patterns and add indexes only in a separately reviewed migration; no production DDL was applied during this audit.
- The linter also reports unused indexes. Do not drop them based only on low/zero usage during an early-stage workload; re-evaluate after representative production traffic.

This audit was read-only. No production schema, policies, Auth settings, data, or provider configuration were changed.


## Lead webhook adapter review (2026-12-21)

Read-only source and live-state review of `lead-source-webhook`:

- LeadSetu requests are checked using HMAC-SHA256 over the raw request body and the `x-leadsetu-signature: sha256=<hex>` header. The configured `LEADSETU_WEBHOOK_SECRET` is required; absence fails closed with HTTP 503.
- NeoDove requests are authenticated by SHA-256 hashing `x-wedvira-key` and matching an active integration token hash. The raw token is not stored by the function.
- Both flows require a stable external event/lead ID, validate core name/phone fields, and require explicit `consent_to_contact=true` before lead creation.
- The database has a unique index on `(integration_id, external_event_id)`, supporting duplicate-event detection per integration.
- Live database check still shows both integrations active but no received events, no processed events, and null `last_received_at`. Therefore authentication, payload mapping, consent behavior, duplicate replay and real vendor delivery remain unproven in production.
- A real provider test should use a synthetic lead and explicit test consent, then replay the exact same event ID. Verify one canonical lead only, duplicate response, event status, and integration timestamp. Do not use real customer personal data for initial tests.

No webhook, database or provider settings were changed during this review.

- The live `lead_pipeline_summary` view has `security_invoker=true`; direct SELECT is not granted to anon/authenticated and is granted to service_role.
- A read-only privilege check found 16 application `SECURITY DEFINER` functions with EXECUTE denied to anon and authenticated. The founder provisioning function remains a separate sensitive recovery-export gap; this privilege result does not replace a controlled backup of its definition.


## Official provider documentation cross-check (2026-12-21)

### LeadSetu

- Official developer docs describe webhook bodies as `{ id, event, at, data }` and the signature header as `X-LeadSetu-Signature: sha256=HMAC_SHA256(secret, raw body)`. The current Edge Function's raw-body HMAC check and `lead.created` event gate match that contract.
- The same docs' CRM/Zapier example refers to `data.lead.title`, `data.lead.email`, and `data.lead.phone`. A development-branch fix now adds `title` as the final name fallback in a pure helper with Deno contract tests. It is not deployed to production; the live webhook remains unchanged until the new tests pass and a separate deployment is approved.
- WEDVIRA also requires an explicit `consent_to_contact=true` or `wedvira_contact_consent=true`. The public LeadSetu webhook docs do not establish that either field is included by default. Do not weaken the consent requirement. Configure a documented/custom consent field or an upstream consent gate and test it before enabling the event.
- Provider reference: https://leadsetu.io/developers

### NeoDove

- Official webhook docs confirm outgoing webhook events and allow configuring a destination URL. Workflow webhook docs explicitly describe selecting headers and JSON payload format, so a custom `x-wedvira-key` header is supported by the documented workflow-send-webhook feature.
- The docs do not specify a universal outgoing payload field contract. Configure custom JSON fields to match WEDVIRA's expected `name`, `mobile` (or `phone`), `email`, stable event/lead ID, and explicit consent flag. Add the `x-wedvira-key` header with the integration token configured in WEDVIRA.
- Do not confuse NeoDove's separate inbound Custom Integration endpoint with WEDVIRA's outgoing webhook receiver.
- Provider references: https://docs.neodove.com/admin-portal/integrations/webhook and https://docs.neodove.com/admin-portal/workflows/workflow-send-webhook-functionality

### Required pre-production acceptance test

Use synthetic data only. For each provider:
1. Send a valid event with explicit contact consent and a stable unique event ID.
2. Confirm exactly one WEDVIRA lead and one processed event are created.
3. Replay the exact same event ID and confirm the response reports duplicate without creating another lead.
4. Send an invalid signature/token and confirm rejection.
5. Send an event without explicit consent and confirm rejection with no lead created.
6. Confirm the integration's `last_received_at` updates only after a successful accepted event.

These are readiness criteria, not provider tests already completed. The proposed LeadSetu mapping change is branch-only; production source parity for this one function is intentionally marked pending deployment. No provider credentials were retrieved or changed, and no live webhook was sent during this review.

## Follow-up verification (2026-12-21)

- GitHub Actions run 142 for commit `c47b9513b8993e9806b76fa7aea8e6c34f85b1de` completed with conclusion `success`: Deno consent/webhook contract tests, TypeScript check, Next.js production build, portable Docker image build, and Docker HTTP 200 runtime smoke test all passed. This verifies the development branch build only; it does not deploy or validate production.
- A fresh read-only live database check still shows `leadsetu` and `neodove` integrations marked active, but both have `last_received_at = NULL`, zero received events, zero processed events, and zero failed events. Active configuration is not proof of working delivery.
- GitHub repository review found no open pull requests or open issues at the time of this check.
- No production deployment, database mutation, provider test event, credential change, or paid action was performed.
- Remaining immediate owner-dependent steps are: (1) configure provider-side synthetic test payloads and secrets in their respective dashboards without sharing secrets in chat; (2) run a full encrypted database export from a trusted local machine and perform an isolated restore test; (3) approve a controlled production deployment only after the acceptance checks are satisfied.
