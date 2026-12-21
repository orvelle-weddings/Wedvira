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
4. CI type-checks the notification worker after its Supabase JS remote import was pinned to 2.120.1.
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
