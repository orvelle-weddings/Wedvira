import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const allowed=new Set(["https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com"]);
const preview=/^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/;
const cors=(o:string)=>({"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type",...(o&&(allowed.has(o)||preview.test(o))?{"Access-Control-Allow-Origin":o}:{})});
const res=(b:unknown,s:number,o:string)=>new Response(JSON.stringify(b),{status:s,headers:cors(o)});
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("Origin")??"";
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors(origin)});
 if(!["GET","POST"].includes(req.method))return res({error:"Method not allowed"},405,origin);
 if(origin&&!allowed.has(origin)&&!preview.test(origin))return res({error:"Origin not allowed"},403,origin);
 const h=req.headers.get("Authorization")??"",token=h.replace(/^Bearer\s+/i,"");
 if(!token||token===h)return res({error:"Sign in required"},401,origin);
 try{
  const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!key)throw new Error("Server configuration missing");
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:auth,error:ae}=await db.auth.getUser(token);
  if(ae||!auth.user)return res({error:"Invalid session"},401,origin);
  const uid=auth.user.id;
  if(req.method==="POST"){
   const body=await req.json().catch(()=>({}));
   const keys=Array.isArray(body.keys)?[...new Set(body.keys.filter((x:unknown)=>typeof x==="string"&&/^(event|quote|assignment):[A-Za-z0-9-]{1,150}$/.test(x)))] : [];
   if(!keys.length||keys.length>100)return res({error:"Provide between 1 and 100 valid notification keys"},400,origin);
   const rows=keys.map((notification_key:string)=>({user_id:uid,notification_key,read_at:new Date().toISOString()}));
   const {error}=await db.from("user_notification_reads").upsert(rows,{onConflict:"user_id,notification_key"});
   if(error)throw error;
   return res({ok:true,marked_read:keys.length},200,origin);
  }
  const {data:members,error:me}=await db.from("organization_members").select("organization_id,role,organizations(organization_type,status)").eq("user_id",uid);
  if(me)throw me;
  const vendorOrgIds=(members??[]).filter((m:any)=>m.organizations?.organization_type==="vendor"&&m.organizations?.status==="active"&&["owner","admin","manager"].includes(m.role)).map((m:any)=>m.organization_id);
  let vendorIds:string[]=[];
  if(vendorOrgIds.length){const {data:v,error}=await db.from("vendor_profiles").select("id").in("organization_id",vendorOrgIds);if(error)throw error;vendorIds=(v??[]).map((x:any)=>x.id)}
  const {data:customerBookings,error:cb}=await db.from("bookings").select("id,booking_reference,status,created_at,vendor_id,customer_id").eq("customer_id",uid).order("created_at",{ascending:false}).limit(100);
  if(cb)throw cb;
  const {data:vendorBookings,error:vb}=vendorIds.length?await db.from("bookings").select("id,booking_reference,status,created_at,customer_id,vendor_id").in("vendor_id",vendorIds).order("created_at",{ascending:false}).limit(100):{data:[],error:null};
  if(vb)throw vb;
  const bookingMap=new Map([...(customerBookings??[]),...(vendorBookings??[])].map((b:any)=>[b.id,b]));
  const ids=[...bookingMap.keys()];
  const ev=ids.length?await db.from("booking_events").select("id,booking_id,event_type,description,created_at").in("booking_id",ids).order("created_at",{ascending:false}).limit(100):{data:[],error:null};
  if(ev.error)throw ev.error;
  const titleMap:Record<string,string>={"quote_accepted":"Quote accepted","vendor_confirmed":"Booking confirmed","vendor_declined":"Booking declined","customer_cancelled":"Booking cancelled","vendor_started":"Service started","vendor_completed":"Service completed"};
  const notifications:any[]=(ev.data??[]).map((e:any)=>{const b=bookingMap.get(e.booking_id),isVendor=vendorIds.includes(b?.vendor_id)&&b?.customer_id!==uid;return{id:"event:"+e.id,type:e.event_type,title:titleMap[e.event_type]??"Wedding booking update",message:e.description,reference:b?.booking_reference??"Booking update",created_at:e.created_at,for_role:isVendor?"vendor":"customer"}});
  if(vendorIds.length){
   const {data:matches,error:ma}=await db.from("enquiry_vendor_matches").select("id,enquiry_id,status,assigned_at,enquiries!inner(id,subject,wedding_project_id,wedding_projects(title,event_date,city))").in("vendor_id",vendorIds).order("assigned_at",{ascending:false}).limit(100);
   if(ma)throw ma;
   const {data:submitted,error:sq}=await db.from("quotes").select("enquiry_id,status").in("vendor_id",vendorIds);
   if(sq)throw sq;
   const quoteByEnquiry=new Map((submitted??[]).map((q:any)=>[q.enquiry_id,q.status]));
   for(const m of matches??[]){if(["assigned","invited"].includes(m.status)&&!quoteByEnquiry.has(m.enquiry_id)){const e=m.enquiries,project=e?.wedding_projects;notifications.push({id:"assignment:"+m.id,type:"new_enquiry_assigned",title:"New wedding enquiry assigned",message:"A new request"+(e?.subject?" — "+e.subject:"")+(project?.title?" for "+project.title:"")+(project?.city?" in "+project.city:"")+". Review the details and send your proposal.",reference:"Vendor request",created_at:m.assigned_at,for_role:"vendor"})}}
  }
  notifications.sort((a,b)=>new Date(b.created_at).getTime()-new Date(a.created_at).getTime());
  const limited=notifications.slice(0,100),keys=limited.map(n=>n.id);
  const {data:reads,error:re}=keys.length?await db.from("user_notification_reads").select("notification_key,read_at").eq("user_id",uid).in("notification_key",keys):{data:[],error:null};
  if(re)throw re;
  const readMap=new Map((reads??[]).map((x:any)=>[x.notification_key,x.read_at]));
  const final=limited.map(n=>({...n,read_at:readMap.get(n.id)??null,is_read:readMap.has(n.id)}));
  return res({ok:true,notifications:final,count:final.length,unread_count:final.filter(n=>!n.is_read).length},200,origin);
 }catch(e){console.error("notification-inbox",e);return res({error:"Unable to load activity right now"},500,origin)}
});