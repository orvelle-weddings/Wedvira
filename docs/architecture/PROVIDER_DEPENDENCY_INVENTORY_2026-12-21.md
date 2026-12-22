# WEDVIRA Provider Dependency Inventory

## Lead intake

WEDVIRA uses its native website enquiry forms, Supabase lead intake, Admin CRM, assignment workflow and consent-aware vendor handoff. No external CRM or lead-provider integration is required or supported for launch.

## Operating rule

- Keep lead capture and follow-up inside WEDVIRA.
- Require explicit contact consent before transferring a lead to a vendor.
- Keep idempotency and audit records for native intake events.
- Do not add provider-specific credentials, adapters, webhook signatures or external CRM dependencies.
