import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const allowed = new Set(["https://wedvira-preview.vercel.app","https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com","https://wedvira-ozel3jijx-jivman09-6872.vercel.app"]);
const isAllowedOrigin = (origin: string) => allowed.has(origin) || /^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/.test(origin);
Deno.serve(async (req: Request) => {
  const origin=req.headers.get("origin")??"";
  const headers:Record<string,string>={"Vary":"Origin","Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type","Content-Type":"application/json","Cache-Control":"no-store"};
  if(isAllowedOrigin(origin)) headers["Access-Control-Allow-Origin"]=origin;
  const respond=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
  if(req.method==="OPTIONS") return new Response("ok",{headers});
  if(origin&&!isAllowedOrigin(origin)) return respond({error:"Origin not allowed"},403);
  if(req.method!=="GET") return respond({error:"Method not allowed"},405);
  const token=(req.headers.get("Authorization")??"").replace(/^Bearer\s+/i,"");
  if(!token) return respond({error:"Sign-in required"},401);
  try {
    const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if(!url||!key) return respond({error:"Server configuration missing"},503);
    const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:auth,error:authError}=await db.auth.getUser(token);
    if(authError||!auth.user) return respond({error:"Invalid session"},401);
    const {data:org,error:orgError}=await db.from("organizations").select("id").eq("slug","wedvira").eq("organization_type","platform").eq("status","active").maybeSingle();
    if(orgError) throw orgError;
    if(!org) return respond({error:"Platform workspace unavailable"},409);
    const {data:member,error:memberError}=await db.from("organization_members").select("role").eq("organization_id",org.id).eq("user_id",auth.user.id).maybeSingle();
    if(memberError) throw memberError;
    if(!member||!["owner","admin"].includes(member.role)) return respond({error:"Platform admin access required"},403);
    const tables=["vendor_applications","vendor_profiles","lead_inquiries","enquiries","bookings","subscriptions","payment_records"];
    const results=await Promise.all(tables.map(async table=>{
      const {count,error}=await db.from(table).select("*",{count:"exact",head:true});
      if(error) throw new Error("Dashboard metric unavailable: "+table);
      return [table,count??0] as const;
    }));
    const metrics=Object.fromEntries(results);
    const {data:applications,error:appError}=await db.from("vendor_applications").select("application_status").order("created_at",{ascending:false}).limit(200);
    if(appError) throw appError;
    const breakdown:Record<string,number>={pending:0,under_review:0,approved:0,rejected:0};
    for(const row of applications??[]) if(row.application_status in breakdown) breakdown[row.application_status]++;
    const {count:publishedCount,error:publishedError}=await db.from("vendor_profiles").select("id",{count:"exact",head:true}).eq("is_published",true).eq("verification_status","verified");
    if(publishedError) throw publishedError;
    return respond({ok:true,generated_at:new Date().toISOString(),metrics,application_status_counts:breakdown,verified_published_vendors:publishedCount??0});
  } catch(error) {
    console.error("admin-dashboard failed",error);
    return respond({error:"Unable to load admin dashboard"},500);
  }
});