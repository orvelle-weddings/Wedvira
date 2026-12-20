# WEDVIRA Lead Source Webhook Setup

## Current integration state

The live Supabase project has active integration records for:
- NeoDove — `NeoDove WEDVIRA inbound`
- LeadSetu — `LeadSetu WEDVIRA inbound`

At the last verified database check, both had `last_received_at = NULL` and `lead_source_events` contained no events. The registrations exist, but delivery is not yet proven.

## Receiver

Send a server-to-server HTTP POST to:

```
https://jijqvteqnjozjdfrzynr.supabase.co/functions/v1/lead-source-webhook
```

Required headers:

```
Content-Type: application/json
x-wedvira-key: <the provider-specific WEDVIRA inbound key>
```

Use the NeoDove key only for NeoDove and the LeadSetu key only for LeadSetu. The raw keys are not stored in this repository. Do not put keys in URLs, query strings, workflow exports, screenshots, or lead payloads.

## Normalized JSON contract

Map each provider's lead payload into this shape:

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

Required:
- `event_id` must be stable and unique for the provider event. Use the provider's lead ID; do not generate a new random ID on each retry.
- `full_name` and `phone` must be valid.
- `consent_to_contact` must be the literal boolean `true`, and only when the person explicitly agreed to be contacted about the enquiry. If the provider does not capture this consent, do not forward the lead until the consent field is properly collected and mapped.
- `consent_to_share` must be the literal boolean `true` only when the person separately opted in to sharing their details with vendors. Otherwise send `false`.

Optional fields may be omitted or sent as `null`. Date format is `YYYY-MM-DD`. Budget values are INR for these current inbound integrations.

## Direct provider setup

For each provider:
1. Open its lead/webhook integration settings.
2. Add the receiver URL above as the destination.
3. Set the HTTP method to POST.
4. Add the two required headers.
5. Map the provider's stable lead/event ID to both `event_id` and `data.lead.id`.
6. Map name, phone, email, city, event date, guest count, budget, services and consent fields to the normalized contract.
7. Enable delivery for newly created leads and retry failed deliveries using the same event ID.

## n8n relay option

Use n8n only if a provider cannot send the required custom header or needs payload transformation:
1. Create a separate inbound webhook path for NeoDove and LeadSetu, or use a provider discriminator that cannot be spoofed by the caller.
2. Protect each inbound webhook with the provider's supported authentication/signature validation.
3. Normalize the provider payload into the JSON contract above.
4. Use an HTTP Request node to POST to the WEDVIRA receiver.
5. Configure the outbound `x-wedvira-key` through an n8n Header Auth credential. Keep the secret out of node parameters and exported workflow JSON.
6. Retry with the same stable `event_id` so WEDVIRA can deduplicate safely.

## Expected responses

- `201`: a new lead was accepted.
- `200` with `duplicate: true`: the event was already received; treat this as successful delivery.
- `401`: missing, invalid or inactive provider key.
- `403`: explicit contact consent is missing.
- `400`: invalid payload or missing stable event ID.
- `500`: transient processing failure; retry with the same event ID.

## Verification checklist

A connection is not considered live merely because its integration row says `active`. Verify all of the following for each provider:
- One consented test lead is delivered from the provider.
- The webhook returns `201` (or a safe duplicate `200` on retry).
- A `lead_source_events` row is recorded with `status = processed`.
- A matching `lead_inquiries` row appears with the correct `source`.
- The integration's `last_received_at` is populated.
- Replaying the same event ID does not create a second lead.
- A lead without contact consent is rejected and is not inserted.

Do not send real customer data to vendors automatically. Vendor matching/sharing is separately consent-gated.
