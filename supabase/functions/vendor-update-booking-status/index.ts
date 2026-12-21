import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowed = new Set(["https://wedvira-preview.vercel.app","https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com"]);
const preview = /^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/;
const headers = (origin:string) => ({
  "Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin",
  "Access-Control-Allow-Methods":"GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":"authorization, apikey, content-type",
  ...(origin && (allowed.has(origin)||preview.test(origin)) ? {"Access-Control-Allow-Origin":origin} : {})
});
const reply = (body:unknown,status:number,origin:string) => new Response(JSON.stringify(body),{status,headers:headers(origin)});
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const transitions:Record<string,string[]> = {
  requested:["confirmed","cancelled"],
  confirmed:["in_progress","cancelled"],
  in_progress:["completed"]
};

Deno.serve(async(req:Request)=>{
  const origin=req.headers.get("Origin")??"";
  if(req.method==="OPTIONS") return new Response(null,{status:204,headers:headers(origin)});
  if(!["GET","POST"].includes(req.method)) return reply({error:"Method not allowed"},405,origin);
  if(origin && !allowed.has(origin) && !preview.test(origin)) return reply({error:"Origin not allowed"},403,origin);
  const authorization=req.headers.get("Authorization")??"",token=authorization.replace(/^Bearer\\s+/i,"");
  if(!token||token===authorization) return reply({error:"Sign in required"},401,origin);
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
    const {data:profiles,error:profileError}=await db.from("vendor_profiles").select("id,display_name,primary_category")
      .eq("organization_id",member.organization_id).limit(1);
    if(profileError) throw profileError;
    const vendor=profiles?.[0];
    if(!vendor) return reply({error:"Vendor profile not ready"},409,origin);

    if(req.method==="GET") {
      const {data:bookings,error}=await db.from("bookings")
        .select("id,booking_reference,event_date,agreed_amount,currency,status,created_at,project:wedding_projects(title,city)")
        .eq("vendor_id",vendor.id).order("created_at",{ascending:false}).limit(100);
      if(error) throw error;
      const ids=(bookings??[]).map((b:any)=>b.id);
      let events:any[]=[];
      if(ids.length) {
        const {data:eventRows,error:eventError}=await db.from("booking_events")
          .select("id,booking_id,event_type,description,created_at")
          .in("booking_id",ids).order("created_at",{ascending:false}).limit(500);
        if(eventError) throw eventError;
        events=eventRows??[];
      }
      return reply({ok:true,vendor,bookings:bookings??[],events},200,origin);
    }

    const raw=await req.text();
    if(raw.length>4000) return reply({error:"Request too large"},413,origin);
    let body:any; try{body=JSON.parse(raw)}catch{return reply({error:"Invalid JSON"},400,origin)}
    const bookingId=String(body.booking_id??""),nextStatus=String(body.status??"");
    if(!uuid.test(bookingId)||!["confirmed","in_progress","completed","cancelled"].includes(nextStatus))
      return reply({error:"Valid booking and status are required"},400,origin);
    const {data:booking,error:bookingError}=await db.from("bookings")
      .select("id,booking_reference,status,vendor_id").eq("id",bookingId).eq("vendor_id",vendor.id).maybeSingle();
    if(bookingError) throw bookingError;
    if(!booking) return reply({error:"Booking not found for this vendor"},404,origin);
    const allowedNext=transitions[booking.status]??[];
    if(!allowedNext.includes(nextStatus))
      return reply({error:`Status cannot move from ${booking.status} to ${nextStatus}`},409,origin);
    const {data:updated,error:updateError}=await db.from("bookings").update({status:nextStatus,updated_at:new Date().toISOString()})
      .eq("id",bookingId).eq("vendor_id",vendor.id).eq("status",booking.status)
      .select("id,booking_reference,status,updated_at").maybeSingle();
    if(updateError) throw updateError;
    if(!updated) return reply({error:"Booking changed in another session. Refresh and try again."},409,origin);
    const description=`Vendor updated booking status from ${booking.status.replaceAll("_"," ")} to ${nextStatus.replaceAll("_"," ")}.`;
    const {error:eventError}=await db.from("booking_events").insert({
      booking_id:bookingId,event_type:"status_changed",description,created_by:auth.user.id
    });
    if(eventError) {
      console.error("vendor-update-booking-status: activity insert failed",eventError);
      return reply({ok:true,booking:updated,warning:"Status updated, but the activity timeline could not be recorded. Please contact support."},200,origin);
    }
    return reply({ok:true,booking:updated},200,origin);
  } catch(error) {
    console.error("vendor-update-booking-status",error);
    return reply({error:"Unable to process booking update right now"},500,origin);
  }
});
