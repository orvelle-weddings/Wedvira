# WEDVIRA AI / ChatGPT Handoff

Purpose: Ensure WEDVIRA development can continue with any ChatGPT conversation, model, developer or tool. This file and the repository are the durable source of truth.

## Fixed direction
Read docs/WEDVIRA_MASTER_ROADMAP.md first. Do not change the zero-budget-first, global-first strategy without an explicit, informed owner decision. ChatGPT is not a production dependency.

## Repository baseline
- Repository: orvelle-weddings/Wedvira
- Active implementation branch: build/wedvira-platform-foundation
- Latest branch head checked 2026-12-21: 8d861f7f0325b662c17e6a215f22d65825aa6879.
- Do not assume main contains the current implementation.
- Stack observed: Next.js 15.5.9, React 19.1, TypeScript 5.8, Supabase SSR/client libraries.
- Existing App Router areas observed: public home, vendors, enquiry, login, auth callback, vendor join/onboarding, my-weddings, AI commander, privacy and terms.
- Existing API route tree observed: src/app/api/ai-commander only. This does not prove that other business workflows are absent; Supabase Edge Functions may implement them.
- Existing Supabase project and edge functions are documented in private operational context; never place secrets, API keys, access tokens or personal data in this file.
- PWA assets observed: public/manifest.webmanifest, public/sw.js, public/offline.html, public/icons and src/components/InstallPrompt.tsx.
- Recent SEO commits known:
  - e35ea0188dee79d22148fc375808dd76a6a42170 (layout metadata)
  - 53ca3b62fd637ef94380cfb5e49f67964a4701d9 (robots)
  - 46277ee9553e462019174423c1f50dad2aff92da (sitemap)
  - bea90adb69cac668acd4dc159d52f71c193eb0ec (llms.txt; CI passed in workflow run 50673183534)
- CI workflow .github/workflows/wedvira-ci.yml runs TypeScript check and Next production build on the implementation branch. It does not currently run lint or a test suite. Current latest CI state was not verified in this audit.
- package.json currently declares lint as `next lint`; verify compatibility and wire lint into CI before relying on it.
- Production deployment must not be claimed unless verified. Previous Vercel free-plan quota failure was observed; evaluate compliant free commercial hosting options before migration. Do not disable SSO/protection or change production settings without approval.

## 2026-12-21 audit snapshot
- Read the active branch package.json, README, master roadmap, this handoff, Next config, App Router directory, API directory, lib directory, PWA files and CI workflow.
- Confirmed the branch head is 8d861f7f0325b662c17e6a215f22d65825aa6879; the latest commit only updates governance documentation.
- Confirmed the codebase is an existing Next.js + Supabase + PWA application; do not rebuild it.
- Confirmed the app has customer/vendor-facing route areas and one visible Next.js API route area (AI commander). Verify Supabase Edge Functions and database behaviour separately before drawing conclusions about end-to-end workflows.
- No application code, database, deployment settings or secrets were changed in this audit.
- Live route behaviour, authentication, lead ingestion, quote/booking transitions, RLS policies, current CI run, production URL and deployment status remain unverified in this audit.
- Immediate next technical task: inspect the actual page and API implementations plus Supabase schema/RLS/Edge Functions, then run available CI/build checks and test one complete enquiry-to-vendor-response flow with non-sensitive test data. Record each result and blocker with evidence before making changes.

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
- No application code or database changes were made in the 2026-12-21 audit session.
- Next priority: complete the implementation + Supabase audit and validate the core enquiry-to-booking workflow before feature expansion.
