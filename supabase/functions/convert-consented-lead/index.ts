import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getConversionBlockReason } from "./eligibility.ts";

const allowedOrigins = new Set(["https://www.wedvira.com", "https://wedvira.com", "https://app.wedvira.com"]);
const isAllowedOrigin = (origin: string) =>
  allowedOrigins.has(origin) || /^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/.test(origin);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const reply = (body: unknown, status: number, origin: string) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Vary": "Origin",
    ...(origin && isAllowedOrigin(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  },
});

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: {
      "Vary": "Origin",
      ...(origin && isAllowedOrigin(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    } });
  }
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405, origin);
  if (origin && !isAllowedOrigin(origin)) return reply({ error: "Origin not allowed" }, 403, origin);

  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token || token === authorization) return reply({ error: "Sign-in required" }, 401, origin);

  try {
    const raw = await req.text();
    if (raw.length > 8000) return reply({ error: "Request too large" }, 413, origin);
    let body: Record<string, unknown>;
    try { body = JSON.parse(raw); } catch { return reply({ error: "Invalid JSON" }, 400, origin); }

    const leadId = String(body.lead_id ?? "");
    const customerUserId = String(body.customer_user_id ?? "");
    const idempotencyKey = String(body.idempotency_key ?? "");
    if (!uuid.test(leadId) || !uuid.test(customerUserId) || !uuid.test(idempotencyKey)) {
      return reply({ error: "Valid lead_id, customer_user_id and idempotency_key are required" }, 400, origin);
    }
    if (body.confirm_customer_identity !== true) {
      return reply({ error: "Explicit customer identity confirmation is required" }, 400, origin);
    }

    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return reply({ error: "Server configuration missing" }, 500, origin);
    const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

    const { data: authData, error: authError } = await db.auth.getUser(token);
    if (authError || !authData.user) return reply({ error: "Invalid session" }, 401, origin);
    const actorUserId = authData.user.id;

    const { data: org, error: orgError } = await db.from("organizations")
      .select("id")
      .eq("slug", "wedvira")
      .eq("status", "active")
      .eq("organization_type", "platform")
      .maybeSingle();
    if (orgError) throw orgError;
    if (!org) return reply({ error: "WEDVIRA workspace is unavailable" }, 409, origin);

    const { data: membership, error: membershipError } = await db.from("organization_members")
      .select("role")
      .eq("organization_id", org.id)
      .eq("user_id", actorUserId)
      .maybeSingle();
    if (membershipError) throw membershipError;
    if (!membership || !["owner", "admin", "manager"].includes(membership.role)) {
      return reply({ error: "Owner, admin or manager access is required" }, 403, origin);
    }

    const { data: lead, error: leadError } = await db.from("lead_inquiries")
      .select("id,email,status,currency_code,consent_to_share,consent_to_contact,organization_id,converted_at,converted_customer_id,conversion_idempotency_key")
      .eq("id", leadId)
      .eq("organization_id", org.id)
      .maybeSingle();
    if (leadError) throw leadError;
    if (!lead) return reply({ error: "Lead not found in the WEDVIRA workspace" }, 404, origin);

    // A completed conversion may be safely replayed with the same lead-derived key,
    // even if consent is withdrawn later. A different key/customer is a conflict.
    const isSameCompletedRequest = lead.converted_at !== null &&
      lead.converted_customer_id === customerUserId &&
      lead.conversion_idempotency_key === idempotencyKey;
    if (lead.converted_at !== null && !isSameCompletedRequest) {
      return reply({ error: "This lead has already been converted" }, 409, origin);
    }

    if (!isSameCompletedRequest) {
      const { data: customerResult, error: customerError } = await db.auth.admin.getUserById(customerUserId);
      if (customerError || !customerResult.user) {
        return reply({ error: "Existing customer account not found" }, 404, origin);
      }
      const customer = customerResult.user;
      const blockReason = getConversionBlockReason({
        consentToShare: lead.consent_to_share === true,
        consentToContact: lead.consent_to_contact === true,
        status: String(lead.status ?? ""),
        currencyCode: String(lead.currency_code ?? ""),
        leadEmail: typeof lead.email === "string" ? lead.email : null,
        customerEmail: customer.email ?? null,
        customerEmailVerified: Boolean(customer.email_confirmed_at),
      });
      if (blockReason) {
        const status = blockReason === "sharing_consent_required" || blockReason === "contact_consent_required"
          ? 403
          : blockReason === "lead_must_be_qualified" ? 409 : 422;
        return reply({ error: blockReason }, status, origin);
      }
    }

    const { data: conversion, error: conversionError } = await db.rpc("convert_consented_lead", {
      p_lead_id: leadId,
      p_customer_user_id: customerUserId,
      p_actor_user_id: actorUserId,
      p_idempotency_key: idempotencyKey,
    });
    if (conversionError) {
      const message = String(conversionError.message ?? "");
      if (message.includes("lead_already_converted") || message.includes("idempotency_key_conflict")) {
        return reply({ error: "This lead has already been converted with a different request" }, 409, origin);
      }
      if (message.includes("sharing_consent_required") || message.includes("contact_consent_required")) {
        return reply({ error: "Required customer consent is missing" }, 403, origin);
      }
      if (message.includes("customer_email_mismatch") || message.includes("verified_customer_email_required")) {
        return reply({ error: "The verified customer account email must exactly match the lead email" }, 422, origin);
      }
      if (message.includes("unsupported_currency")) return reply({ error: "Only INR leads can be converted until multi-currency quoting is supported" }, 422, origin);
      if (message.includes("lead_must_be_qualified")) return reply({ error: "Only qualified leads can be converted" }, 409, origin);
      if (message.includes("lead_not_found")) return reply({ error: "Lead not found" }, 404, origin);
      if (message.includes("admin_access_required")) return reply({ error: "Admin access required" }, 403, origin);
      if (message.includes("service_categories_required")) return reply({ error: "The lead must include at least one service category" }, 422, origin);
      throw conversionError;
    }

    const result = conversion as Record<string, unknown>;
    return reply({
      ok: true,
      project_id: result.project_id,
      enquiry_id: result.enquiry_id,
      vendor_match_count: result.vendor_match_count,
      already_converted: result.already_converted === true,
    }, result.already_converted === true ? 200 : 201, origin);
  } catch {
    // Do not log customer or lead data from this privileged operation.
    return reply({ error: "Unable to convert this enquiry right now" }, 500, origin);
  }
});
