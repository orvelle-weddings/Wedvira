import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { canHandoffLead } from "../_shared/lead-handoff.ts";

const allowedOrigins = new Set(["https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com"]);
const isAllowedOrigin = (origin: string) => allowedOrigins.has(origin) || /^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/.test(origin);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const reply = (body: unknown, status: number, origin: string) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type":"application/json", "Cache-Control":"no-store", "Vary":"Origin",
    ...(origin && isAllowedOrigin(origin) ? {"Access-Control-Allow-Origin":origin} : {}),
    "Access-Control-Allow-Methods":"GET, POST, OPTIONS",
    "Access-Control-Allow-Headers":"authorization, apikey, content-type" }
});

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") return new Response(null, { status:204, headers: {
    "Access-Control-Allow-Methods":"GET, POST, OPTIONS",
    "Access-Control-Allow-Headers":"authorization, apikey, content-type",
    ...(origin && isAllowedOrigin(origin) ? {"Access-Control-Allow-Origin":origin} : {}) } });
  if (!["GET","POST"].includes(req.method)) return reply({error:"Method not allowed"},405,origin);
  if (origin && !isAllowedOrigin(origin)) return reply({error:"Origin not allowed"},403,origin);
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i,"");
  if (!token || token === authHeader) return reply({error:"Sign-in required"},401,origin);
  try {
    const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) throw new Error("Server configuration missing");
    const db = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:auth,error:authError} = await db.auth.getUser(token);
    if (authError || !auth.user) return reply({error:"Invalid session"},401,origin);
    const {data:org,error:orgError} = await db.from("organizations").select("id")
      .eq("slug","wedvira").eq("status","active").maybeSingle();
    if (orgError) throw orgError;
    if (!org) return reply({error:"WEDVIRA workspace unavailable"},409,origin);
    const {data:member,error:memberError} = await db.from("organization_members").select("role")
      .eq("organization_id",org.id).eq("user_id",auth.user.id).maybeSingle();
    if (memberError) throw memberError;
    if (!member || !["owner","admin","manager"].includes(member.role)) return reply({error:"Admin access required"},403,origin);

    if (req.method === "GET") {
      const leadId = new URL(req.url).searchParams.get("lead_id") ?? "";
      if (!uuid.test(leadId)) return reply({error:"A valid lead_id is required"},400,origin);
      const {data:lead,error:leadError} = await db.from("lead_inquiries")
        .select("id,consent_to_share,categories,city,event_date,budget_min,budget_max")
        .eq("id",leadId).eq("organization_id",org.id).maybeSingle();
      if (leadError) throw leadError;
      if (!lead) return reply({error:"Lead not found"},404,origin);
      const {data:matches,error:matchError} = await db.from("lead_vendor_matches")
        .select("vendor_id,match_score,match_reasons,vendor_profiles!inner(id,display_name,verification_status,is_published,organizations!inner(status))")
        .eq("lead_id",lead.id).order("match_score",{ascending:false}).limit(30);
      if (matchError) throw matchError;
      const {data:handoffs,error:handoffError} = await db.from("lead_vendor_handoffs")
        .select("vendor_id,status,created_at,revoked_at").eq("lead_id",lead.id);
      if (handoffError) throw handoffError;
      return reply({ok:true,lead,matches:matches??[],handoffs:handoffs??[]},200,origin);
    }

    const raw = await req.text();
    if (raw.length > 4000) return reply({error:"Request too large"},413,origin);
    let body: Record<string,unknown>;
    try { body = JSON.parse(raw); } catch { return reply({error:"Invalid JSON"},400,origin); }
    const leadId = String(body.lead_id ?? ""), vendorId = String(body.vendor_id ?? "");
    if (!uuid.test(leadId) || !uuid.test(vendorId)) return reply({error:"Valid lead_id and vendor_id are required"},400,origin);
    const {data:lead,error:leadError} = await db.from("lead_inquiries")
      .select("id,consent_to_share").eq("id",leadId).eq("organization_id",org.id).maybeSingle();
    if (leadError) throw leadError;
    if (!lead) return reply({error:"Lead not found"},404,origin);
    const {data:vendor,error:vendorError} = await db.from("vendor_profiles")
      .select("id,verification_status,is_published,organizations!inner(status)")
      .eq("id",vendorId).maybeSingle();
    if (vendorError) throw vendorError;
    const vendorOrg = Array.isArray(vendor?.organizations) ? vendor.organizations[0] : vendor?.organizations;
    if (!vendor || !canHandoffLead({consentToShare:lead.consent_to_share,verificationStatus:vendor.verification_status,
      isPublished:vendor.is_published,organizationStatus:vendorOrg?.status})) {
      return reply({error:lead.consent_to_share !== true ? "Customer vendor-sharing consent is required" : "Vendor must be active, verified and published"},403,origin);
    }
    const {data:match,error:matchError} = await db.from("lead_vendor_matches").select("vendor_id")
      .eq("lead_id",leadId).eq("vendor_id",vendorId).maybeSingle();
    if (matchError) throw matchError;
    if (!match) return reply({error:"Vendor is not in this lead's matching results. Refresh matching first."},409,origin);
    // The database RPC locks the lead row and re-checks consent atomically,
    // preventing a concurrent consent withdrawal from racing this handoff.
    const {data:handoff,error:handoffError} = await db.rpc("create_lead_vendor_handoff",{
      p_lead_id:leadId,p_vendor_id:vendorId,p_actor_id:auth.user.id
    });
    if (handoffError) {
      if (handoffError.message?.includes("consent")) return reply({error:"Customer vendor-sharing consent is required"},403,origin);
      if (handoffError.message?.includes("Vendor")) return reply({error:"Vendor is no longer eligible for handoff"},403,origin);
      if (handoffError.message?.includes("matched")) return reply({error:"Vendor is not matched to this lead"},409,origin);
      throw handoffError;
    }
    return reply({ok:true,handoff:Array.isArray(handoff)?handoff[0]:handoff},201,origin);
  } catch (error) {
    console.error("admin-lead-handoff failed",error);
    return reply({error:"Unable to process lead handoff"},500,origin);
  }
});
