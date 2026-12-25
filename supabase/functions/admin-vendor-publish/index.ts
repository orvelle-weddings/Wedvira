import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const origins = new Set(["https://wedvira-cbg26wyz7-jivman09-6872.vercel.app","https://wedvira-gpbvyquu3-jivman09-6872.vercel.app","https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com","https://wedvira-ozel3jijx-jivman09-6872.vercel.app"]);
const isAllowedOrigin = (origin: string) => origins.has(origin) || /^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/.test(origin);
const send = (body: unknown, status: number, headers: Record<string,string>) =>
  new Response(JSON.stringify(body),{status,headers});

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  const headers: Record<string,string> = {
    "Vary":"Origin","Access-Control-Allow-Methods":"GET, PATCH, OPTIONS",
    "Access-Control-Allow-Headers":"authorization, apikey, content-type",
    "Content-Type":"application/json","Cache-Control":"no-store"
  };
  if (isAllowedOrigin(origin)) headers["Access-Control-Allow-Origin"] = origin;
  if (req.method === "OPTIONS") return new Response("ok",{headers});
  if (!["GET","PATCH"].includes(req.method)) return send({error:"Method not allowed"},405,headers);
  if (origin && !isAllowedOrigin(origin)) return send({error:"Origin not allowed"},403,headers);

  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i,"");
  if (!token || token === authorization) return send({error:"Sign-in required"},401,headers);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) throw new Error("Server configuration missing");
    const db = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:auth,error:authError} = await db.auth.getUser(token);
    if (authError || !auth.user) return send({error:"Invalid session"},401,headers);

    const {data:platform,error:platformError} = await db.from("organizations").select("id")
      .eq("slug","wedvira").eq("organization_type","platform").eq("status","active").maybeSingle();
    if (platformError) throw platformError;
    if (!platform) return send({error:"Platform workspace unavailable"},409,headers);
    const {data:member,error:memberError} = await db.from("organization_members").select("role")
      .eq("organization_id",platform.id).eq("user_id",auth.user.id).maybeSingle();
    if (memberError) throw memberError;
    if (!member || !["owner","admin"].includes(member.role)) return send({error:"Only platform owners/admins can publish vendor listings"},403,headers);

    if (req.method === "PATCH") {
      const raw = await req.text();
      if (raw.length > 3000) return send({error:"Request too large"},413,headers);
      let body: Record<string,unknown>;
      try { body = JSON.parse(raw); } catch { return send({error:"Invalid JSON"},400,headers); }
      const id = String(body.vendor_profile_id ?? "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))
        return send({error:"Valid vendor_profile_id required"},400,headers);
      if (typeof body.is_published !== "boolean") return send({error:"is_published must be true or false"},400,headers);
      const {data:profile,error:profileError} = await db.from("vendor_profiles")
        .select("id,organization_id,display_name,verification_status,is_published,organizations!inner(status,organization_type)")
        .eq("id",id).maybeSingle();
      if (profileError) throw profileError;
      if (!profile) return send({error:"Vendor profile not found"},404,headers);
      if (body.is_published && (profile.verification_status !== "verified" || profile.organizations?.status !== "active" || profile.organizations?.organization_type !== "vendor"))
        return send({error:"Only verified vendors with an active vendor workspace can be published"},409,headers);
      const {data:updated,error:updateError} = await db.from("vendor_profiles")
        .update({is_published:body.is_published}).eq("id",id)
        .select("id,display_name,verification_status,is_published").single();
      if (updateError) throw updateError;
      return send({ok:true,vendor:updated},200,headers);
    }

    const {data:vendors,error:vendorsError} = await db.from("vendor_profiles")
      .select("id,organization_id,display_name,slug,primary_category,verification_status,is_published,organizations!inner(status,organization_type)")
      .eq("organizations.organization_type","vendor")
      .order("created_at",{ascending:false}).limit(100);
    if (vendorsError) throw vendorsError;
    return send({ok:true,total:vendors?.length ?? 0,vendors:vendors ?? []},200,headers);
  } catch (error) {
    console.error("admin-vendor-publish failed",error);
    return send({error:"Unable to manage vendor listings"},500,headers);
  }
});