# WEDVIRA Master Roadmap

Status: LOCKED — Zero-budget-first, global-first strategy
Last updated: 2026-12-21

## Product vision
WEDVIRA is a Global Wedding Operating System. It should help couples understand and solve wedding-planning problems, coordinate vendors and guests, manage budgets and bookings, and give vendors useful business tools. It must not become only a vendor directory.

## Non-negotiable direction
- Global-ready architecture from day one; launch country by country after validation.
- Research real couple problems before adding product features.
- Free tiers and existing infrastructure first. No paid service without explicit approval.
- Reuse and audit the existing application before rebuilding.
- ChatGPT is a development assistant only, never a runtime dependency or system of record.
- No provider lock-in where a reasonable adapter/abstraction is practical.
- No claim that a vendor is verified unless the verification process has actually completed.
- Protect personal data, consent, security and local legal compliance.

## Phase 1 — Global problem intelligence
Research 20+ countries using primary surveys, public community discussions, reviews and competitor evidence. Record source URL, publisher, publication date, geography, sample/methodology when available, evidence excerpt/summary, problem category, severity, frequency signal and confidence. Clearly label hypotheses separately from verified findings.
Deliverables: evidence-backed problem library, country comparison, competitor gaps, top opportunities, and research limitations.

## Phase 2 — Business model
Validate willingness to pay and economics for vendor SaaS/subscriptions, qualified leads, transparent booking commissions, and premium coordination services. Model payment fees, support, refunds, fraud, taxes and acquisition costs. Do not assume any revenue stream before validation.

## Phase 3 — Product and technical blueprint
Define personas, journeys, screen inventory, permissions, data model, API contracts, event model, integrations, threat model, accessibility, analytics and acceptance tests. Prioritize features by evidence, impact, effort and risk.

## Phase 4 — Core web and installable PWA
Audit existing Next.js application and Supabase project. Reuse sound components. Deliver responsive public site, authentication, couple workspace, vendor workspace, admin controls and installable PWA in staged releases. Keep a deployable rollback point.

## Phase 5 — AI and automation
Implement AI only behind a server-side provider adapter. Keep prompts/versioning and model selection in configuration. Add rate limits, budget caps, logging without sensitive content, fallback responses and a non-AI path for critical workflows. Never expose provider keys in browser code.

## Phase 6 — Booking, payments and trust
Add quote/booking workflows, payment records, terms, cancellation/refund handling, vendor verification, reviews, complaints and support escalation. Use payment providers only after legal, country and fee review.

## Phase 7 — Global readiness
Add locale, currency, timezone, language, country-specific policies, local payment options and data-protection requirements. Roll out country by country based on research and operational readiness.

## Phase 8 — Growth and native Android
Build referrals and partnerships after core value is validated. Start with PWA; package/publish Android when quality, privacy, support and store-policy requirements are met. Google Play registration fee is the approved paid exception. Do not promise Apple publishing as free.

## ChatGPT continuity and independence
- Keep this roadmap and docs/AI_HANDOFF.md in GitHub as durable source of truth.
- Each work session starts by reading roadmap, handoff, current branch, latest commit and open issues.
- End each work session by updating docs/AI_HANDOFF.md with completed work, verified test/deployment status, blockers, next exact task and relevant commit SHA.
- Keep decisions in docs/DECISIONS.md (create when first needed); record date, decision, reason, alternatives and consequences.
- Keep product requirements and architecture in repository, not only chat.
- ChatGPT may change; the repository, code, database and documented decisions remain the source of truth.

## Cost policy
Target $0 additional software spend during research and initial build where feasible. Free tiers have quotas, inactivity limits, commercial-use terms and reliability constraints. Monitor usage and never silently enable paid services. The owner approves any paid upgrade. Google Play registration is the agreed exception.

## Definition of done for each phase
A phase is not complete until its deliverables are committed, relevant tests pass, security/privacy risks are reviewed, limitations are documented, and a rollback or recovery path exists.
