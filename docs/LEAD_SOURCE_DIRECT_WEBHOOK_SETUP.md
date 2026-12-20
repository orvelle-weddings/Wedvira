# WEDVIRA Direct Lead Source Webhooks

WEDVIRA receives external lead events directly through the Supabase Edge Function:

`POST https://jijqvteqnjozjdfrzynr.supabase.co/functions/v1/lead-source-webhook`

## LeadSetu

1. Configure the LeadSetu webhook for the `lead.created` event.
2. Use the WEDVIRA webhook URL above.
3. Configure the LeadSetu signing secret in Supabase Edge Function secrets as `LEADSETU_WEBHOOK_SECRET`. The value must be the exact shared secret configured in LeadSetu. Never put it in frontend code or commit it to Git.
4. LeadSetu must send `X-LeadSetu-Signature: sha256=<hex HMAC-SHA256 of the exact raw request body>`.
5. Send explicit boolean `consent_to_contact: true` in the lead payload. `consent_to_share` remains false unless the lead separately opted in.

The function verifies the HMAC against the raw request body before parsing or storing the event.

## NeoDove

1. In NeoDove Admin Portal, configure a Lead Create webhook / workflow action.
2. Set method to POST, format to JSON, and URL to the WEDVIRA endpoint above.
3. Add header `x-wedvira-key` with the active NeoDove integration key issued by WEDVIRA.
4. Map a stable lead/event ID, full name, phone, and explicit `consent_to_contact=true`.
5. Keep `consent_to_share=false` unless there is a separate recorded vendor-sharing opt-in.

NeoDove's workflow webhook supports choosing headers, so the WEDVIRA key can be sent without a relay.

## Normalized payload fields

Required:
- `id` or `event_id` (stable across retries)
- `full_name` (or `name`)
- `phone` (or `mobile`)
- `consent_to_contact: true`

Optional:
- `email`, `city`, `event_date`, `guest_count`, `budget_min`, `budget_max`, `categories`, `event_types`, `message`, `utm_campaign`, `consent_to_share`

## Verification checklist

- Send one real LeadSetu test event and one real NeoDove test event.
- Confirm HTTP 201 and a new `lead_inquiries` row for each.
- Confirm `lead_source_events.status = 'processed'` and each integration's `last_received_at` is populated.
- Replay the same event ID and confirm `duplicate: true` with no second lead.
- Confirm missing contact consent is rejected with HTTP 403.
- Confirm invalid LeadSetu HMAC is rejected with HTTP 401.
