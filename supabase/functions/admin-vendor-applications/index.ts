import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set(["https://wedvira-preview.vercel.app","https://wedvira-4ymabne3u-jivman09-6872.vercel.app","https://wedvira-gpbvyquu3-jivman09-6872.vercel.app","https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com","https://wedvira-ozel3jijx-jivman09-6872.vercel.app"]);
const isAllowedOrigin = (origin: string) => allowedOrigins.has(origin) || /^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/.test(origin);
const respond = (body: unknown, status: number, headers: Record<string,string>) =>
  new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  const headers: Record<string,string> = {
    "Vary":"Origin","Access-Control-Allow-Methods":"GET, PATCH, OPTIONS",
    "Access-Control-Allow-Headers":"authorization, apikey, content-type",
    "Content-Type":"application/json","Cache-Control":"no-store"
  };
  if (isAllowedOrigin(origin)) headers["Access-Control-Allow-Origin"] = origin;
  if (req.method === "OPTIONS") return new Response("ok",{headers});
  if (!["GET","PATCH"].includes(req.method)) return respond({error:"Method not allowed"},405,headers);
  if (origin && !isAllowedOrigin(origin)) return respond({error:"Origin not allowed"},403,headers);

  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i,"");
  if (!token || token === authorization) return respond({error:"Sign-in required"},401,headers);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) throw new Error("Server configuration missing");
    const admin = createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:authData,error:authError} = await admin.auth.getUser(token);
    if (authError || !authData.user) return respond({error:"Invalid session"},401,headers);

    const {data:org,error:orgError} = await admin.from("organizations").select("id")
      .eq("slug","wedvira").eq("organization_type","platform").eq("status","active").maybeSingle();
    if (orgError) throw orgError;
    if (!org) return respond({error:"Platform workspace not found"},409,headers);
    const {data:member,error:memberError} = await admin.from("organization_members").select("role")
      .eq("organization_id",org.id).eq("user_id",authData.user.id).maybeSingle();
    if (memberError) throw memberError;
    if (!member || !["owner","admin"].includes(member.role)) return respond({error:"Only platform owners/admins can review vendor applications"},403,headers);

    if (req.method === "PATCH") {
      const raw = await req.text();
      if (raw.length > 4000) return respond({error:"Request too large"},413,headers);
      let body: Record<string,unknown>;
      try { body = JSON.parse(raw); } catch { return respond({error:"Invalid JSON"},400,headers); }
      const id = String(body.application_id ?? "");
      const decision = String(body.decision ?? "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))
        return respond({error:"Valid application_id required"},400,headers);
      if (!["approved","rejected","under_review"].includes(decision))
        return respond({error:"Decision must be approved, rejected or under_review"},400,headers);
      const {data,error:resultError} = await admin.rpc("review_vendor_application",{
        p_application_id:id,p_decision:decision,p_reviewer_id:authData.user.id
      });
      if (resultError) {
        const msg = resultError.message ?? "";
        if (msg.includes("not found")) return respond({error:"Application not found"},404,headers);
        if (msg.includes("Not authorized")) return respond({error:"Permission denied"},403,headers);
        if (msg.includes("already finalized")) return respond({error:"Application is already finalized"},409,headers);
        if (msg.includes("Invalid review")) return respond({error:"Invalid decision"},400,headers);
        throw resultError;
      }
      return respond({ok:true,result:data},200,headers);
    }

    const params = new URL(req.url).searchParams;
    const requested = Number(params.get("limit") ?? "50");
    const limit = Number.isInteger(requested) ? Math.min(Math.max(requested,1),100) : 50;
    const status = params.get("status");
    let query = admin.from("vendor_applications")
      .select("id,user_id,business_name,category,city,phone,portfolio_url,application_status,created_at",{count:"exact"})
      .order("created_at",{ascending:false}).limit(limit);
    if (status && ["pending","under_review","approved","rejected"].includes(status)) query = query.eq("application_status",status);
    const {data:applications,error,count} = await query;
    if (error) throw error;
    return respond({ok:true,total:count ?? 0,applications:applications ?? []},200,headers);
  } catch (error) {
    console.error("admin-vendor-applications failed",error);
    return respond({error:"Unable to process vendor applications"},500,headers);
  }
});