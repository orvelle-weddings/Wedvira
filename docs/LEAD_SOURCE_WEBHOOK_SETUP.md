# WEDVIRA Lead Source Webhook Setup

## Live integration state

The Supabase project has active integration records for:
- NeoDove — `NeoDove WEDVIRA inbound`
- LeadSetu — `LeadSetu WEDVIRA inbound`

An active integration record is only configuration state, not proof of delivery. Verify each provider using the checklist below. The last database verification found no received events and no populated `last_received_at` values.

## WEDVIRA receiver

```
POST https://jijqvteqnjozjdfrzynr.supabase.co/functions/v1/lead-source-webhook
Content-Type: application/json
x-wedvira-key: <provider-specific WEDVIRA inbound key>
```

Use the NeoDove key only for NeoDove and the LeadSetu key only for LeadSetu when forwarding a normalized payload. The raw keys are not stored in this repository. Keep them in the provider's secure credential/header configuration, never in URLs, exported workflow JSON, screenshots, or lead payloads.

## Provider-specific setup

### NeoDove — direct webhook (n8n relay not required)

NeoDove's official Workflow → Send Webhook documentation supports selecting custom headers, HTTP method, JSON format, and request data. Configure:

1. In NeoDove Admin Portal, open **Workflows** and create or edit a workflow triggered by **Lead Created**.
2. Add the **Send Webhook** action.
3. Set method to **POST** and URL to the WEDVIRA receiver above.
4. Add header `x-wedvira-key` with the NeoDove-specific WEDVIRA inbound key.
5. Set format to JSON and map the request body to the normalized contract below.
6. Preserve a stable NeoDove lead ID in `event_id` and `data.lead.id`.
7. Map `consent_to_contact` to literal boolean `true` only when the customer explicitly agreed to be contacted about this enquiry. Do not infer consent from a phone number or from the lead's existence.
8. Set `consent_to_share` to literal boolean `true` only when there is a separate recorded vendor-sharing opt-in; otherwise set it to `false`.
9. Save, enable the workflow, and use a provider-generated test lead with valid recorded consent.

NeoDove's separate Integrations → Webhook screen documents event triggers and URL setup. For this authenticated WEDVIRA receiver, prefer the **Workflow → Send Webhook** action because it explicitly exposes header configuration.

Official NeoDove guide: https://docs.neodove.com/admin-portal/workflows/workflow-send-webhook-functionality

### LeadSetu — direct signed webhook

LeadSetu can deliver directly when its webhook signing secret is configured in Supabase Edge Function secrets as `LEADSETU_WEBHOOK_SECRET`.

1. In LeadSetu, open **My account → Developer → Webhooks**.
2. Add the WEDVIRA receiver URL and subscribe to `lead.created`.
3. Configure the exact same signing secret in Supabase as `LEADSETU_WEBHOOK_SECRET`.
4. LeadSetu must send `X-LeadSetu-Signature: sha256=<hex HMAC-SHA256 of the exact raw request body>`.
5. Map the event payload to the normalized contract below, preserving a stable event/lead ID.
6. Include explicit `consent_to_contact: true` only when the customer has agreed to contact. Keep vendor-sharing consent false unless separately recorded.

The receiver verifies the HMAC against the raw request body before parsing or storing the event. If field normalization is required, an n8n relay may be used, but it must first verify the original LeadSetu HMAC and then forward the normalized payload with the LeadSetu-specific `x-wedvira-key` stored as a secure credential. Never forward an unverified LeadSetu event.

## Normalized WEDVIRA JSON contract

After authentication and field mapping, send:

```json
{
  "event_id": "<provider>:<stable-external-lead-id>",
  "data": {
    "lead": {
      "id": "<stable-external-lead-id>",
      "full_name": "<customer name>",
      "phone": "<customer phone>",
      "email": "<optional email>",
      "city": "<optional city>",
      "event_date": "2027-01-15",
      "guest_count": 200,
      "budget_min": 500000,
      "budget_max": 1000000,
      "categories": ["Photography", "Venue"],
      "event_types": ["Wedding"],
      "message": "<optional requirements>",
      "consent_to_contact": true,
      "consent_to_share": false,
      "utm_campaign": "<optional campaign>"
    }
  }
}
```

Rules:
- `event_id` must be stable across retries; do not generate a random ID on every delivery.
- `full_name` and `phone` must be valid.
- `consent_to_contact` must be literal boolean `true` only when the person explicitly agreed to be contacted about this enquiry. If the source does not capture this, stop the workflow and obtain consent before forwarding.
- `consent_to_share` must be literal boolean `true` only when the person separately opted in to sharing details with vendors. Otherwise send `false`.
- Optional fields may be omitted or sent as `null`. Date format is `YYYY-MM-DD`; budget values are INR.

## Expected WEDVIRA responses

- `201`: new lead accepted.
- `200` with `duplicate: true`: already received; treat as successful delivery.
- `401`: missing, invalid or inactive provider key, or invalid LeadSetu signature.
- `403`: explicit contact consent missing.
- `400`: invalid payload or missing stable event ID.
- `500`: transient processing failure; retry with the same event ID.

## Verification checklist

For each provider, do not mark the integration live until:
- A provider-generated, consented test lead is delivered.
- LeadSetu HMAC validation succeeds, or NeoDove's configured `x-wedvira-key` header is verified.
- WEDVIRA responds with `201` for a new lead.
- `lead_source_events` records `status = processed`.
- A matching `lead_inquiries` row appears with the correct provider `source`.
- The integration's `last_received_at` is populated.
- Replaying the same event ID returns `duplicate: true` and does not create a second lead.
- A lead without contact consent is rejected and not inserted.

Never send real customer data to vendors automatically. Vendor matching/sharing is separately consent-gated.
