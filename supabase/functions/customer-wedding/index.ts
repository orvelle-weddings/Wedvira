import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set(["https://wedvira-preview.vercel.app","https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com","https://wedvira-manpdwwbv-jivman09-6872.vercel.app","https://wedvira-b2oriarhp-jivman09-6872.vercel.app","https://wedvira-new.vercel.app","https://wedvira-new-jivman09-6872.vercel.app"]);
const isAllowedOrigin = (origin:string) => allowedOrigins.has(origin) || /^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/.test(origin);
const out = (body: unknown, status: number, headers: Record<string,string>) =>
  new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") ?? "";
  const headers: Record<string,string> = {
    "Vary": "Origin", "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version",
    "Content-Type": "application/json", "Cache-Control": "no-store"
  };
  if (isAllowedOrigin(origin)) headers["Access-Control-Allow-Origin"] = origin;
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (!["GET","POST"].includes(req.method)) return out({ error: "Method not allowed" },405,headers);
  if (origin && !isAllowedOrigin(origin)) return out({ error: "Origin not allowed" },403,headers);

  try {
    const authorization = req.headers.get("Authorization") ?? "";
    const token = authorization.replace(/^Bearer\s+/i,"");
    if (!token || token === authorization) return out({ error: "Sign in required" },401,headers);
    const url = Deno.env.get("SUPABASE_URL"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !service) throw new Error("Server configuration missing");
    const db = createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data: auth,error: authError} = await db.auth.getUser(token);
    if (authError || !auth.user) return out({error:"Invalid session"},401,headers);
    const userId = auth.user.id;

    if (req.method === "GET") {
      const {data,error} = await db.from("wedding_bookings")
        .select("id,event_name,event_date,city,guest_count,budget_inr,requirements,booking_status,created_at")
        .eq("customer_id",userId).order("created_at",{ascending:false}).limit(100);
      if (error) throw error;
      return out({ok:true,bookings:data ?? []},200,headers);
    }

    const raw = await req.text();
    if (raw.length > 20000) return out({error:"Request too large"},413,headers);
    let body: Record<string,unknown>;
    try { body=JSON.parse(raw); } catch { return out({error:"Invalid request"},400,headers); }
    const event_name = String(body.event_name ?? "My Wedding").trim().slice(0,160);
    const city = body.city ? String(body.city).trim().slice(0,120) : null;
    const event_date = body.event_date ? String(body.event_date) : null;
    const guest_count = body.guest_count === null || body.guest_count === undefined || body.guest_count === "" ? null : Number(body.guest_count);
    const budget_inr = body.budget_inr === null || body.budget_inr === undefined || body.budget_inr === "" ? null : Number(body.budget_inr);
    if (event_name.length < 2) return out({error:"Enter an event name"},400,headers);
    if (event_date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(event_date)) return out({error:"Invalid event date"},400,headers);
      const d=new Date(event_date+"T00:00:00.000Z");
      if (Number.isNaN(d.getTime()) || d.toISOString().slice(0,10)!==event_date) return out({error:"Invalid calendar date"},400,headers);
    }
    if (guest_count !== null && (!Number.isInteger(guest_count) || guest_count < 1 || guest_count > 100000))
      return out({error:"Guest count must be between 1 and 100000"},400,headers);
    if (budget_inr !== null && (!Number.isSafeInteger(budget_inr) || budget_inr < 0))
      return out({error:"Enter a valid budget in INR"},400,headers);
    const requirements = body.requirements && typeof body.requirements === "object" && !Array.isArray(body.requirements) ? body.requirements : {};
    if (JSON.stringify(requirements).length > 10000) return out({error:"Requirements are too large"},413,headers);
    const category = String(body.category ?? "").trim().toLowerCase();
    const allowedCategories = new Set(["planner","venue","photography","videography","makeup","decor","catering","jewellery","mehendi","music","entertainment","other"]);
    if (!allowedCategories.has(category)) return out({error:"Choose a service category so we can match suitable vendors"},400,headers);

    let projectId:string|null=null, enquiryId:string|null=null;
    try {
      const {data:project,error:projectError}=await db.from("wedding_projects").insert({
        customer_id:userId,title:event_name,event_date,city,guest_count,
        budget_min:budget_inr,budget_max:budget_inr,currency:"INR",status:"planning"
      }).select("id").single();
      if(projectError)throw projectError;
      projectId=project.id;

      const note = typeof requirements.notes === "string" ? requirements.notes.trim().slice(0,3000) : "";
      const {data:enquiry,error:enquiryError}=await db.from("enquiries").insert({
        wedding_project_id:projectId,customer_id:userId,subject:event_name,
        message:note || ("Looking for "+category+" services for "+event_name),
        status:"new",source:"website"
      }).select("id").single();
      if(enquiryError)throw enquiryError;
      enquiryId=enquiry.id;

      const {data:vendors,error:vendorError}=await db.from("vendor_profiles")
        .select("id,primary_category,categories,organizations!inner(service_city,service_areas,status),vendor_services(category,is_active)")
        .eq("is_published",true).eq("verification_status","verified").eq("organizations.status","active");
      if(vendorError)throw vendorError;
      const norm=(v:unknown)=>String(v??"").trim().toLowerCase();
      const wantedCity=norm(city);
      const ranked=(vendors??[]).map((v:any)=>{
        const services=(v.vendor_services??[]).filter((s:any)=>s.is_active);
        const cats=[v.primary_category,...(v.categories??[]),...services.map((s:any)=>s.category)].map(norm);
        const categoryHit=cats.some((c:string)=>c===category||c.includes(category)||category.includes(c));
        const orgData=Array.isArray(v.organizations)?v.organizations[0]:v.organizations;
        const areas=(orgData?.service_areas??[]).map(norm);
        const cityHit=!!wantedCity&&(norm(orgData?.service_city)===wantedCity||areas.includes(wantedCity));
        const score=(categoryHit?70:0)+(cityHit?30:0);
        return {vendor_id:v.id,score,reasons:{matching_categories:categoryHit?[category]:[],location_match:cityHit,date_availability:"needs_confirmation"}};
      }).filter((x:any)=>x.score>0).sort((a:any,b:any)=>b.score-a.score).slice(0,30);

      if(ranked.length){
        const rows=ranked.map((x:any)=>({enquiry_id:enquiryId,vendor_id:x.vendor_id,status:"invited"}));
        const {error:matchError}=await db.from("enquiry_vendor_matches").upsert(rows,{onConflict:"enquiry_id,vendor_id"});
        if(matchError)throw matchError;
      }

      const {data:booking,error:bookingError}=await db.from("wedding_bookings").insert({
        customer_id:userId,event_name,event_date,city,guest_count,budget_inr,
        requirements:{...requirements,service_category:category,project_id:projectId,enquiry_id:enquiryId},
        booking_status:"enquiry"
      }).select("id,event_name,event_date,city,guest_count,budget_inr,requirements,booking_status,created_at").single();
      if(bookingError)throw bookingError;
      return out({ok:true,booking,enquiry_id:enquiryId,matched_vendors:ranked.length,message:ranked.length
        ? "Your wedding enquiry is live. Matched vendors can now prepare quotes."
        : "Your wedding plan is saved. No published vendor currently matches this category and city; WEDVIRA will review it."},201,headers);
    } catch(error) {
      // Roll back dependent match rows before removing their parent enquiry.
      if(enquiryId) {
        await db.from("enquiry_vendor_matches").delete().eq("enquiry_id",enquiryId);
        await db.from("enquiries").delete().eq("id",enquiryId);
      }
      if(projectId) await db.from("wedding_projects").delete().eq("id",projectId);
      throw error;
    }
  } catch (error) {
    console.error("customer-wedding failed",error);
    return out({error:"Unable to process your wedding request right now"},500,headers);
  }
});