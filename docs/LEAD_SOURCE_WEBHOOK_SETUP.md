# WEDVIRA Lead Source Webhook Setup

## Live integration state

The Supabase project has active integration records for:
- NeoDove — `NeoDove WEDVIRA inbound`
- LeadSetu — `LeadSetu WEDVIRA inbound`

At the last live database check, both had `last_received_at = NULL` and no `lead_source_events`. Registration is not proof of delivery.

## Important: use n8n as the provider adapter

The WEDVIRA receiver requires a provider-specific `x-wedvira-key` header. LeadSetu's documented webhook delivery instead signs the raw request body with `X-LeadSetu-Signature: sha256=<HMAC-SHA256>`. NeoDove's documented webhook setup asks for a destination URL and events; its public instructions do not document a configurable custom header or signature.

Therefore, **do not point either provider directly at the WEDVIRA receiver unless its account UI explicitly supports the required authentication header**. Use separate n8n inbound workflows to authenticate/validate each source, normalize its payload, then forward it to WEDVIRA with the appropriate outbound key.

## WEDVIRA receiver

```
POST https://jijqvteqnjozjdfrzynr.supabase.co/functions/v1/lead-source-webhook
Content-Type: application/json
x-wedvira-key: <provider-specific WEDVIRA inbound key>
```

Use the NeoDove key only for the NeoDove workflow and the LeadSetu key only for the LeadSetu workflow. The raw keys are not stored in this repository. Keep them in n8n credentials, never in URLs, exported workflow JSON, screenshots, or lead payloads.

## Provider-specific inbound setup

### LeadSetu

LeadSetu documents webhooks under **My account → Developer → Webhooks**. Add the n8n LeadSetu inbound webhook URL and subscribe to `lead.created` first. Its documented delivery format is `{"id","event","at","data"}`; it sends `X-LeadSetu-Signature: sha256=<HMAC_SHA256(secret, raw body)>`.

In n8n:
1. Receive the raw request body and signature header.
2. Verify HMAC-SHA256 over the exact raw request bytes using the webhook secret configured in LeadSetu. Compare signatures safely; reject invalid/missing signatures before processing.
3. Accept `lead.created` only for initial lead intake. Do not convert `lead.deleted` into a new lead.
4. Map the actual sample `data` object from the LeadSetu test delivery into the normalized contract below. Do not assume field names until the account's test payload is inspected.
5. Preserve the stable LeadSetu event/lead ID in `event_id` and `data.lead.id`.
6. Forward to WEDVIRA with the LeadSetu-specific `x-wedvira-key` stored as an n8n credential.

LeadSetu documents retry attempts after 1 minute, 5 minutes, 30 minutes, 2 hours and 6 hours. Keep the event ID stable so WEDVIRA deduplication handles retries.

### NeoDove

NeoDove documents **Admin Portal → Integrations → Webhook**, selecting the event trigger, entering a webhook URL, saving, and turning the webhook on. Start with **Lead Create**.

1. Set the n8n NeoDove inbound webhook URL as the destination in NeoDove.
2. Save and turn the webhook on.
3. Use a long, unguessable per-integration path and n8n rate limiting; the public NeoDove documentation reviewed does not specify a signature header. Do not treat an obscure URL as equivalent to cryptographic authentication.
4. Inspect a provider-generated test delivery and map the actual fields. Do not invent consent values or infer contact consent from the mere presence of a phone number.
5. Preserve the stable NeoDove lead/event ID and forward using the NeoDove-specific WEDVIRA credential.

If NeoDove's account exposes signed webhook or authentication options, enable them and validate them before accepting the event.

## Normalized WEDVIRA JSON contract

After authentication and field mapping, n8n should send:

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
- `401`: missing, invalid or inactive provider key.
- `403`: explicit contact consent missing.
- `400`: invalid payload or missing stable event ID.
- `500`: transient processing failure; retry with the same event ID.

## Verification checklist

For each provider, do not mark the integration live until:
- A provider-generated, consented test lead reaches n8n.
- LeadSetu signature validation succeeds, or NeoDove's available authentication controls are verified.
- n8n forwards the normalized lead to WEDVIRA and receives `201`.
- `lead_source_events` records `status = processed`.
- A matching `lead_inquiries` row appears with the correct provider `source`.
- The integration's `last_received_at` is populated.
- Replaying the same event ID does not create a second lead.
- A lead without contact consent is rejected and not inserted.

Never send real customer data to vendors automatically. Vendor matching/sharing is separately consent-gated.
