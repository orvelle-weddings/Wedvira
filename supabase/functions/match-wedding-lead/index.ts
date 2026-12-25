import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requiresVendorSharingConsent } from "./consent.ts";
import { normalizeWeddingCategories } from "../../../src/lib/wedvira-categories.ts";

const allowedOrigins = new Set([
  "https://www.wedvira.com",
  "https://wedvira.com",
  "https://app.wedvira.com"
]);
const isAllowedOrigin = (origin: string) => allowedOrigins.has(origin) || /^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/.test(origin);
const json = (body: unknown, status = 200, origin = "") => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Vary": "Origin",
    ...(origin && isAllowedOrigin(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type"
  }
});
const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();
const overlap = (a: string[], b: string[]) => a.some(x => b.includes(x));
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") return new Response("ok", { headers: {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    ...(origin && isAllowedOrigin(origin) ? { "Access-Control-Allow-Origin": origin } : {})
  }});
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);
  if (origin && !isAllowedOrigin(origin)) return json({ error: "Origin not allowed" }, 403);
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Sign-in required" }, 401, origin);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) throw new Error("Server configuration missing");
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: auth, error: authErr } = await db.auth.getUser(token);
    if (authErr || !auth.user) return json({ error: "Invalid session" }, 401, origin);
    const body = await req.json();
    const leadId = String(body.lead_id ?? "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(leadId))
      return json({ error: "A valid lead_id is required" }, 400, origin);

    const { data: org, error: orgErr } = await db.from("organizations")
      .select("id").eq("slug", "wedvira").eq("status", "active").maybeSingle();
    if (orgErr) throw orgErr;
    if (!org) return json({ error: "WEDVIRA workspace not found" }, 404, origin);
    const { data: member, error: memberErr } = await db.from("organization_members")
      .select("role").eq("organization_id", org.id).eq("user_id", auth.user.id).maybeSingle();
    if (memberErr) throw memberErr;
    if (!member || !["owner","admin","manager"].includes(member.role))
      return json({ error: "You do not have permission to match leads" }, 403, origin);

    const { data: lead, error: leadErr } = await db.from("lead_inquiries")
      .select("id,organization_id,city,country_code,currency_code,event_date,event_details,budget_min,budget_max,categories,consent_to_share")
      .eq("id", leadId).eq("organization_id", org.id).maybeSingle();
    if (leadErr) throw leadErr;
    if (!lead) return json({ error: "Lead not found" }, 404, origin);

    // Matching creates vendor assignments, so require explicit, current opt-in.
    // If consent was withdrawn, remove any stale assignments before returning.
    if (requiresVendorSharingConsent(lead.consent_to_share)) {
      const { error: revokeErr } = await db.from("lead_vendor_matches").delete().eq("lead_id", lead.id);
      if (revokeErr) throw revokeErr;
      await db.from("lead_activities").insert({
        lead_id: lead.id, actor_user_id: auth.user.id, activity_type: "updated",
        description: "Vendor matching blocked because sharing consent is not active",
        metadata: { matched_vendors: 0, requires_consent: true }
      });
      return json({
        ok: true, lead_id: lead.id, matched_count: 0, matches: [],
        requires_consent: true,
        note: "Vendor sharing consent is required before matching."
      }, 200, origin);
    }

    const { data: vendors, error: vendorErr } = await db.from("vendor_profiles")
      .select("id,display_name,primary_category,categories,starting_price,currency,verification_status,is_published,organizations!inner(service_city,service_areas,status),vendor_services(id,name,category,price_from,price_to,currency,is_active)")
      .eq("is_published", true).eq("verification_status", "verified")
      .eq("organizations.status", "active");
    if (vendorErr) throw vendorErr;

    const requested = normalizeWeddingCategories(lead.categories ?? []);
    const eventDetails = Array.isArray(lead.event_details) ? lead.event_details.slice(0, 20) : [];
    const eventCities = [...new Set(eventDetails.map((event: any) => norm(event?.city)).filter(Boolean))];
    const eventSchedule = eventDetails.map((event: any) => ({ name: String(event?.name ?? "").slice(0, 60), date: event?.date ?? null, city: event?.city ?? lead.city ?? null }));
    const city = norm(lead.city);
    const budgetMin = lead.budget_min == null ? null : Number(lead.budget_min);
    const budgetMax = lead.budget_max == null ? null : Number(lead.budget_max);
    const currency = norm(lead.currency_code || "INR");
    const ranked = (vendors ?? []).map((v: any) => {
      const services = (v.vendor_services ?? []).filter((s: any) => s.is_active);
      const vendorCats = normalizeWeddingCategories([v.primary_category, ...(v.categories ?? []), ...services.map((s: any) => s.category)]);
      const categoryHits = requested.filter((category: string) => vendorCats.includes(category));
      const categoryScore = requested.length ? Math.round(categoryHits.length / requested.length * 35) : 0;
      const orgData = Array.isArray(v.organizations) ? v.organizations[0] : v.organizations;
      const areas = (orgData?.service_areas ?? []).map(norm);
      const vendorCity = norm(orgData?.service_city);
      const requestedCities = [...new Set([city, ...eventCities].filter(Boolean))];
      const matchedCities = requestedCities.filter((requestedCity: string) => vendorCity === requestedCity || areas.includes(requestedCity));
      const locationHit = matchedCities.length > 0;
      const locationScore = locationHit ? 30 : 0;
      const prices = [v.starting_price, ...services.map((s: any) => s.price_from)].filter((x: any) => x != null).map(Number);
      const sameCurrency = norm(v.currency || services[0]?.currency || "INR") === currency;
      let budgetScore = 0;
      if (budgetMax == null || prices.length === 0) budgetScore = 8;
      else if (sameCurrency && prices.some((price: number) => price <= budgetMax && (budgetMin == null || price >= budgetMin * 0.5))) budgetScore = 20;
      else if (!sameCurrency) budgetScore = 5;
      const score = Math.min(100, categoryScore + locationScore + budgetScore);
      const reasons = {
        matching_categories: categoryHits,
        location_match: locationHit,
        matched_cities: matchedCities,
        event_schedule: eventSchedule,
        budget_match: budgetScore === 20 ? "within_range" : budgetScore === 8 ? "price_unknown" : budgetScore === 5 ? "currency_mismatch" : "outside_range",
        date_availability: "needs_confirmation"
      };
      return { vendor_id: v.id, score, reasons };
    }).filter((x: any) => x.score > 0 && (x.reasons.matching_categories.length > 0 || x.reasons.location_match || x.reasons.budget_match === "within_range"))
      .sort((a: any,b: any) => b.score - a.score).slice(0, 30);

    if (ranked.length) {
      const rows = ranked.map((x: any) => ({
        lead_id: lead.id, vendor_id: x.vendor_id, match_score: x.score,
        match_reasons: x.reasons, availability_status: "needs_confirmation",
        outreach_status: "not_contacted", updated_at: new Date().toISOString()
      }));
      const { error: upsertErr } = await db.from("lead_vendor_matches")
        .upsert(rows, { onConflict: "lead_id,vendor_id" });
      if (upsertErr) throw upsertErr;
    }
    const { data: saved, error: savedErr } = await db.from("lead_vendor_matches")
      .select("id,vendor_id,match_score,match_reasons,availability_status,outreach_status,updated_at")
      .eq("lead_id", lead.id).order("match_score", { ascending: false }).limit(30);
    if (savedErr) throw savedErr;
    await db.from("lead_activities").insert({
      lead_id: lead.id, actor_user_id: auth.user.id, activity_type: "updated",
      description: "Automatic vendor matching completed",
      metadata: { matched_vendors: saved?.length ?? 0 }
    });
    return json({ ok: true, lead_id: lead.id, matched_count: saved?.length ?? 0, matches: saved ?? [], note: "Every event date and location is included as matching context. Date availability requires explicit vendor confirmation; customer details are not sent to vendors by this matching step." }, 200, origin);
  } catch (e) {
    console.error("match-wedding-lead failed", e);
    return json({ error: "Unable to match vendors right now" }, 500, origin);
  }
});