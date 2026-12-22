# WEDVIRA engineering acceptance policy

## Completion evidence
Every task must record: scope, acceptance criteria, changed source files, automated test evidence, exact commit SHA, CI run URL, preview URL and PASS / FAIL / NOT VERIFIED status. A task is not complete when any required criterion is unverified.

## Explicit Definition of Complete (Definition of Done)

A task, feature or release may be marked **COMPLETE** only when every applicable item below is evidenced. If one required item is missing, the status must remain **IN PROGRESS** or **NOT VERIFIED**; a known unmet criterion is **FAIL**.

1. **Scope and acceptance:** The intended user outcome, in-scope behaviour, exclusions and measurable acceptance criteria are written before implementation.
2. **Implementation:** All in-scope behaviour is implemented in the development branch; no placeholder, mock-only or dead-end path is represented as production functionality. Existing supported behaviour remains backward-compatible or any breaking change is explicitly approved.
3. **Validation and errors:** Client and server validation cover valid, invalid, boundary and malformed input. Loading, empty, success and failure states are handled clearly.
4. **Security and privacy:** Authentication, role authorization, RLS, consent, data minimization and secret handling are verified for the affected paths. Negative tests prove unauthorized access is denied. No customer data is exposed to an unintended role.
5. **Automated tests:** Relevant unit, integration, database/RLS and route tests are added or updated. Tests exercise both success and failure cases, including relevant boundaries. A manual source inspection alone is not test evidence.
6. **Build and CI:** TypeScript, production build, route/PWA checks, database tests, Edge Function tests and dependency audit pass where applicable. The four required CI jobs must all pass for the exact commit SHA before that commit is called CI GREEN.
7. **Preview verification:** The existing Vercel preview is READY, its deployed commit SHA matches the candidate SHA, and the affected customer/admin/vendor journeys are exercised in preview using safe test data. If preview verification is not possible, release status remains NOT VERIFIED.
8. **Evidence and handover:** The report includes changed file paths, test commands/results, direct GitHub commit and CI links, preview URL and deployed SHA, known defects, and any remaining limitations.

### Required status meanings

- **PASS:** The criterion was executed and its expected result was observed, with a link or reproducible evidence.
- **FAIL:** The criterion was executed and an actual defect or unmet expected result was observed. State the defect and owner/fix.
- **NOT VERIFIED:** The check was not run, could not be run, or evidence is unavailable. Never treat this as PASS.
- **IN PROGRESS:** Implementation or verification is still underway.
- **COMPLETE:** Every applicable acceptance criterion is PASS, no blocking defect remains, and the evidence above is recorded.
- **LAUNCH-READY:** All release-critical customer, admin and vendor journeys pass in the exact-SHA preview; all four CI jobs pass; security/privacy checks pass; and required production approvals are separately obtained. A green CI alone is not launch-ready.

### Mandatory completion report

For each task, publish:
- Task and acceptance criteria.
- Status for each criterion: PASS / FAIL / NOT VERIFIED.
- Changed source files and exact commit SHA.
- Automated tests run and their results.
- Exact CI run link and all four job conclusions.
- Preview URL, READY state and deployed SHA, or a clear reason it is unavailable.
- Defects, mitigations and remaining work.
- Explicit statement of whether the task is COMPLETE and why.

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
