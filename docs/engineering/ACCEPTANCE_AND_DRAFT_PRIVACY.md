# WEDVIRA engineering acceptance policy

## Completion evidence
Every task must record: scope, acceptance criteria, changed source files, automated test evidence, exact commit SHA, CI run URL, preview URL and PASS / FAIL / NOT VERIFIED status. A task is not complete when any required criterion is unverified.

## Required CI jobs
The workflow must retain four required jobs:
1. Database: isolated migrations, schema and RLS assertions.
2. Edge Functions: Deno type-check, authorization and consent tests.
3. Frontend: TypeScript, production build, route and PWA smoke tests.
4. Dependency security: npm audit vulnerability check.

A commit is CI GREEN only when all four jobs for that exact SHA conclude success.

## Customer enquiry drafts
- Only authenticated customers may create and manage drafts.
- RLS must restrict SELECT / INSERT / UPDATE / DELETE to the owning auth.uid().
- Anonymous users and vendors receive no draft table grants or policies.
- Drafts are not vendor-visible and are never shared as lead handoffs.
- Admin draft access is not exposed in this release. Any future admin access requires a role-checked server-side endpoint and an audit record.
- Validate payload size and JSON shape server-side; do not store authentication secrets or payment data.
- Draft persistence is separate from final enquiry submission and does not imply contact or vendor-sharing consent.

## Release safety
No production migrations, production deployments, DNS changes, purchases or real customer/vendor communications without explicit approval.
