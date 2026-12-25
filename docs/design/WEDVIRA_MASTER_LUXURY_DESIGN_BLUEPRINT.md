# WEDVIRA — Master Luxury Design Blueprint
Status: DESIGN BASELINE (planning artifact; not implementation approval)
Repository: orvelle-weddings/Wedvira
Branch: build/wedvira-platform-foundation
Reference: user-provided luxury wedding platform screenshot
Rule: Preserve every existing feature, route, permission, data flow and business rule. No production deployment, production database writes/migrations, DNS changes, paid services, or secrets.

## 1. Fixed global design direction
- Mood: premium Indian wedding editorial; cinematic, calm, elegant, uncluttered.
- Palette: Midnight Navy #101B31 (navigation/primary), Champagne Gold #C6A66A (accent/fine borders), Warm Ivory #F6F3ED (canvas), White #FFFFFF (cards), Charcoal #33343A (text), muted grey #77736D (secondary).
- Typography: editorial serif for major headings; clean sans-serif for UI/body/data. Use existing bundled fonts if present; otherwise safe fallbacks. No decorative script for functional text.
- Layout: consistent max-width container, generous whitespace, 8px spacing rhythm, restrained 12–18px radius, subtle borders/shadows.
- Imagery: authentic premium Indian wedding photography, cinematic hero crop, consistent art direction and accessible text contrast.
- Shared components: buttons, inputs, selects, date/time controls, status chips, cards, empty/loading/error states, tables, tabs, breadcrumbs, dialogs, toast, mobile navigation.
- Accessibility: visible focus, keyboard operation, labels, contrast, reduced motion, touch targets >=44px.
- Responsive: mobile-first, no horizontal overflow; sidebars become drawer/bottom navigation; tables become cards or controlled scrollers.

## 2. Shared shells
- Public: logo, Discover, Vendors, How it works, Pricing, Enquire CTA, login/account; compact mobile menu.
- Auth: centered branded panel on ivory, reassurance copy, validation and password recovery.
- Customer: workspace title, profile menu, desktop sidebar/mobile drawer or bottom navigation.
- Vendor: identity/verification state, completion progress, Inbox/Bookings/Portfolio navigation.
- Admin: navy sidebar, title/breadcrumbs, role indicator, notifications; ivory content canvas.
- Every page header: title, short explanation, primary action, optional breadcrumb.

## 3. Complete discovered page inventory (28 routes)
### Public discovery and conversion
1. / — Homepage: cinematic wedding hero, clear value proposition, city + service search, event/category discovery, featured verified vendors, how-it-works, trust signals, CTA and editorial footer.
2. /vendors — Directory: category/city/budget filters, sorting, vendor cards, verified state, portfolio preview and enquiry.
3. /vendors/[id] — Vendor detail: cover/portfolio gallery, profile, verification, services, location, actual pricing/reviews only when data exists, enquiry CTA.
4. /how-it-works — Customer/vendor journey, steps, trust and CTA.
5. /pricing — Transparent plans/features; preserve actual pricing/subscription logic; no invented offers.
6. /enquire — Multi-event flow with progress, per-event date/time/city/venue/guests/requirements, budget and consent; preserve save/resume.
### Authentication
7. /login — Login, role-aware routing, recovery link, errors/loading.
8. /signup — Supported customer/vendor signup paths and verification explanation.
9. /forgot-password — Email capture and neutral confirmation.
10. /reset-password — Secure password update and success/error.
### Customer workspace
11. /my-weddings — Overview: wedding progress, event timeline, enquiries, quotes/bookings and next actions.
12. /my-weddings/bookings — Booking list, vendor/event/date, status and authoritative payment state only.
13. /my-weddings/budget — Budget overview and category/event breakdown; preserve calculations and empty states.
14. /my-weddings/quotes — Quote comparison, scope, inclusions, amount, validity/status and customer actions.
15. /my-weddings/shortlist — Saved vendors, compare/remove/enquire.
### Vendor workspace
16. /vendor/join — Vendor acquisition landing and expectations.
17. /vendor/onboarding — Step-based profile, services, location, pricing/availability and progress.
18. /vendor/portfolio — Portfolio grid, manage/upload states, preview and ordering.
19. /vendor/inbox — Lead inbox, filters, lead detail, consent/context and quote CTA.
20. /vendor/bookings — Confirmed/pending bookings, event details, status and next steps.
### Admin workspace
21. /admin — Existing admin landing/redirect; do not change route semantics.
22. /admin/control — Command center, operational metrics, pending work, quick links and recent activity.
23. /admin/leads — Lead queue, filters, ownership/status, detail and permitted assignment/handoff.
24. /admin/vendor-applications — Application review, verification evidence and approve/reject workflow.
25. /admin/notifications — Notification queue/status, retry/error visibility where supported.
### Operations and legal
26. /ai-commander — Existing AI command center; preserve access control/actions, align to admin shell.
27. /privacy — Readable legal layout and section navigation.
28. /terms — Readable legal layout and section navigation.

## 4. Navigation priorities
- Customer: Overview, Enquiries, Shortlist, Quotes, Bookings, Budget, Profile. Show only existing authorized routes.
- Vendor: Profile, Inbox, Bookings, Portfolio, Account. Lead response and quote action prominent.
- Admin: Control Center, Leads, Vendor Applications, Notifications, AI Commander (if authorized).
- Public: Discover, Vendors, How it works, Pricing, Enquire, Login/Signup.

## 5. Reusable component specifications
- Vendor card: cover image, name, category/location, verified marker, factual price/rating only if available, Save and View/Enquire.
- Lead card: event/date/city, guest count, budget band, consent/context indicator and received status; no invented deadlines.
- Quote card: vendor, event scope, amount/currency, inclusions, validity, status and compare action.
- Booking card: event/date/venue, vendor and booking status; payment state only when authoritative.
- Progress card: clear label and percentage only if derived from real completion data.
- Data table: compact desktop table; mobile stacked cards; usable filters.
- Form: sectioned fields, inline validation, saved/resume feedback, explicit consent; never pre-check consent.
- Empty states: explain why empty and one useful next action; no fabricated production records.

## 6. Interaction and content rules
- Keep existing APIs, server actions, database schemas, RLS, auth, role checks, payments and notification logic unchanged during visual work.
- Never fabricate metrics, reviews, prices, booking counts, delivery states or customer data.
- Every visible control must work or be clearly non-interactive; design loading, empty, error, success and disabled states.
- Preserve customer draft privacy and consent-reset behavior; vendor quote authorization and admin access boundaries.
- Use concise, friendly, professional copy and natural Indian wedding terminology.

## 7. Implementation and verification sequence
1. Audit route components, layouts, shared components, middleware and access requirements.
2. Capture authenticated screenshots for all 28 routes at desktop and mobile. Do not weaken deployment protection to obtain access.
3. Finalize tokens and shared shells/components once.
4. Implement public/auth, then customer, vendor, admin, utility and legal pages with the shared system.
5. Compare rendered screenshots against the reference on mobile and desktop.
6. Run existing four CI groups: Database, Edge Functions, Frontend, Dependency Security; add focused interaction/accessibility checks.
7. Report route-by-route evidence, tests, commit and preview URL. Preview only; production untouched.

## 8. Release gates and exclusions
- No production deploy/promote, production DB write/migration, data deletion, DNS edit, paid service, new integration or secret exposure.
- No feature/route removal, permission relaxation or business-rule changes.
- CSS classes or route existence do not prove design completion.
- READY deployment does not prove visual correctness; rendered screenshots are required.
- Missing/inaccessible pages must be marked blocked, not assumed complete.

## 9. Inventory source
Generated from recursive Git tree for branch build/wedvira-platform-foundation at tree SHA dfbc99674c6663357fcb3006dfd01bee78caa2f3. The 28 entries are discovered src/app/**/page.tsx routes. API routes, layouts, shared components and middleware still require separate dependency/access audit.
