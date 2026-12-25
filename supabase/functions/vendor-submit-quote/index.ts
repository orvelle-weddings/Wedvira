import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const allowedOrigins = new Set(["https://wedvira-preview.vercel.app","https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com"]);
const preview = /^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/;
const headers = (origin:string) => ({
  "Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin",
  "Access-Control-Allow-Methods":"GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":"authorization, apikey, content-type",
  ...(origin && (allowedOrigins.has(origin)||preview.test(origin)) ? {"Access-Control-Allow-Origin":origin} : {})
});
const reply=(body:unknown,status:number,origin:string)=>new Response(JSON.stringify(body),{status,headers:headers(origin)});
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("Origin")??"";
 if(req.method==="OPTIONS") return new Response(null,{status:204,headers:headers(origin)});
 if(!["GET","POST"].includes(req.method)) return reply({error:"Method not allowed"},405,origin);
 if(origin && !allowedOrigins.has(origin) && !preview.test(origin)) return reply({error:"Origin not allowed"},403,origin);
 const authHeader=req.headers.get("Authorization")??"",token=authHeader.replace(/^Bearer\s+/i,"");
 if(!token||token===authHeader) return reply({error:"Sign-in required"},401,origin);
 try{
  const url=Deno.env.get("SUPABASE_URL"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!service) throw new Error("Server configuration missing");
  const db=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:auth,error:authErr}=await db.auth.getUser(token);
  if(authErr||!auth.user) return reply({error:"Invalid session"},401,origin);
  const {data:members,error:memberErr}=await db.from("organization_members")
   .select("organization_id,role,organizations!inner(organization_type,status)")
   .eq("user_id",auth.user.id);
  if(memberErr) throw memberErr;
  const member=(members??[]).find((m:any)=>m.organizations?.organization_type==="vendor"&&m.organizations?.status==="active"&&["owner","admin","manager"].includes(m.role));
  if(!member) return reply({error:"Active vendor manager access required"},403,origin);
  const {data:profiles,error:profileErr}=await db.from("vendor_profiles").select("id,display_name")
   .eq("organization_id",member.organization_id)
   .eq("verification_status","verified").eq("is_published",true).limit(1);
  if(profileErr) throw profileErr;
  const vendor=profiles?.[0];
  if(!vendor) return reply({error:"Verified and published vendor profile required"},403,origin);
  if(req.method==="GET"){
   const {data:matches,error}=await db.from("enquiry_vendor_matches")
    .select("enquiry_id,status,assigned_at,enquiries!inner(id,subject,message,categories,status,created_at,wedding_projects!inner(title,event_date,city,venue_location,guest_count,budget_min,budget_max,currency))")
    .eq("vendor_id",vendor.id).order("assigned_at",{ascending:false}).limit(100);
   if(error) throw error;
   const enquiryRecord=(value:any)=>Array.isArray(value)?value[0]:value;
   const rows=(matches??[]).filter((m:any)=>{
    const enquiry=enquiryRecord(m.enquiries);
    return !!enquiry&&!["converted","closed"].includes(enquiry.status);
   });
   const ids=rows.map((m:any)=>m.enquiry_id);
   let quotes:any[]=[];
   if(ids.length){const {data,error:qerr}=await db.from("quotes").select("id,enquiry_id,version,amount,currency,status,valid_until,created_at").eq("vendor_id",vendor.id).in("enquiry_id",ids).order("created_at",{ascending:false});if(qerr)throw qerr;quotes= data??[];}
   return reply({vendor,enquiries:rows,quotes},200,origin);
  }
  const raw=await req.text();if(raw.length>12000)return reply({error:"Request too large"},413,origin);
  let body:any;try{body=JSON.parse(raw)}catch{return reply({error:"Invalid JSON"},400,origin)}
  const enquiryId=String(body.enquiry_id??"");
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const amount=Number(body.amount),currency=String(body.currency??"INR").toUpperCase();
  const exclusions=String(body.exclusions??"").trim();
  const validUntil=body.valid_until?String(body.valid_until):null;
  const scope=body.scope;
  if(!uuid.test(enquiryId)||!Number.isFinite(amount)||amount<0||amount>100000000||!["INR"].includes(currency))
   return reply({error:"Enter a valid enquiry and amount"},400,origin);
  if(!scope||typeof scope!=="object"||Array.isArray(scope))return reply({error:"Quote scope is required"},400,origin);
  if(JSON.stringify(scope).length>8000||exclusions.length>3000)return reply({error:"Scope or exclusions too long"},400,origin);
  if(validUntil&&!/^\d{4}-\d{2}-\d{2}$/.test(validUntil))return reply({error:"Invalid validity date"},400,origin);
  if(validUntil&&validUntil<new Date().toISOString().slice(0,10))return reply({error:"Validity date cannot be in the past"},400,origin);
  const {data:match,error:matchErr}=await db.from("enquiry_vendor_matches").select("enquiry_id,enquiries!inner(id,status)")
   .eq("enquiry_id",enquiryId).eq("vendor_id",vendor.id).maybeSingle();
  if(matchErr)throw matchErr;
  const matchedEnquiry=Array.isArray(match?.enquiries)?match.enquiries[0]:match?.enquiries;
  if(!match||!matchedEnquiry||["converted","closed"].includes(matchedEnquiry.status))return reply({error:"This enquiry is not assigned or is closed"},403,origin);
  const {data:prior,error:priorErr}=await db.from("quotes").select("version,status").eq("enquiry_id",enquiryId).eq("vendor_id",vendor.id).order("version",{ascending:false}).limit(1);
  if(priorErr)throw priorErr;
  if(prior?.[0]?.status==="accepted")return reply({error:"This enquiry already has an accepted quote"},409,origin);
  const version=(prior?.[0]?.version??0)+1;
  const {data:quote,error:insertErr}=await db.from("quotes").insert({
   enquiry_id:enquiryId,vendor_id:vendor.id,version,amount,currency,scope,exclusions:exclusions||null,
   valid_until:validUntil,status:"submitted",created_by:auth.user.id
  }).select("id,enquiry_id,version,amount,currency,scope,exclusions,valid_until,status,created_at").single();
  if(insertErr){if(insertErr.code==="23505")return reply({error:"A quote was submitted at the same time. Refresh and try again."},409,origin);throw insertErr;}
  return reply({ok:true,quote},201,origin);
 }catch(e){console.error("vendor-submit-quote",e);return reply({error:"Unable to process vendor quote"},500,origin)}
});