import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { canVendorViewHandoff } from "../_shared/lead-handoff.ts";

const allowedOrigins = new Set(["https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com"]);
const reply = (body: unknown, status: number, origin: string) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type":"application/json", "Cache-Control":"no-store", "Vary":"Origin",
    ...(origin && allowedOrigins.has(origin) ? {"Access-Control-Allow-Origin":origin} : {}),
    "Access-Control-Allow-Methods":"GET, OPTIONS",
    "Access-Control-Allow-Headers":"authorization, apikey, content-type" }
});
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") return new Response(null,{status:204,headers:{
    "Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type",
    ...(origin && allowedOrigins.has(origin)?{"Access-Control-Allow-Origin":origin}:{})}});
  if (req.method !== "GET") return reply({error:"Method not allowed"},405,origin);
  if (origin && !allowedOrigins.has(origin)) return reply({error:"Origin not allowed"},403,origin);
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
      .select("id,display_name,verification_status,is_published").eq("organization_id",member.organization_id).maybeSingle();
    if(vendorError) throw vendorError;
    if(!vendor||vendor.verification_status!=="verified"||vendor.is_published!==true) return reply({error:"Verified and published vendor profile required"},403,origin);
    const {data:handoffs,error:handoffError}=await db.from("lead_vendor_handoffs")
      .select("id,lead_id,status,created_at").eq("vendor_id",vendor.id).eq("status","active")
      .order("created_at",{ascending:false}).limit(100);
    if(handoffError) throw handoffError;
    const ids=(handoffs??[]).map((h:any)=>h.lead_id);
    if(!ids.length) return reply({ok:true,vendor,leads:[]},200,origin);
    const {data:leads,error:leadError}=await db.from("lead_inquiries")
      .select("id,full_name,phone,email,city,event_date,guest_count,budget_min,budget_max,currency_code,categories,message,created_at,consent_to_share")
      .eq("organization_id",(member as any).organization_id).in("id",ids).eq("consent_to_share",true)
      .order("created_at",{ascending:false});
    if(leadError) throw leadError;
    const activeIds=new Set((handoffs??[]).map((h:any)=>h.lead_id));
    const visible=(leads??[]).filter((lead:any)=>activeIds.has(lead.id));
    return reply({ok:true,vendor,leads:visible},200,origin);
  } catch(error) {
    console.error("vendor-lead-inbox failed",error);
    return reply({error:"Unable to load shared enquiries"},500,origin);
  }
});
