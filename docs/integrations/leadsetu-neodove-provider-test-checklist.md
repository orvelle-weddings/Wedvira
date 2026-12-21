# WEDVIRA LeadSetu and NeoDove Provider Test Checklist

This checklist is for provider-approved test traffic only. Do not send real customer data without documented consent, and do not use production customer records as test fixtures.

## Shared endpoint

- Method: `POST`
- Endpoint: `https://jijqvteqnjozjdfrzynr.supabase.co/functions/v1/lead-source-webhook`
- Content type: `application/json`
- Required event identity: stable `event_id` (or a stable provider lead `id`)
- Required contact consent: JSON boolean `consent_to_contact: true` or `wedvira_contact_consent: true`
- Required lead fields: `full_name` (or `name`, `customer_name`, `title`) and `phone`
- Optional fields: `email`, `city`, `event_date`, `guest_count`, `budget_min`, `budget_max`, `categories`, `event_types`, `message`, `consent_to_share`

## LeadSetu

Choose one supported authentication route:

1. Direct provider delivery: configure the raw-body HMAC SHA-256 signature header `x-leadsetu-signature: sha256=<64-hex-character-signature>`. The signature is HMAC-SHA256 of the exact raw request body using the WEDVIRA `LEADSETU_WEBHOOK_SECRET`.
2. Trusted adapter (for example n8n): have the adapter verify LeadSetu's original signature, then forward the unchanged/normalized lead payload with `x-wedvira-key: <LeadSetu integration key>`.

Provider event filtering: `event` may be `lead.created`; other named event types are accepted as ignored events (HTTP 202).

## NeoDove

- Send `x-wedvira-key: <NeoDove integration key>`.
- Use the same shared JSON contract and explicit boolean contact-consent requirement.
- Provide a stable event ID on every retry so WEDVIRA can deduplicate delivery.

## Safe synthetic payload template

Replace the placeholder event ID with a unique provider sandbox ID. Use a provider-approved test identity/number only; do not submit this template to production unless the provider has explicitly approved a consented test lead.

```json
{
  "event": "lead.created",
  "event_id": "PROVIDER_SANDBOX_EVENT_ID",
  "data": {
    "full_name": "Provider Sandbox Test",
    "phone": "PROVIDER_APPROVED_TEST_NUMBER",
    "email": "provider-test@example.invalid",
    "city": "Pune",
    "event_date": "2027-02-14",
    "guest_count": 100,
    "budget_min": 100000,
    "budget_max": 200000,
    "categories": ["photography"],
    "event_types": ["wedding"],
    "message": "Provider-approved synthetic integration test",
    "consent_to_contact": true,
    "consent_to_share": false
  }
}
```

## Acceptance checks

- Missing/invalid authentication: HTTP 401.
- Invalid JSON or missing stable event ID: HTTP 400.
- Missing explicit contact consent: HTTP 403; no lead should be created.
- Valid first delivery: HTTP 201 with `ok: true`, source and lead ID.
- Re-delivery of the same integration + event ID: HTTP 200 with `duplicate: true`; no second lead.
- Valid payload with unsupported LeadSetu event: HTTP 202 with `ignored: true`.
- Confirm `lead_source_events` has one processed event for the provider event ID and the integration `last_received_at` is populated.
- Confirm lead source is `leadsetu` or `neodove`, and consent fields match the submitted booleans.

## Evidence to capture

For each provider, record the sandbox event ID, delivery timestamp, HTTP status, response body (redact credentials and personal data), and WEDVIRA event status. Never paste integration keys, HMAC secrets, signatures, access tokens, or customer phone/email into tickets or chat.

## Current verified status

Integration rows are active, but no provider events have been recorded yet. This checklist is preparation only; it does not prove that either provider has delivered a webhook.
