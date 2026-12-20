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


## Team and business governance — mandatory for every phase

### Ownership and accountability
- Every project area has one directly responsible owner and a named backup; shared responsibility must not mean nobody is accountable.
- Every task has an outcome, acceptance criteria, due date, dependencies and status in the team's issue/project tracker.
- Team members report blockers early with evidence and a proposed next step; no hiding delays or silently changing scope.
- Founder approval is required for strategy changes, new paid commitments, production access, sensitive-data exports, legal commitments, public claims, refunds outside policy and irreversible actions.

### Hiring and onboarding
- Hire for integrity, communication, learning ability and proven work samples, not promises alone.
- Use a small paid or otherwise lawful trial task with clear evaluation criteria; never request unpaid production work that creates business value.
- Verify identity and references proportionately for roles with financial, customer-data or production access.
- Sign appropriate employment/contractor, confidentiality, IP assignment, data-processing and acceptable-use agreements before granting access; obtain local professional review for applicable law.
- Onboard with role-specific SOPs, security training, product context and a named reviewer.

### Access and security
- Use company-controlled email/accounts and individual identities; enforce MFA wherever available.
- Apply least privilege, separate development/staging/production access, and time-limit elevated access.
- Never share passwords, OTPs, API keys, recovery codes or customer exports in chat or source code.
- Store secrets in approved secret managers/environment settings; rotate credentials after suspected exposure or role exit.
- Require a second reviewer for database migrations, payment/refund changes, auth/RLS changes, production deployments and bulk customer-data operations.
- Keep an access register and review permissions at least quarterly and whenever a role changes.

### Development and release quality
- Work in feature branches; protect the production branch and require pull-request review.
- CI must run lint, type checks, tests and build checks before merge where supported.
- Use staging with realistic but non-sensitive test data; never copy production personal data into development.
- Database changes must be versioned migrations with backup/restore and rollback notes.
- Production releases need a release checklist, named approver, monitoring and a rollback plan.
- No developer may mark a task complete without linking evidence: tests, screenshots, logs or verified behaviour appropriate to the task.

### Customer operations and brand protection
- Maintain approved scripts and policies for enquiries, vendor verification, complaints, cancellations, refunds and escalation.
- Do not promise vendor quality, availability, price, refund or legal outcomes without verification and authority.
- Track complaints and incidents to resolution; protect customer dignity and respond within published service targets.
- Use customer consent and collect only data required for a defined purpose; define retention and deletion rules.

### Finance and procurement
- Maintain a budget register with owner, purpose, free-tier limit, renewal date and cancellation route for every service.
- No employee may start a paid plan, add a card, accept a recurring contract or purchase software without written approval.
- Use company-controlled billing accounts and invoices; reconcile spending monthly.
- Separate maker/checker duties for vendor payouts, refunds and financial adjustments wherever feasible.

### Performance and culture
- Evaluate measurable outcomes: delivery reliability, defect rate, customer satisfaction, response quality, security compliance and collaboration.
- Reward people who surface risks early and document mistakes; prohibit blame culture and concealment.
- Use weekly planning/review and a monthly access, cost, incident and customer-feedback review.
- Resolve disagreements using customer evidence, documented constraints and agreed decision rights—not hierarchy or guesswork.

### Exit and continuity
- On exit or role change, revoke access promptly, rotate shared secrets, recover company devices/assets, transfer work and document open risks.
- Keep at least two authorized maintainers for critical repositories and infrastructure, without sharing personal credentials.
- Keep current runbooks for deploy, rollback, backup/restore, incident response, vendor support and account recovery.
- Store company-owned source, domains, billing, analytics and infrastructure under company-controlled accounts, not an employee's personal account.

### Incident response
- Immediately contain suspected account compromise, data exposure, payment fraud or production outage; preserve logs and evidence.
- Notify the designated owner and founder promptly; do not delete evidence or make public statements without authorization.
- Assess affected users, legal notification duties and recovery steps with qualified advice where required.
- Record root cause, corrective actions, owner and deadline; verify the fix before closing the incident.

### Governance definition of done
No team process is considered operational until its owner, backup, SOP, access model, escalation path and evidence of a successful test are documented.
