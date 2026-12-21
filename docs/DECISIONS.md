# WEDVIRA Product Decisions

## 2026-12-21 — WedMeGood-level marketplace capability target

**Decision:** WEDVIRA will target the functional breadth of a full Indian wedding marketplace and planning platform comparable in capability to WedMeGood, while retaining original WEDVIRA branding, visual identity, copy, data and implementation. This is a functional benchmark, not a pixel-for-pixel or content clone.

**User goal:** A complete website and installable mobile-first experience that helps couples discover, compare, shortlist and contact wedding professionals, plan and coordinate their wedding, and explore useful inspiration. Vendors need a real business workspace and measurable customer acquisition value.

**Revenue direction:** Explore both vendor subscriptions/advertising and transparent booking commissions, with subscriptions as the predictable recurring-revenue hypothesis and commissions as an additional transaction-revenue hypothesis. Neither is validated until willingness-to-pay, conversion, support costs, payment fees, refunds, fraud and tax implications are tested.

**Build principles:**
- Reuse the existing Next.js, Supabase and PWA foundation; do not restart from scratch.
- Build in evidence-backed stages, beginning with trust, vendor discovery and enquiry/quote reliability.
- Keep public lead intake and authenticated customer booking requests distinct until a consent-safe, auditable bridge is tested.
- Never expose customer contact details to vendors without explicit, recorded consent.
- Never display private customer files as public vendor media.
- Use original WEDVIRA design, content and photography; do not copy WedMeGood protected assets, text or exact UI.
- Keep the PWA first; native app packaging follows product quality and operational readiness.
- No paid service, production database change, Edge Function deployment or DNS cutover without the required approval.

**Alternatives considered:** A thin vendor directory was rejected because it does not satisfy the complete-platform goal. A full rebuild was rejected because existing working infrastructure and backend workflows should be reused. Copying WedMeGood exact design/content was rejected for IP, differentiation and maintainability reasons.

**Consequences:** A parity backlog and phased acceptance criteria are required. Missing capabilities must be explicitly tracked rather than represented as complete. Existing technical/security blockers take priority over decorative features.
