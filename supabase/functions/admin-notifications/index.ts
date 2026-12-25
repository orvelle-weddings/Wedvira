import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set(["https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com"]);
const isAllowedOrigin = (origin: string) => allowedOrigins.has(origin) || /^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/.test(origin);
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  const headers: Record<string,string> = {
    "Vary":"Origin","Access-Control-Allow-Methods":"GET, PATCH, OPTIONS",
    "Access-Control-Allow-Headers":"authorization, apikey, content-type",
    "Content-Type":"application/json","Cache-Control":"no-store"
  };
  if (isAllowedOrigin(origin)) headers["Access-Control-Allow-Origin"] = origin;
  if (req.method === "OPTIONS") return new Response("ok",{headers});
  if (!["GET","PATCH"].includes(req.method)) return new Response(JSON.stringify({error:"Method not allowed"}),{status:405,headers});
  if (origin && !isAllowedOrigin(origin)) return new Response(JSON.stringify({error:"Origin not allowed"}),{status:403,headers});
  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i,"");
  if (!token || token === authorization) return new Response(JSON.stringify({error:"Sign-in required"}),{status:401,headers});
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) throw new Error("Server configuration missing");
    const admin = createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:authData,error:authError} = await admin.auth.getUser(token);
    if (authError || !authData.user) return new Response(JSON.stringify({error:"Invalid session"}),{status:401,headers});
    const {data:org,error:orgError} = await admin.from("organizations").select("id,name,slug")
      .eq("slug","wedvira").eq("status","active").maybeSingle();
    if (orgError) throw orgError;
    if (!org) return new Response(JSON.stringify({error:"WEDVIRA workspace is not provisioned"}),{status:409,headers});
    const {data:membership,error:memberError} = await admin.from("organization_members").select("role")
      .eq("organization_id",org.id).eq("user_id",authData.user.id).maybeSingle();
    if (memberError) throw memberError;
    if (!membership || !["owner","admin","manager"].includes(membership.role))
      return new Response(JSON.stringify({error:"Permission denied"}),{status:403,headers});

    if (req.method === "PATCH") {
      const body = await req.json();
      const id = String(body.id ?? "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))
        return new Response(JSON.stringify({error:"Valid notification id required"}),{status:400,headers});
      const {data:item,error:retryError} = await admin.from("notification_outbox")
        .update({status:"queued",attempts:0,last_error:null,processed_at:null})
        .eq("id",id).eq("organization_id",org.id).in("status",["failed","partial","skipped"])
        .select("id,event_type,status,scheduled_for").maybeSingle();
      if (retryError) throw retryError;
      if (!item) return new Response(JSON.stringify({error:"Notification not found or not eligible for retry"}),{status:404,headers});
      return new Response(JSON.stringify({ok:true,notification:item}),{status:200,headers});
    }

    const params = new URL(req.url).searchParams;
    const requested = Number(params.get("limit") ?? "50");
    const limit = Number.isInteger(requested) ? Math.min(Math.max(requested,1),100) : 50;
    const {data:items,error:listError} = await admin.from("notification_outbox")
      .select("id,lead_id,event_type,channels,status,attempts,last_error,scheduled_for,created_at,processed_at,payload")
      .eq("organization_id",org.id).order("created_at",{ascending:false}).limit(limit);
    if (listError) throw listError;
    const {data:counts,error:countError} = await admin.from("notification_outbox")
      .select("status").eq("organization_id",org.id);
    if (countError) throw countError;
    const summary = {queued:0,processing:0,sent:0,partial:0,failed:0,skipped:0};
    for (const row of counts ?? []) if (row.status in summary) summary[row.status as keyof typeof summary]++;
    return new Response(JSON.stringify({ok:true,organization:org,summary,notifications:items ?? []}),{status:200,headers});
  } catch (error) {
    console.error("admin-notifications failed",error);
    return new Response(JSON.stringify({error:"Unable to process notification queue"}),{status:500,headers});
  }
});