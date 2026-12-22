import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const allowed=new Set(["https://wedvira-preview.vercel.app","https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com"]);
const preview=/^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/;
const cors=(origin:string)=>({"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin","Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info, x-supabase-api-version",...(origin&&(allowed.has(origin)||preview.test(origin))?{"Access-Control-Allow-Origin":origin}:{})});
const out=(body:unknown,status:number,origin:string)=>new Response(JSON.stringify(body),{status,headers:cors(origin)});
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("Origin")??"";
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors(origin)});
 if(req.method!=="GET")return out({error:"Method not allowed"},405,origin);
 if(origin&&!allowed.has(origin)&&!preview.test(origin))return out({error:"Origin not allowed"},403,origin);
 const authHeader=req.headers.get("Authorization")??"",token=authHeader.replace(/^Bearer\s+/i,"");
 if(!token||token===authHeader)return out({error:"Sign in required"},401,origin);
 try{
  const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!key)throw new Error("Server configuration missing");
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:auth,error:authError}=await db.auth.getUser(token);
  if(authError||!auth.user)return out({error:"Invalid session"},401,origin);
  const {data:enquiries,error:eErr}=await db.from("enquiries").select("id,subject,message,status,created_at,wedding_project_id").eq("customer_id",auth.user.id).order("created_at",{ascending:false}).limit(100);
  if(eErr)throw eErr;
  const ids=(enquiries??[]).map(e=>e.id);
  if(!ids.length)return out({ok:true,quotes:[],count:0},200,origin);
  const {data:quotes,error:qErr}=await db.from("quotes").select("id,enquiry_id,vendor_id,version,amount,currency,scope,exclusions,valid_until,status,created_at").in("enquiry_id",ids).order("created_at",{ascending:false}).limit(200);
  if(qErr)throw qErr;
  const vendorIds=[...new Set((quotes??[]).map(q=>q.vendor_id))];
  const {data:vendors,error:vErr}=vendorIds.length?await db.from("vendor_profiles").select("id,display_name,primary_category").in("id",vendorIds):{data:[],error:null};
  if(vErr)throw vErr;
  const {data:projects,error:pErr}=await db.from("wedding_projects").select("id,title,event_date,city,venue_location").eq("customer_id",auth.user.id);
  if(pErr)throw pErr;
  const vendorMap=new Map((vendors??[]).map(v=>[v.id,v]));
  const enquiryMap=new Map((enquiries??[]).map(e=>[e.id,e]));
  const projectMap=new Map((projects??[]).map(p=>[p.id,p]));
  const result=(quotes??[]).map(q=>({ ...q,vendor:vendorMap.get(q.vendor_id)??null,enquiry:enquiryMap.get(q.enquiry_id)??null,project:projectMap.get(enquiryMap.get(q.enquiry_id)?.wedding_project_id)??null }));
  return out({ok:true,quotes:result,count:result.filter(q=>q.status==="submitted").length},200,origin);
 }catch(e){console.error("customer-quotes",e);return out({error:"Unable to load your quotes right now"},500,origin)}
});