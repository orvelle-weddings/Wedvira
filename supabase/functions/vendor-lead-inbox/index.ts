import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { canVendorViewHandoff } from "../_shared/lead-handoff.ts";

const allowedOrigins = new Set(["https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com"]);
const isAllowedOrigin = (origin: string) => allowedOrigins.has(origin) || /^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/.test(origin);
const reply = (body: unknown, status: number, origin: string) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type":"application/json", "Cache-Control":"no-store", "Vary":"Origin",
    ...(origin && isAllowedOrigin(origin) ? {"Access-Control-Allow-Origin":origin} : {}),
    "Access-Control-Allow-Methods":"GET, OPTIONS",
    "Access-Control-Allow-Headers":"authorization, apikey, content-type" }
});
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") return new Response(null,{status:204,headers:{
    "Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type",
    ...(origin && isAllowedOrigin(origin)?{"Access-Control-Allow-Origin":origin}:{})}});
  if (req.method !== "GET") return reply({error:"Method not allowed"},405,origin);
  if (origin && !isAllowedOrigin(origin)) return reply({error:"Origin not allowed"},403,origin);
  const authHeader=req.headers.get("Authorization")??"", token=authHeader.replace(/^Bearer\s+/i,"");
  if(!token||token===authHeader) return reply({error:"Sign-in required"},401,origin);
  try {
    const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if(!url||!key) throw new Error("Server configuration missing");
    const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:auth,error:authError}=await db.auth.getUser(token);
    if(authError||!auth.user) return reply({error:"Invalid session"},401,origin);
    const {data:members,error:memberError}=await db.from("organization_members")
      .select("organization_id,role,organizations!inner(organization_type,status)")
      .eq("user_id",auth.user.id);
    if(memberError) throw memberError;
    const member=(members??[]).find((m:any)=>m.organizations?.organization_type==="vendor"&&m.organizations?.status==="active"&&["owner","admin","manager"].includes(m.role));
    if(!member) return reply({error:"Active vendor manager access required"},403,origin);
    const {data:vendor,error:vendorError}=await db.from("vendor_profiles")
      .select("id,display_name,verification_status,is_published,organizations!inner(organization_type,status)")
      .eq("organization_id",member.organization_id).eq("verification_status","verified")
      .eq("is_published",true).eq("organizations.organization_type","vendor")
      .eq("organizations.status","active").maybeSingle();
    if(vendorError) throw vendorError;
    if(!vendor) return reply({error:"Verified and published vendor profile required"},403,origin);

    // Fetch handoffs, vendor eligibility and current consented lead details in
    // one PostgREST statement. This avoids a stale multi-query authorization
    // window if consent is withdrawn or the vendor is unpublished mid-request.
    const {data:handoffs,error:handoffError}=await db.from("lead_vendor_handoffs")
      .select("id,lead_id,status,created_at,lead_inquiries!inner(id,full_name,phone,email,city,event_date,guest_count,budget_min,budget_max,currency_code,categories,message,event_details,created_at,consent_to_share),vendor_profiles!inner(id,verification_status,is_published,organizations!inner(organization_type,status))")
      .eq("vendor_id",vendor.id).eq("status","active")
      .eq("lead_inquiries.consent_to_share",true)
      .eq("vendor_profiles.verification_status","verified").eq("vendor_profiles.is_published",true)
      .eq("vendor_profiles.organizations.organization_type","vendor")
      .eq("vendor_profiles.organizations.status","active")
      .order("created_at",{ascending:false}).limit(100);
    if(handoffError) throw handoffError;
    const leads=(handoffs??[]).map((handoff:any)=>handoff.lead_inquiries);
    return reply({ok:true,vendor,leads},200,origin);
  } catch(error) {
    console.error("vendor-lead-inbox failed",error);
    return reply({error:"Unable to load shared enquiries"},500,origin);
  }
});
