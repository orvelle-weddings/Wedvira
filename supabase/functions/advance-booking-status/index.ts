import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const allowedOrigins=new Set(["https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com","https://wedvira-ihowvibcj-jivman09-6872.vercel.app"]);
const isAllowedOrigin = (origin:string) => allowedOrigins.has(origin) || /^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/.test(origin);
const headers=(origin:string)=>({"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type",...(origin&&isAllowedOrigin(origin)?{"Access-Control-Allow-Origin":origin}:{})});
const reply=(body:unknown,status:number,origin:string)=>new Response(JSON.stringify(body),{status,headers:headers(origin)});
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("Origin")??"";
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:headers(origin)});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405,origin);
 if(origin&&!isAllowedOrigin(origin))return reply({error:"Origin not allowed"},403,origin);
 const authHeader=req.headers.get("Authorization")??"";const token=authHeader.replace(/^Bearer\s+/i,"");
 if(!token||token===authHeader)return reply({error:"Sign in required"},401,origin);
 try{
  const raw=await req.text();if(raw.length>5000)return reply({error:"Request too large"},413,origin);
  let body:Record<string,unknown>;try{body=JSON.parse(raw);}catch{return reply({error:"Invalid JSON"},400,origin);}
  const bookingId=String(body.booking_id??""),action=String(body.action??"");
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if(!uuid.test(bookingId))return reply({error:"A valid booking_id is required"},400,origin);
  if(!["customer_cancel","vendor_start","vendor_complete"].includes(action))return reply({error:"Unsupported booking action"},400,origin);
  const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!url||!key)throw new Error("Server configuration missing");
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:auth,error:authError}=await db.auth.getUser(token);if(authError||!auth.user)return reply({error:"Invalid session"},401,origin);
  const {data,error}=await db.rpc("advance_wedvira_booking",{p_booking_id:bookingId,p_action:action,p_actor_user_id:auth.user.id});
  if(error){const status=error.code==="42501"?403:error.code==="P0002"?404:error.code==="22023"?409:500;if(status===500)console.error("advance-wedvira-booking RPC failed",error);return reply({error:status===500?"Unable to update booking right now":error.message},status,origin)}
  return reply(data,200,origin);
 }catch(error){console.error("advance-wedvira-booking failed",error);return reply({error:"Unable to update booking right now"},500,origin)}
});