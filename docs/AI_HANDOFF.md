# WEDVIRA AI / ChatGPT Handoff

Purpose: Ensure WEDVIRA development can continue with any ChatGPT conversation, model, developer or tool. This file and the repository are the durable source of truth.

## Fixed direction
Read docs/WEDVIRA_MASTER_ROADMAP.md first. Do not change the zero-budget-first, global-first strategy without an explicit, informed owner decision. ChatGPT is not a production dependency.

## Repository baseline
- Repository: orvelle-weddings/Wedvira
- Active implementation branch: build/wedvira-platform-foundation
- Do not assume main contains the current implementation.
- Stack observed in current project: Next.js 15.5.9, React 19.1, Supabase, PWA assets.
- Existing routes observed include public home, vendors, enquiry, login, vendor join/onboarding, my-weddings and AI commander.
- Existing Supabase project and edge functions are documented in the team's private operational context; never place secrets, API keys, access tokens or personal data in this file.
- Recent SEO commits known at handoff time:
  - e35ea0188dee79d22148fc375808dd76a6a42170 (layout metadata)
  - 53ca3b62fd637ef94380cfb5e49f67964a4701d9 (robots)
  - 46277ee9553e462019174423c1f50dad2aff92da (sitemap)
  - bea90adb69cac668acd4dc159d52f71c193eb0ec (llms.txt; CI passed in workflow run 50673183534)
- Production deployment must not be claimed unless verified. Previous Vercel free-plan quota failure was observed; evaluate compliant free commercial hosting options before migration. Do not disable SSO/protection or change production settings without approval.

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
- Update this file with the exact current state, files changed, commit SHA, tests and results, deployment status, blockers, and next task.
- Never write "done" unless the change was verified.
- Do not claim background work continues after the session.

## Current status at creation
- Roadmap is documented; this handoff file is newly added.
- No application code or database changes are made by this documentation commit.
- Next priority: Phase 1 global couple-problem research and evidence ledger, before speculative feature development.
