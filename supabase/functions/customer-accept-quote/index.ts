import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set(["https://wedvira-preview.vercel.app","https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com","https://wedvira-ihowvibcj-jivman09-6872.vercel.app"]);
const isAllowedOrigin = (origin:string) => allowedOrigins.has(origin) || /^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/.test(origin);
const reply = (body: unknown, status: number, origin: string) => new Response(JSON.stringify(body), {
  status, headers: {
    "Content-Type":"application/json", "Cache-Control":"no-store", "Vary":"Origin",
    "Access-Control-Allow-Methods":"POST, OPTIONS",
    "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info, x-supabase-api-version",
    ...(origin && isAllowedOrigin(origin) ? {"Access-Control-Allow-Origin":origin} : {})
  }
});

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") ?? "";
  if (req.method === "OPTIONS") return new Response(null, {status:204,headers:{
    "Access-Control-Allow-Methods":"POST, OPTIONS",
    "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info, x-supabase-api-version",
    ...(origin && isAllowedOrigin(origin) ? {"Access-Control-Allow-Origin":origin} : {})
  }});
  if (req.method !== "POST") return reply({error:"Method not allowed"},405,origin);
  if (origin && !isAllowedOrigin(origin)) return reply({error:"Origin not allowed"},403,origin);
  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i,"");
  if (!token || token === authorization) return reply({error:"Sign in required"},401,origin);
  try {
    const raw = await req.text();
    if (raw.length > 5000) return reply({error:"Request too large"},413,origin);
    let body: Record<string,unknown>;
    try { body = JSON.parse(raw); } catch { return reply({error:"Invalid JSON"},400,origin); }
    const quoteId = String(body.quote_id ?? "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(quoteId))
      return reply({error:"A valid quote_id is required"},400,origin);

    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) throw new Error("Server configuration missing");
    const db = createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data: auth,error: authError} = await db.auth.getUser(token);
    if (authError || !auth.user) return reply({error:"Invalid session"},401,origin);

    const {data,error} = await db.rpc("accept_wedvira_quote",{
      p_quote_id:quoteId,p_customer_id:auth.user.id
    });
    if (error) {
      const message = error.message ?? "";
      const status = error.code === "42501" ? 403 :
        error.code === "P0002" ? 404 :
        error.code === "22023" ? 409 : 500;
      if (status === 500) console.error("customer-accept-quote RPC failed",error);
      return reply({error: status === 500 ? "Unable to accept this quote right now" : message},status,origin);
    }
    return reply({ok:true,...data},200,origin);
  } catch (error) {
    console.error("customer-accept-quote failed",error);
    return reply({error:"Unable to accept this quote right now"},500,origin);
  }
});