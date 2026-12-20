import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ORG_ID = "52a12ac5-b36f-4f85-8e5e-f3fc682d22ee";
const allowedOrigins = new Set([
  "https://www.wedvira.com",
  "https://wedvira.com",
  "https://app.wedvira.com",
  "https://wedvira-evmgpix75-jivman09-6872.vercel.app"
]);
const allowedEvents = new Set(["page_view","tool_used","share_clicked","install_prompt","install_completed","referral_visit","enquiry_submitted"]);
const allowedSources = new Set(["direct","google","instagram","facebook","whatsapp","vendor","partner","referral","organic","pwa","other"]);
const json = (body: unknown, status = 200, origin = "") => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type":"application/json", "Cache-Control":"no-store", "Vary":"Origin",
    ...(origin && allowedOrigins.has(origin) ? {"Access-Control-Allow-Origin":origin} : {}),
    "Access-Control-Allow-Methods":"POST, OPTIONS", "Access-Control-Allow-Headers":"content-type, apikey" }
});
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") return json({ok:true}, 200, origin);
  if (req.method !== "POST") return json({error:"Method not allowed"},405,origin);
  if (origin && !allowedOrigins.has(origin)) return json({error:"Origin not allowed"},403);
  try {
    const raw = await req.text();
    if (raw.length > 6000) return json({error:"Event too large"},413,origin);
    const b = JSON.parse(raw);
    if (b.website) return json({ok:true},200,origin);
    if (!allowedEvents.has(String(b.event_name))) return json({error:"Invalid event"},400,origin);
    const source = allowedSources.has(String(b.source)) ? String(b.source) : "other";
    const path = String(b.page_path ?? "/").slice(0,240);
    const campaign = b.campaign ? String(b.campaign).slice(0,120) : null;
    const referral = b.referral_code ? String(b.referral_code).replace(/[^a-zA-Z0-9_-]/g,"").slice(0,40) : null;
    const anon = typeof b.anonymous_id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(b.anonymous_id) ? b.anonymous_id : null;
    const allowedMeta = ["tool","city","category","share_method","platform","landing_type"];
    const meta: Record<string,string> = {};
    if (b.metadata && typeof b.metadata === "object") for (const k of allowedMeta) {
      const v = b.metadata[k];
      if (typeof v === "string") meta[k] = v.slice(0,80);
    }
    const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) throw new Error("Server configuration missing");
    const sb = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-real-ip") ?? (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
    if (ip) {
      const dig = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ip));
      const hash = [...new Uint8Array(dig)].map(x=>x.toString(16).padStart(2,"0")).join("");
      const {data:ok,error} = await sb.rpc("consume_lead_intake_rate_limit",{p_ip_hash:hash,p_limit:60,p_window_seconds:600});
      if (error) throw error;
      if (ok !== true) return json({error:"Rate limited"},429,origin);
    }
    const {error} = await sb.from("growth_events").insert({
      organization_id:ORG_ID,event_name:b.event_name,source,referral_code:referral,page_path:path,campaign,anonymous_id:anon,metadata:meta
    });
    if (error) throw error;
    return json({ok:true},201,origin);
  } catch (e) {
    console.error("growth event failed",e);
    return json({error:"Unable to record event"},500,origin);
  }
});