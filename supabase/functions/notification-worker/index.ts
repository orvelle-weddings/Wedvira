import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { notificationIdempotencyKey, withUncertainChannel } from "../_shared/notification-idempotency.ts";

const origins = new Set(["https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com"]);
const json = (body: unknown, status=200, headers: Record<string,string>={}) =>
  new Response(JSON.stringify(body),{status,headers:{...headers,"Content-Type":"application/json","Cache-Control":"no-store"}});
Deno.serve(async (req: Request) => {
  const origin=req.headers.get("origin")??"";
  const headers:Record<string,string>={"Vary":"Origin","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type"};
  if(origins.has(origin)) headers["Access-Control-Allow-Origin"]=origin;
  if(req.method==="OPTIONS") return new Response("ok",{headers});
  if(req.method!=="POST") return json({error:"Method not allowed"},405,headers);
  if(origin&&!origins.has(origin)) return json({error:"Origin not allowed"},403,headers);
  const authorization=req.headers.get("Authorization")??"";
  const token=authorization.replace(/^Bearer\s+/i,"");
  if(!token||token===authorization) return json({error:"Sign-in required"},401,headers);
  try {
    const url=Deno.env.get("SUPABASE_URL"), serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if(!url||!serviceKey) throw new Error("Server configuration missing");
    const db=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:auth,error:authErr}=await db.auth.getUser(token);
    if(authErr||!auth.user) return json({error:"Invalid session"},401,headers);
    const {data:org,error:orgErr}=await db.from("organizations").select("id")
      .eq("slug","wedvira").eq("status","active").maybeSingle();
    if(orgErr) throw orgErr;
    if(!org) return json({error:"WEDVIRA workspace not found"},409,headers);
    const {data:member,error:memberErr}=await db.from("organization_members").select("role")
      .eq("organization_id",org.id).eq("user_id",auth.user.id).maybeSingle();
    if(memberErr) throw memberErr;
    if(!member||!["owner","admin","manager"].includes(member.role)) return json({error:"Permission denied"},403,headers);

    const body=await req.json().catch(()=>({}));
    const limit=Math.min(Math.max(Number(body.limit)||10,1),25);
    const now=new Date().toISOString();
    const staleBefore=new Date(Date.now()-15*60*1000).toISOString();
    const {data:jobs,error:jobsErr}=await db.from("notification_outbox")
      .select("id,lead_id,event_type,channels,payload,attempts,scheduled_for,locked_at")
      .eq("organization_id",org.id).or("status.eq.queued,and(status.eq.processing,locked_at.is.null),and(status.eq.processing,locked_at.lt."+staleBefore+")").or("scheduled_for.is.null,scheduled_for.lte."+now)
      .order("created_at",{ascending:true}).limit(limit);
    if(jobsErr) throw jobsErr;
    const summary={claimed:0,sent:0,partial:0,failed:0,waiting_for_config:0,results:[] as unknown[]};

    const resendKey=Deno.env.get("RESEND_API_KEY");
    const fromEmail=Deno.env.get("WEDVIRA_FROM_EMAIL");
    const adminEmail=Deno.env.get("WEDVIRA_ADMIN_EMAIL");
    const waToken=Deno.env.get("WHATSAPP_ACCESS_TOKEN");
    const waPhoneId=Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");
    const adminPhone=Deno.env.get("WEDVIRA_ADMIN_WHATSAPP");
    const emailReady=!!(resendKey&&fromEmail&&adminEmail);
    const whatsappReady=!!(waToken&&waPhoneId&&adminPhone);

    for(const job of jobs??[]) {
      const requestedChannels=Array.isArray(job.channels)?job.channels.filter((c:string)=>["email","whatsapp"].includes(c)):[];
      const payload=(job.payload&&typeof job.payload==="object"&&!Array.isArray(job.payload)?job.payload:{}) as Record<string,unknown>;
      const delivered=Array.isArray(payload._wedvira_delivered_channels)
        ? payload._wedvira_delivered_channels.filter((c:unknown)=>typeof c==="string") as string[] : [];
      let uncertain=Array.isArray(payload._wedvira_uncertain_channels)
        ? payload._wedvira_uncertain_channels.filter((c:unknown)=>typeof c==="string") as string[] : [];
      const pendingChannels=requestedChannels.filter((channel:string)=>!delivered.includes(channel)&&!uncertain.includes(channel));
      const readyChannels=pendingChannels.filter((channel:string)=>
        (channel==="email"&&emailReady)||(channel==="whatsapp"&&whatsappReady));
      if(readyChannels.length===0) {
        summary.waiting_for_config++;
        summary.results.push({id:job.id,status:"waiting_for_config",pending_channels:pendingChannels,attempts_unchanged:true});
        continue;
      }
      const {data:claimed,error:claimErr}=await db.from("notification_outbox")
        .update({status:"processing",locked_at:now,attempts:job.attempts+1,last_error:null,processed_at:null})
        .eq("id",job.id).or("status.eq.queued,and(status.eq.processing,locked_at.is.null),and(status.eq.processing,locked_at.lt."+staleBefore+")").select("id").maybeSingle();
      if(claimErr) throw claimErr;
      if(!claimed) continue;
      summary.claimed++;
      const title=job.event_type==="follow_up_due"?"Lead follow-up due":"New WEDVIRA wedding enquiry";
      const lines=[
        title,
        "Name: "+(payload.name??"Not provided"),
        "City: "+(payload.city??"Not provided"),
        "Event date: "+(payload.event_date??"Not provided"),
        "Categories: "+(Array.isArray(payload.categories)?payload.categories.join(", "):"Not provided"),
        job.event_type==="follow_up_due"?"Follow-up: "+(payload.follow_up_at??job.scheduled_for??"Due now"):"",
        "Lead ID: "+job.lead_id
      ].filter(Boolean);
      const message=lines.join("\n");
      const errors:string[]=[];
      const newlyDelivered:string[]=[];
      const newlyUncertain:string[]=[];
      let attempted=0;
      if(readyChannels.includes("email")&&adminEmail&&fromEmail&&resendKey) {
        attempted++;
        try {
          const res=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+resendKey,"Content-Type":"application/json","Idempotency-Key":notificationIdempotencyKey(job.id,"email")},body:JSON.stringify({from:fromEmail,to:[adminEmail],subject:title,text:message})});
          if(!res.ok) throw new Error("Resend HTTP "+res.status);
          newlyDelivered.push("email");
        } catch(e) { errors.push("email: "+String(e).slice(0,250)); }
      }
      if(readyChannels.includes("whatsapp")&&adminPhone&&waToken&&waPhoneId) {
        // Persist an at-most-once reservation before contacting WhatsApp. If the
        // worker crashes after provider acceptance (or before the response is
        // observed), the stale-job retry will not send this channel again.
        const reservedPayload=withUncertainChannel(payload,"whatsapp");
        uncertain=reservedPayload._wedvira_uncertain_channels as string[];
        const {error:reserveErr}=await db.from("notification_outbox")
          .update({payload:reservedPayload})
          .eq("id",job.id).eq("status","processing");
        if(reserveErr) throw reserveErr;
        attempted++;
        try {
          const res=await fetch("https://graph.facebook.com/v21.0/"+encodeURIComponent(waPhoneId)+"/messages",{method:"POST",headers:{"Authorization":"Bearer "+waToken,"Content-Type":"application/json"},body:JSON.stringify({messaging_product:"whatsapp",recipient_type:"individual",to:adminPhone,type:"text",text:{preview_url:false,body:message}})});
          if(!res.ok) throw new Error("WhatsApp HTTP "+res.status);
          uncertain=uncertain.filter((channel:string)=>channel!=="whatsapp");
          newlyDelivered.push("whatsapp");
        } catch(e) { newlyUncertain.push("whatsapp"); errors.push("whatsapp delivery outcome is uncertain; automatic retry suppressed: "+String(e).slice(0,200)); }
      }
      const allDelivered=[...new Set([...delivered,...newlyDelivered])];
      const allUncertain=[...new Set([...uncertain,...newlyUncertain])];
      const remainingChannels=requestedChannels.filter((channel:string)=>!allDelivered.includes(channel)&&!allUncertain.includes(channel));
      const allDone=requestedChannels.length>0&&remainingChannels.length===0&&allUncertain.length===0;
      const hasPending=remainingChannels.length>0;
      let status:string;
      let retryAt:string|null=null;
      if(allDone) status="sent";
      else if(!hasPending) status=allDelivered.length>0?"partial":"failed";
      else if(job.attempts+1<5) {
        status="queued";
        const delayMinutes=Math.min(60,Math.pow(2,job.attempts)*5);
        retryAt=new Date(Date.now()+delayMinutes*60*1000).toISOString();
      } else status=allDelivered.length>0?"partial":"failed";
      const lastError=errors.length?errors.join("; "):hasPending?"Waiting for channel configuration":null;
      const nextPayload={...payload,_wedvira_delivered_channels:allDelivered,_wedvira_uncertain_channels:allUncertain};
      const {error:updateErr}=await db.from("notification_outbox").update({
        status,locked_at:null,last_error:lastError,scheduled_for:retryAt??job.scheduled_for,
        processed_at:(allDone||!hasPending)?new Date().toISOString():null,payload:nextPayload
      }).eq("id",job.id);
      if(updateErr) throw updateErr;
      if(status==="sent") summary.sent++;
      else if(status==="partial") summary.partial++;
      else if(status==="failed") summary.failed++;
      else summary.waiting_for_config++;
      summary.results.push({id:job.id,status,attempted_channels:attempted,successful_channels:newlyDelivered,pending_channels:remainingChannels,uncertain_channels:allUncertain,retry_at:retryAt,error:lastError});
    }
    return json({ok:true,summary},200,headers);
  } catch(e) {
    console.error("notification-worker error",e);
    return json({error:"Unable to process notification queue"},500,headers);
  }
});