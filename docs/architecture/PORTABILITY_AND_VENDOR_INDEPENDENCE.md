# WEDVIRA Architecture Decision: Portability and Vendor Independence

Status: Accepted baseline
Owner: WEDVIRA
Date: 2026-12-21

## Non-negotiable principle

WEDVIRA must own its source code, customer/vendor data, business rules, identifiers, domain, and operational documentation. No external SaaS may become the only place where critical business data or workflows exist.

Absolute zero-dependency operation is not realistic for a public internet product. The engineering requirement is **replaceable dependencies, portable data, and tested recovery**, not pretending infrastructure providers do not exist.

## System-of-record boundaries

- Git repository: canonical source code and versioned infrastructure/configuration. Keep an independent mirror/export outside the primary Git host.
- PostgreSQL: canonical business records. Use standard PostgreSQL schemas, SQL migrations, constraints, and documented backup/restore procedures.
- Object storage: canonical file bytes in an S3-compatible interface; maintain metadata and checksums in PostgreSQL. Avoid provider-specific URL formats in business records.
- Domain and DNS: register the domain in an account controlled by WEDVIRA, enable registrar lock and MFA, and retain DNS zone exports.
- Business logic: implement in WEDVIRA-owned application/API code. Do not make Zapier/n8n/Make workflows, CRM automations, or vendor-specific no-code flows the only implementation of critical rules.

## Current provider choices and exit strategy

| Area | Current choice | Portability rule / exit plan |
|---|---|---|
| Web hosting | Vercel | Keep the app standard Next.js/Node-compatible. Avoid Vercel-only runtime features for core business logic. Keep deployment scripts and environment-variable inventory in Git. Maintain a documented alternate Node/container deployment target. |
| Database and API | Supabase (Postgres + Edge Functions + Auth) | Postgres is the system of record. Keep schema in SQL migrations. Keep Edge Functions portable Deno/HTTP handlers. Maintain scheduled encrypted logical backups and a tested restore to a clean PostgreSQL instance. Abstract Auth behind app-owned session/user interfaces; keep user identity mapping in our database. |
| Source control | GitHub | GitHub is a host, not the only copy. Keep local/independent Git mirror and periodic repository archive. |
| Lead providers | LeadSetu, NeoDove | Direct HTTPS webhooks into WEDVIRA-owned API. Normalize provider payloads in adapters. Store provider event ID and original safe metadata; never store secrets in Git. Manual CSV import remains a fallback. |
| Payments | Payment gateway(s), currently Razorpay integration planned/implemented | Use a provider adapter and WEDVIRA payment ledger. Store our own order/payment IDs, gateway references, status history, and signed webhook audit. Never treat gateway dashboard as the only transaction record. Keep manual reconciliation/export. Gateway switching still requires customer re-authorization/token migration where legally/provider-permitted. |
| Messaging | WhatsApp Business / Meta (planned) | Messaging is an external channel, not the source of truth. Store templates, consent, message intents and delivery states in WEDVIRA. Keep email/SMS/in-app/manual follow-up fallbacks. WhatsApp policy, template approval and account access remain external dependencies. |
| Maps/geocoding | External map provider when enabled | Store canonical addresses and coordinates, not only provider place IDs. Provide manual location entry and a provider adapter. |
| AI/model APIs | Optional | AI must never own booking, pricing, payment, consent, or vendor eligibility decisions. Keep deterministic rules and manual workflows available if model APIs fail or prices change. |
| Email/SMS/OTP | Provider adapter | Keep delivery events and user contact data in WEDVIRA. Support provider replacement; login and critical notifications need a documented recovery route. |

## Required engineering controls

1. **Portable database**
   - Every schema change is a reviewed SQL migration committed to Git.
   - Avoid proprietary database features unless wrapped and documented.
   - Use stable WEDVIRA-generated IDs; do not use external provider IDs as primary keys.
   - Keep RLS and authorization rules documented and tested.

2. **Backups and disaster recovery**
   - Automated encrypted database backups on a schedule.
   - Independent copy outside the primary database provider/account.
   - Object storage backup with checksums and a restore manifest.
   - Define recovery point objective (RPO) and recovery time objective (RTO) before public scale.
   - Perform a restore drill at least quarterly; a backup that has never been restored is unproven.
   - Never export secrets into source control or plain-text backup bundles.

3. **Provider adapters**
   - One internal interface per external capability: lead source, payment, messaging, maps, storage, email.
   - Provider-specific payloads and signature checks live only in adapters.
   - Normalize into WEDVIRA-owned event and domain models.
   - Add idempotency keys, retries with bounded backoff, dead-letter visibility, and replay tooling.

4. **Operational continuity**
   - Keep a manual admin route for lead entry, booking updates, payment reconciliation, and customer communication.
   - Maintain a runbook for domain, DNS, hosting, database restore, credential rotation, and provider outage.
   - MFA and at least two trusted account administrators for critical infrastructure accounts.
   - Keep environment variable names and ownership documented; secret values live only in a secret manager.

5. **Avoid premature self-hosting**
   - Do not move production from managed Supabase/Vercel just to claim independence.
   - First make the app portable, add independent backups, and prove restore/deploy to an alternate environment.
   - Self-host only when scale, cost, compliance, or operational capability justifies the on-call burden.

## Current known risks / next actions

- LeadSetu and NeoDove are configured in the WEDVIRA integration registry, but neither has delivered a successful real test event yet. Do not mark integrations production-verified until real events and duplicate replay tests pass.
- LeadSetu direct HMAC verification has been added to the WEDVIRA webhook. The matching shared signing secret must be configured in Supabase Edge Function secrets before provider tests.
- NeoDove direct webhook should send the WEDVIRA integration key in the configured custom header. Verify actual account supports and sends the header.
- Vercel Hobby deployment quota previously blocked production deployment. Keep deployment provider replaceable; do not create another account/project to evade quotas.
- The current Supabase project is the live database. Establish an independent backup and perform a restore drill before major customer acquisition.
- Audit every existing Supabase Edge Function for portable dependencies and every schema migration for source-control parity.

## Definition of done for vendor independence

WEDVIRA is not considered portable until a team member can:
1. Clone the source from the independent Git mirror.
2. Provision a clean compatible runtime and PostgreSQL database.
3. Apply all committed migrations and seed required non-secret configuration.
4. Restore a verified encrypted backup and object assets.
5. Deploy the application and API without relying on provider-specific business workflows.
6. Run smoke tests for login, lead intake, vendor discovery, booking, payments (sandbox), notifications, and admin operations.
7. Switch at least one provider adapter in a staging environment without changing core business tables or business rules.


## Commercial cost policy (owner-approved constraint)

WEDVIRA must not introduce recurring third-party software or platform payments by default. The intended product monetization model is a one-time purchase/payment through Google Play where applicable; do not introduce paid SaaS subscriptions, paid automation platforms, paid CRM plans, or metered API services as mandatory dependencies.

- Default to free/open-source/self-managed capabilities already available in the current stack.
- Before adding any provider, SDK, integration, hosting feature, database add-on, storage tier, API, or automation service, record whether it can create a recurring, usage-based, overage, or renewal charge.
- Do not enable paid plans, paid add-ons, billing upgrades, trials that auto-convert, or usage-based services without the owner's explicit approval.
- Set provider quotas, rate limits, budget alerts, and hard usage caps wherever the provider supports them. If hard caps are unavailable, keep the feature disabled until an owner-approved control exists.
- Every optional paid capability must have a free/manual fallback and must not block core enquiry, vendor, booking, or admin workflows.
- Never assume a free tier is permanently free or unlimited. Re-check its current limits before relying on it at scale.
- Google Play one-time purchase is a payment model for the app/product; it does not pay for hosting, databases, domains, messaging, maps, or other infrastructure. Keep those costs at zero where possible and disclose unavoidable renewals (such as the existing domain) separately.
- No new recurring cost is acceptable without explicit owner approval. If a provider's free limit is reached, degrade gracefully, pause the optional integration, or use the manual fallback rather than silently upgrading.

This policy does not claim that a public internet service can run forever with absolutely no infrastructure cost. It prevents unapproved recurring charges and prevents a paid provider from becoming mandatory to operate WEDVIRA.


## Verified repository audit — 2026-12-21

Read-only inspection of branch `build/wedvira-platform-foundation` and the live Supabase project found:

- Live Supabase migration history contains **42 applied migrations**.
- The repository currently contains **no `supabase/migrations/` directory or SQL migration files**; `supabase/` contains Edge Functions only.
- Therefore a clean-database rebuild from Git is **not yet possible**. Do not claim database portability or attempt a restore until the exact migration SQL has been recovered, reviewed, committed, and tested.
- The root repository currently has no npm lockfile. CI uses `npm install`, so dependency resolution is not fully reproducible. Add and commit a lockfile, then use `npm ci` in CI after verifying the dependency tree.
- The app's AI Commander supports metered Gemini and Vercel AI Gateway calls. A default-deny code guard was added in commit `5703730d2dd8dd8bdd1da585feff14aa45e01186`: metered AI requests now return 503 unless the owner explicitly sets `WEDVIRA_ALLOW_METERED_AI=true`. Do not set this flag without an approved budget.
- The Vercel AI Gateway usage query for the last seven days returned no rows; this is not evidence about direct Gemini API billing.
- No live database schema was changed during this audit.

### Required safe recovery sequence

1. Recover the exact SQL for all 42 applied migrations from the original source/control history or an authorized schema export. Migration names alone are not sufficient.
2. Compare each migration against the live schema; do not fabricate SQL from migration names or apply reconstructed migrations to production.
3. Commit the reviewed migration set to Git and verify ordering/checksums.
4. Generate a reproducible dependency lockfile and change CI to `npm ci`.
5. Only then perform a restore drill against a clean, non-production PostgreSQL target with explicit cost approval if the target incurs charges.


## Portability work added — 2026-12-21

- Captured a structure-only live database snapshot at `docs/database/LIVE_SCHEMA_SNAPSHOT_2026-12-21.json`: 31 public tables, 47 RLS policies, indexes, constraints, one view, and extension inventory. No customer/payment rows were exported.
- Captured 16 public function definitions and 5 public table triggers at `docs/database/LIVE_ROUTINES_AND_TRIGGERS_2026-12-21.json`. One founder-provisioning function was intentionally excluded from the export because it contains hard-coded founder account/contact details; it must be reviewed and redacted through controlled source before it is made portable.
- Added `output: "standalone"` to Next.js configuration and committed a standard Node 22 multi-stage `Dockerfile` plus `.dockerignore`. This is an alternate runtime path only; production was not redeployed or modified.
- Added `docs/DEPLOY_PORTABLE_NODE.md` with build/run instructions, smoke tests, and limitations.
- GitHub Actions run #86 for the portable deployment changes was observed as pending/queued at the time of this note. Do not claim the build passed until the run concludes successfully.
- The repository still lacks a lockfile and the original ordered 42 SQL migrations. The schema/routine snapshots are recovery evidence, not a replacement for the original migrations or a clean restore drill.


## Owner payment constraint — Google Play only for WEDVIRA's own digital product

- WEDVIRA must not incur unapproved recurring software/platform subscriptions, paid automation plans, paid CRM plans, paid AI usage, or metered infrastructure add-ons.
- For eligible Android-distributed digital app purchases, use Google Play one-time products where Google Play policy requires/permits that billing route. Do not assume Play Billing covers hosting, databases, domains, messaging, or other infrastructure.
- The existing Razorpay Edge Functions (`razorpay-create-order` and `razorpay-webhook`) are present in the live Supabase project. Their presence does not mean they are approved for WEDVIRA's own digital-product checkout. Do not wire or activate a new customer/vendor subscription checkout through them without the owner's explicit approval and a platform-policy review.
- Any payment gateway used later for third-party wedding bookings may carry transaction fees; treat these as a separate business cost, disclose them before enabling, and obtain owner approval.
- Never silently convert a free service to paid, enable a trial that auto-renews, or let a provider overage trigger an automatic upgrade.
