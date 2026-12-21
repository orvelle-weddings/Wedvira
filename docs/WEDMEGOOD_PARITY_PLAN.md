# WEDVIRA Marketplace Parity Plan

**Benchmark:** WedMeGood's publicly visible product capabilities, not its protected design, text, imagery or brand assets.
**Product:** Original WEDVIRA wedding marketplace and planning workspace.
**Status:** Planning and repository audit; not a claim of feature completion.

## Product outcome
A couple should be able to discover relevant wedding professionals, inspect credible profiles and portfolios, compare options, shortlist and contact vendors, manage wedding tasks and budget, and keep conversations and decisions organized. A vendor should be able to maintain a trustworthy profile, showcase work, receive qualified enquiries, respond with quotes, and understand the value of their WEDVIRA presence.

## Current verified foundation
- Next.js 15 / React 19 application with Supabase authentication and database client.
- Public homepage, vendor directory, vendor profile route, enquiry form and vendor registration/onboarding.
- Customer wedding project and starter checklist.
- Admin lead CRM and vendor application review routes.
- Backend foundations for customer requests, vendor quote submission, quote acceptance, bookings, notifications, lead intake, vendor matching and subscription/payment operations.
- Installable PWA assets and portable Docker build.
- GitHub CI includes Deno consent tests, TypeScript, Next production build and Docker runtime smoke test.

## Verified gaps from repository and read-only live schema audit
1. Vendor directory cards currently use a letter monogram rather than portfolio imagery.
2. Vendor profile page does not render a photo/video portfolio, despite a portfolio_assets table.
3. No customer review/ratings table or review submission/display workflow was found in the inspected live public schema.
4. No persistent customer saved-vendor/shortlist table was found in the inspected live public schema.
5. Current Storage bucket inventory contains only a private wedding-cloud bucket. Its object policies restrict access to the authenticated owner's folder; it is not an appropriate public vendor portfolio bucket.
6. Customer planner currently has project basics and six starter checklist tasks; a complete wedding budget manager, countdown, shared collaboration, inspiration board and couple/vendor inbox UI are not yet present in the inspected route tree.
7. Public editorial surfaces such as photo inspiration, real weddings and wedding planning guides are not yet present as first-class app routes.
8. Vendor-facing workspace needs complete profile/portfolio management, enquiry inbox, quote follow-up and subscription/analytics experience.
9. A known backend mismatch remains: public assisted leads use lead_inquiries / lead_vendor_matches; authenticated quote/booking uses enquiries / enquiry_vendor_matches. Preserve the separation until an audited, consent-safe conversion bridge is designed and tested.
10. Production lead-source webhook delivery has not been proven; active LeadSetu/NeoDove integration rows alone do not prove receipt.

## Delivery phases and acceptance criteria

### Phase A — Trustworthy discovery (first priority)
- Expand the category taxonomy to match real wedding buying journeys: venues, photography, films/content creators, planners, decor, catering, makeup, mehendi, music/entertainment, bridal/groom wear, jewellery, invitations, gifts, pandits and destination services.
- Add usable city/category/budget filters, sort and clear empty/error states.
- Implement vendor portfolio storage with a dedicated bucket and policies: public read only for published + verified assets; authenticated writes limited to authorized vendor organization roles; file type/size validation; moderation and removal path.
- Render optimized responsive galleries on directory cards and vendor profiles.
- Add real vendor service packages, starting prices/ranges, service areas and availability request flow.
- Acceptance: anonymous visitor can find a vendor by city/category, view an approved portfolio and submit an enquiry; unpublished/unverified media is never public.

### Phase B — Shortlist, reviews and trust
- Add persistent couple shortlists tied to authenticated user and wedding project; include save/unsave, view all and remove.
- Add post-completed-booking reviews with one review per eligible booking, moderation/reporting and verified-booking marker.
- Add ratings only after real reviews exist; never fabricate ratings or review counts.
- Acceptance: shortlist persists across devices; review submission requires an eligible completed booking; public display respects moderation.

### Phase C — Couple wedding planner
- Upgrade wedding project dashboard with budget categories and planned/actual amounts, payment milestones, vendor booking status, countdown and task due dates.
- Support multiple wedding events/functions, guest planning and notes.
- Add inspiration boards to save portfolio images and planning ideas.
- Add household/partner collaboration with explicit invitations and role-scoped permissions.
- Acceptance: couple can coordinate core wedding tasks and budget from one private workspace without exposing private data.

### Phase D — Communication and booking
- Build a couple inbox for enquiries, vendor replies, quote versions, notifications and booking status.
- Build vendor inbox for assigned, consent-authorized enquiries; quote creation, follow-up and availability responses.
- Complete booking lifecycle, payment records, cancellation/refund policy and support escalation.
- Keep public CRM leads separate until admin conversion independently rechecks consent, creates owned records idempotently and writes an audit trail.
- Acceptance: synthetic end-to-end tests cover consent false/true, cross-organization access, duplicate requests, quote expiry, acceptance, payment webhook idempotency and booking state transitions.

### Phase E — Inspiration and organic discovery
- Add original WEDVIRA inspiration galleries, real wedding stories with couple/vendor permissions, planning guides and category/city landing pages.
- Add search metadata, structured data, canonical URLs, sitemap coverage and accessible media descriptions.
- Use licensed or user-authorized imagery only.
- Acceptance: each editorial asset has source/permission metadata; routes are crawlable and do not use scraped copyrighted content.

### Phase F — Vendor growth and monetization
- Complete vendor workspace: profile, portfolio, services/packages, lead inbox, response metrics, subscription plan, billing history and support.
- Introduce transparent subscription tiers and optional sponsored placements with clear labeling.
- Test commission-based booking revenue as an additional model; disclose fees, tax, refunds and payout rules before charging.
- Acceptance: vendors can understand exactly what a paid tier buys; billing state is server-authoritative; no paid plan starts without explicit checkout and successful verified payment.

### Phase G — Scale and mobile
- Improve PWA install, offline fallback, push notification consent, accessibility, performance and analytics privacy.
- Validate operational support, backup/restore, incident response and country-specific legal requirements.
- Package native Android only after core journeys and store policies are ready.

## Critical technical gates before expansion
- CI must pass for every source change.
- Recover/establish a complete versioned database migration baseline; current repository has no checked-in SQL migration history and the live project reports 42 applied migrations. A clean restore is not proven.
- Keep production DB and Edge Functions unchanged until a specific production deployment is explicitly approved.
- Resolve the lead CRM vs customer quote pipeline boundary with a tested conversion design.
- Verify webhook receipt with real provider test events before marking LeadSetu/NeoDove integration operational.
- Verify legal pages, business identity, privacy, consent, retention, moderation, review policy and cancellation/refund terms before public launch.
- Maintain rollback and recovery evidence for each release.

## Immediate next engineering sequence
1. Verify the newest CI run and keep the branch green.
2. Correct any code/CI issues found.
3. Implement a dedicated public vendor portfolio bucket + RLS + upload workflow as a reviewed, versioned change; do not repurpose the private wedding-cloud bucket.
4. Add persistent shortlist data model and UI after reviewing ownership/RLS requirements.
5. Build the vendor inbox / quote workflow on the existing authenticated enquiries pipeline.
6. Add couple budget and collaboration features.
7. Add inspiration/editorial content with original/licensed assets.
