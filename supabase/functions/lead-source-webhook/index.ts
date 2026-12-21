import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { hasExplicitContactConsent, normalizeLeadName, requiresLeadSetuSignature } from "./contract.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
});
const encoder = new TextEncoder();

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifyLeadSetuSignature(raw: string, header: string | null, secret: string) {
  if (!header || !header.startsWith("sha256=")) return false;
  const hex = header.slice("sha256=".length).trim();
  if (!/^[0-9a-f]{64}$/i.test(hex)) return false;
  const signature = new Uint8Array(hex.match(/.{2}/g)!.map((byte) => Number.parseInt(byte, 16)));
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"],
  );
  return await crypto.subtle.verify("HMAC", key, signature, encoder.encode(raw));
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json({ error: "Server configuration unavailable" }, 503);

  const raw = await req.text();
  if (raw.length > 30000) return json({ error: "Payload too large" }, 413);

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    let integration: { id: string; organization_id: string; provider: string; display_name: string; status: string } | null = null;
    let authenticatedByIntegrationKey = false;
    const signatureHeader = req.headers.get("x-leadsetu-signature");

    if (signatureHeader) {
      const secret = Deno.env.get("LEADSETU_WEBHOOK_SECRET") ?? "";
      if (!secret) return json({ error: "LeadSetu signature verification is not configured" }, 503);
      const valid = await verifyLeadSetuSignature(raw, signatureHeader, secret);
      if (!valid) return json({ error: "Invalid LeadSetu signature" }, 401);
      const { data, error } = await supabase.from("lead_source_integrations")
        .select("id, organization_id, provider, display_name, status")
        .eq("provider", "leadsetu").eq("status", "active").maybeSingle();
      if (error) throw error;
      integration = data;
    } else {
      const token = req.headers.get("x-wedvira-key") ?? "";
      if (token.length < 32 || token.length > 256) return json({ error: "Unauthorized" }, 401);
      const { data, error } = await supabase.from("lead_source_integrations")
        .select("id, organization_id, provider, display_name, status")
        .eq("token_hash", await sha256(token)).maybeSingle();
      if (error) throw error;
      integration = data;
      authenticatedByIntegrationKey = Boolean(data);
    }

    if (!integration || integration.status !== "active") return json({ error: "Unauthorized" }, 401);
    if (requiresLeadSetuSignature(integration.provider, signatureHeader, authenticatedByIntegrationKey)) {
      return json({ error: "LeadSetu HMAC signature or a valid WEDVIRA adapter key is required" }, 401);
    }

    let body: Record<string, any>;
    try {
      body = JSON.parse(raw);
    } catch {
      return json({ error: "Invalid JSON" }, 400);
    }

    if (integration.provider === "leadsetu" && body.event && body.event !== "lead.created") {
      return json({ ok: true, ignored: true, reason: "Unsupported event type" }, 202);
    }

    const data = body.data && typeof body.data === "object" ? body.data : body;
    const lead = (data.lead && typeof data.lead === "object" ? data.lead : data) as Record<string, any>;
    const eventId = String(body.event_id ?? body.id ?? data.event_id ?? data.id ?? lead.lead_id ?? lead.id ?? "")
      .trim().slice(0, 200);
    if (!eventId) return json({ error: "A stable event id or lead id is required" }, 400);

    const fullName = normalizeLeadName(lead);
    const phone = String(lead.phone ?? lead.phone_number ?? lead.mobile ?? lead.mobile_number ?? "").trim().slice(0, 20);
    const email = lead.email ? String(lead.email).trim().slice(0, 254) : null;
    const city = lead.city ?? lead.location_city ?? null;
    const consent = hasExplicitContactConsent(lead);

    if (fullName.length < 2 || !/^[0-9+() -]{8,20}$/.test(phone)) {
      return json({ error: "Valid full_name and phone are required" }, 400);
    }
    if (!consent) {
      return json({ error: "Explicit consent_to_contact=true is required before transferring this lead to WEDVIRA" }, 403);
    }
    if (email && !/^([^\s@]+)@([^\s@]+)\.([^\s@]+)$/.test(email)) {
      return json({ error: "Invalid email" }, 400);
    }

    const num = (value: unknown) => value === null || value === undefined || value === "" ? null : Number(value);
    const budgetMin = num(lead.budget_min);
    const budgetMax = num(lead.budget_max);
    const guestCount = num(lead.guest_count);
    if ((budgetMin !== null && (!Number.isFinite(budgetMin) || budgetMin < 0)) ||
        (budgetMax !== null && (!Number.isFinite(budgetMax) || budgetMax < 0 || (budgetMin !== null && budgetMax < budgetMin))) ||
        (guestCount !== null && (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 100000))) {
      return json({ error: "Invalid budget or guest_count" }, 400);
    }

    const payloadHash = await sha256(raw);
    const { data: eventRow, error: eventError } = await supabase.from("lead_source_events").insert({
      integration_id: integration.id,
      external_event_id: eventId,
      payload_hash: payloadHash,
      status: "received",
    }).select("id").single();

    if (eventError) {
      if (eventError.code === "23505") {
        const { data: prior, error: priorError } = await supabase.from("lead_source_events")
          .select("lead_id,status").eq("integration_id", integration.id)
          .eq("external_event_id", eventId).maybeSingle();
        if (priorError) throw priorError;
        return json({ ok: true, duplicate: true, lead_id: prior?.lead_id ?? null, status: prior?.status ?? "received" });
      }
      throw eventError;
    }

    const categories = Array.isArray(lead.categories)
      ? lead.categories.slice(0, 30).map((value: unknown) => String(value).slice(0, 80)) : [];
    const eventTypes = Array.isArray(lead.event_types)
      ? lead.event_types.slice(0, 15).map((value: unknown) => String(value).slice(0, 60)) : [];

    const { data: created, error: insertError } = await supabase.from("lead_inquiries").insert({
      organization_id: integration.organization_id,
      full_name: fullName,
      phone,
      email,
      city: city ? String(city).slice(0, 120) : null,
      event_date: lead.event_date ? String(lead.event_date).slice(0, 10) : null,
      guest_count: guestCount,
      budget_min: budgetMin,
      budget_max: budgetMax,
      categories,
      message: lead.message ? String(lead.message).slice(0, 3000) : null,
      source: integration.provider,
      landing_path: integration.display_name,
      utm_campaign: lead.utm_campaign ? String(lead.utm_campaign).slice(0, 120) : null,
      country_code: "IN",
      currency_code: "INR",
      event_types: eventTypes,
      coordination_mode: "wedvira_assist",
      consent_to_share: lead.consent_to_share === true,
      consent_to_contact: true,
    }).select("id,created_at").single();

    if (insertError) {
      await supabase.from("lead_source_events").delete().eq("id", eventRow.id);
      throw insertError;
    }

    const { error: eventUpdateError } = await supabase.from("lead_source_events")
      .update({ lead_id: created.id, status: "processed", processed_at: new Date().toISOString() })
      .eq("id", eventRow.id);
    const { error: integrationUpdateError } = await supabase.from("lead_source_integrations")
      .update({ last_received_at: new Date().toISOString() }).eq("id", integration.id);

    if (eventUpdateError) console.error("lead_source_events status update failed", eventUpdateError);
    if (integrationUpdateError) console.error("lead_source_integrations timestamp update failed", integrationUpdateError);

    return json({
      ok: true,
      source: integration.provider,
      lead_id: created.id,
      received_at: created.created_at,
      event_status_updated: !eventUpdateError,
    }, 201);
  } catch (error) {
    console.error("lead-source-webhook failed", error);
    return json({ error: "Unable to process lead" }, 500);
  }
});
