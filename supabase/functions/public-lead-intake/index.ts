import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { shouldRunVendorMatching } from "./consent.ts";
import { normalizeWeddingCategories } from "../../../src/lib/wedvira-categories.ts";
const allowedOrigins = new Set(["https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com","https://wedvira-new.vercel.app","https://wedvira-new-jivman09-6872.vercel.app"]);
const isAllowedOrigin = (origin: string) => allowedOrigins.has(origin) || /^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/.test(origin);
const reply=(body:unknown,status:number,headers:Record<string,string>)=>new Response(JSON.stringify(body),{status,headers});
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin")??"";
 const headers:Record<string,string>={"Vary":"Origin","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"content-type, apikey","Access-Control-Max-Age":"86400","Content-Type":"application/json","Cache-Control":"no-store"};
 if(isAllowedOrigin(origin))headers["Access-Control-Allow-Origin"]=origin;
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405,headers);
 if(origin&&!isAllowedOrigin(origin))return reply({error:"Origin not allowed"},403,headers);
 try{
  const raw=await req.text();if(raw.length>20000)return reply({error:"Enquiry is too large."},413,headers);
  let body:Record<string,unknown>;try{body=JSON.parse(raw)}catch{return reply({error:"Invalid request."},400,headers)}
  if(body.website)return reply({ok:true},200,headers);
  const supabaseUrl=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!supabaseUrl||!serviceKey)throw new Error("Server configuration missing");
  const supabase=createClient(supabaseUrl,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const ip=req.headers.get("cf-connecting-ip")??req.headers.get("x-real-ip")??(req.headers.get("x-forwarded-for")??"").split(",")[0].trim();
  if(ip){const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ip));const ipHash=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");const{data:allowed,error}=await supabase.rpc("consume_lead_intake_rate_limit",{p_ip_hash:ipHash,p_limit:5,p_window_seconds:600});if(error)throw error;if(allowed!==true)return reply({error:"Too many enquiries. Please try again in a few minutes."},429,headers)}
  const full_name=String(body.full_name??body.name??"").trim(),phone=String(body.phone??"").trim();
  const email=body.email?String(body.email).trim().slice(0,254):null,city=body.city?String(body.city).trim().slice(0,120):null;
  const event_date=body.event_date?String(body.event_date):null;
  const guest_count=body.guest_count==null||body.guest_count===""?null:Number(body.guest_count);
  const budget_min=body.budget_min==null||body.budget_min===""?null:Number(body.budget_min);
  const budget_max=body.budget_max==null||body.budget_max===""?null:Number(body.budget_max);
  if(full_name.length<2||full_name.length>120||!/^[0-9+() -]{8,20}$/.test(phone))return reply({error:"Please provide a valid name and phone number."},400,headers);
  if(email&&!/^([^\s@]+)@([^\s@]+)\.([^\s@]+)$/.test(email))return reply({error:"Please provide a valid email address."},400,headers);
  if(event_date){if(!/^\d{4}-\d{2}-\d{2}$/.test(event_date))return reply({error:"Please provide a valid event date."},400,headers);const parsed=new Date(event_date+"T00:00:00.000Z");if(Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==event_date)return reply({error:"Please provide a real calendar date."},400,headers)}
  if((guest_count!==null&&(!Number.isInteger(guest_count)||guest_count<1||guest_count>100000))||(budget_min!==null&&(!Number.isFinite(budget_min)||budget_min<0))||(budget_max!==null&&(!Number.isFinite(budget_max)||budget_max<0))||(budget_min!==null&&budget_max!==null&&budget_max<budget_min))return reply({error:"Please check guest count and budget values."},400,headers);
  const consent_to_contact=body.consent_to_contact===true;
  if(!consent_to_contact)return reply({error:"Please confirm that WEDVIRA may contact you about this enquiry."},400,headers);
  const categories=Array.isArray(body.categories)?normalizeWeddingCategories(body.categories.slice(0,30).map(v=>String(v).slice(0,80))):[];
  const event_types=Array.isArray(body.event_types)?[...new Set(body.event_types.slice(0,20).map(v=>String(v).trim().slice(0,60)).filter(v=>v.length>0))]:[];
  const rawEventDetails=Array.isArray(body.event_details)?body.event_details.slice(0,20):[];
  const invalidEvent=rawEventDetails.some((item)=>{const value=item&&typeof item==="object"?item as Record<string,unknown>:{};const date=value.date?String(value.date):null;const guests=value.guest_count==null||value.guest_count===""?null:Number(value.guest_count);if(date){if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(date))return true;const parsed=new Date(date+"T00:00:00.000Z");if(Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==date)return true;}return guests!==null&&(!Number.isInteger(guests)||guests<1||guests>100000);});
  if(invalidEvent)return reply({error:"Please check each function's date and guest count."},400,headers);
  const event_details=rawEventDetails.map((item)=>{const value=item&&typeof item==="object"?item as Record<string,unknown>:{};const date=value.date?String(value.date):null;const guests=value.guest_count==null||value.guest_count===""?null:Number(value.guest_count);return{name:String(value.name??"").trim().slice(0,60),date,start_time:value.start_time?String(value.start_time).slice(0,5):null,end_time:value.end_time?String(value.end_time).slice(0,5):null,city:value.city?String(value.city).trim().slice(0,120):null,venue:value.venue?String(value.venue).trim().slice(0,180):null,guest_count:guests,special_requirements:value.special_requirements?String(value.special_requirements).trim().slice(0,1000):null};}).filter(item=>item.name.length>0);
  if(event_details.length>0&&event_types.length>0&&event_details.some(item=>!event_types.includes(item.name)))return reply({error:"Function details do not match selected functions."},400,headers);
  const country_code=String(body.country_code??"IN").toUpperCase().slice(0,3);
  const currencyMap:Record<string,string>={IN:"INR",US:"USD",GB:"GBP",AE:"AED",CA:"CAD",AU:"AUD",SG:"SGD"};
  const currency_code=String(body.currency_code??currencyMap[country_code]??"USD").toUpperCase().slice(0,3);
  const coordination_mode=body.coordination_mode==="direct_vendor"?"direct_vendor":"wedvira_assist";
  const consent_to_share=body.consent_to_share===true;
  const message=body.message?String(body.message).trim().slice(0,3000):null;
  const allowedSources=new Set(["wedvira_mobile_web","organic_google","referral","partner","vendor","whatsapp","direct","pwa","other"]);
  const requestedSource=String(body.source??"wedvira_mobile_web").slice(0,40),source=allowedSources.has(requestedSource)?requestedSource:"other";
  const referral_code=body.referral_code?String(body.referral_code).replace(/[^a-zA-Z0-9_-]/g,"").slice(0,40):null;
  const landing_path=body.landing_path?String(body.landing_path).slice(0,240):null;
  const utm_campaign=body.utm_campaign?String(body.utm_campaign).slice(0,120):null;
  const{data:org,error:orgError}=await supabase.from("organizations").select("id").eq("slug","wedvira").eq("status","active").maybeSingle();
  if(orgError)throw orgError;if(!org)return reply({error:"Enquiry service is temporarily unavailable."},503,headers);
  let duplicateQuery=supabase.from("lead_inquiries").select("id,created_at,consent_to_share").eq("organization_id",org.id).eq("phone",phone).ilike("full_name",full_name).gte("created_at",new Date(Date.now()-10*60*1000).toISOString()).order("created_at",{ascending:false}).limit(1);
  duplicateQuery=city===null?duplicateQuery.is("city",null):duplicateQuery.eq("city",city);
  duplicateQuery=event_date===null?duplicateQuery.is("event_date",null):duplicateQuery.eq("event_date",event_date);
  const{data:duplicate,error:duplicateError}=await duplicateQuery.maybeSingle();
  if(duplicateError)throw duplicateError;
  let leadRecord:{id:string;created_at:string};
  const isDuplicate=!!duplicate;
  if(duplicate){
   leadRecord={id:duplicate.id,created_at:duplicate.created_at};
   if(duplicate.consent_to_share!==consent_to_share){
    const{error:updateConsentError}=await supabase.from("lead_inquiries").update({consent_to_share}).eq("id",duplicate.id).eq("organization_id",org.id);
    if(updateConsentError)throw updateConsentError;
   }
  }else{
   const{data:createdLead,error:createError}=await supabase.from("lead_inquiries").insert({organization_id:org.id,full_name,phone,email,city,event_date,guest_count,budget_min,budget_max,categories,message,source,referral_code,landing_path,utm_campaign,country_code,currency_code,event_types,event_details,coordination_mode,consent_to_share,consent_to_contact}).select("id,created_at").single();
   if(createError)throw createError;
   leadRecord=createdLead;
  }
  // Automatically rank active, verified and published vendors after a new enquiry.
  // This stores internal matches only; it does not disclose customer details or contact vendors.
  let matched_count=0,matching_pending=false;
  if(!shouldRunVendorMatching(consent_to_share)){
   const{error:revokeError}=await supabase.from("lead_vendor_matches").delete().eq("lead_id",leadRecord.id);
   if(revokeError)throw revokeError;
  }else{
   try{
   const{data:vendors,error:vendorError}=await supabase.from("vendor_profiles")
    .select("id,display_name,primary_category,categories,starting_price,currency,organizations!inner(service_city,service_areas,status),vendor_services(id,category,price_from,currency,is_active)")
    .eq("is_published",true).eq("verification_status","verified").eq("organizations.status","active");
   if(vendorError)throw vendorError;
   const norm=(v:unknown)=>String(v??"").trim().toLowerCase();
   const requested=categories,wantedCity=norm(city),currency=norm(currency_code||"INR");
   const ranked=(vendors??[]).map((v:any)=>{
    const services=(v.vendor_services??[]).filter((s:any)=>s.is_active);
    const vendorCats=normalizeWeddingCategories([v.primary_category,...(v.categories??[]),...services.map((s:any)=>s.category)]);
    const hits=requested.filter((category:string)=>vendorCats.includes(category));
    const categoryScore=requested.length?Math.round(hits.length/requested.length*35):0;
    const orgData=Array.isArray(v.organizations)?v.organizations[0]:v.organizations;
    const areas=(orgData?.service_areas??[]).map(norm),vendorCity=norm(orgData?.service_city);
    const locationHit=!!wantedCity&&(vendorCity===wantedCity||areas.includes(wantedCity));
    const prices=[v.starting_price,...services.map((s:any)=>s.price_from)].filter((x:any)=>x!=null).map(Number);
    const sameCurrency=norm(v.currency||services[0]?.currency||"INR")===currency;
    let budgetScore=0;
    if(budget_max==null||prices.length===0)budgetScore=8;
    else if(sameCurrency&&prices.some((price:number)=>price<=budget_max&&(budget_min==null||price>=budget_min*0.5)))budgetScore=20;
    else if(!sameCurrency)budgetScore=5;
    const score=Math.min(100,categoryScore+(locationHit?30:0)+budgetScore);
    return{vendor_id:v.id,score,reasons:{matching_categories:hits,location_match:locationHit,budget_match:budgetScore===20?"within_range":budgetScore===8?"price_unknown":budgetScore===5?"currency_mismatch":"outside_range",date_availability:"needs_confirmation"}};
   }).filter((x:any)=>x.score>0 && (x.reasons.matching_categories.length>0 || x.reasons.location_match || x.reasons.budget_match==="within_range")).sort((a:any,b:any)=>b.score-a.score).slice(0,30);
   if(ranked.length){
    const rows=ranked.map((x:any)=>({lead_id:leadRecord.id,vendor_id:x.vendor_id,match_score:x.score,match_reasons:x.reasons,availability_status:"needs_confirmation",outreach_status:"not_contacted",updated_at:new Date().toISOString()}));
    const{error:matchError}=await supabase.from("lead_vendor_matches").upsert(rows,{onConflict:"lead_id,vendor_id"});
    if(matchError)throw matchError;
    matched_count=ranked.length;
   }
  }catch(matchError){matching_pending=true;console.error("automatic vendor matching deferred",matchError)}
  }
  return reply({ok:true,duplicate:isDuplicate,enquiry_id:leadRecord.id,created_at:leadRecord.created_at,matched_count,matching_pending,requires_consent:!shouldRunVendorMatching(consent_to_share)},isDuplicate?200:201,headers);
 }catch(error){console.error("public-lead-intake failed",error);return reply({error:"Unable to submit enquiry right now. Please try again or WhatsApp WEDVIRA."},500,headers)}
});