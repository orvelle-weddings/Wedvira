import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { normalizeWeddingCategory } from "../../../src/lib/wedvira-categories.ts";

const allowedOrigins = new Set(["https://wedvira-preview.vercel.app","https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com","https://wedvira-manpdwwbv-jivman09-6872.vercel.app","https://wedvira-b2oriarhp-jivman09-6872.vercel.app","https://wedvira-new.vercel.app","https://wedvira-new-jivman09-6872.vercel.app","https://wedvira-l1ospf7pa-jivman09-6872.vercel.app","https://wedvira-g4j046pnl-jivman09-6872.vercel.app"]);
const isAllowedOrigin = (origin:string) => allowedOrigins.has(origin) || /^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/.test(origin);
const reply = (body: unknown, status: number, headers: Record<string,string>) =>
  new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  const headers: Record<string,string> = {
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  };
  if (isAllowedOrigin(origin)) headers["Access-Control-Allow-Origin"] = origin;
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405, headers);
  if (origin && !isAllowedOrigin(origin)) return reply({ error: "Origin not allowed" }, 403, headers);

  try {
    const authorization = req.headers.get("Authorization") ?? "";
    const token = authorization.replace(/^Bearer\s+/i, "");
    if (!token || token === authorization) return reply({ error: "Sign in to apply as a vendor." }, 401, headers);
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) throw new Error("Server configuration missing");
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return reply({ error: "Your session is invalid. Please sign in again." }, 401, headers);
    const user = authData.user;

    const raw = await req.text();
    if (raw.length > 12000) return reply({ error: "Application is too large." }, 413, headers);
    let body: Record<string, unknown>;
    try { body = JSON.parse(raw); } catch { return reply({ error: "Invalid request." }, 400, headers); }

    const business_name = String(body.business_name ?? "").trim();
    const category = normalizeWeddingCategory(body.category);
    const city = body.city ? String(body.city).trim() : null;
    const phone = body.phone ? String(body.phone).trim() : null;
    const portfolio_url = body.portfolio_url ? String(body.portfolio_url).trim() : null;
    const allowedCategories = new Set(["venue","photography","videography","makeup","decor","catering","jewellery","mehendi","music","entertainment","planner","bridal_wear","groom_wear","invitations","other"]);
    if (business_name.length < 2 || business_name.length > 160) return reply({ error: "Enter a valid business name." }, 400, headers);
    if (!allowedCategories.has(category)) return reply({ error: "Choose a valid vendor category." }, 400, headers);
    if (city && city.length > 120) return reply({ error: "City name is too long." }, 400, headers);
    if (phone && !/^[0-9+() -]{8,20}$/.test(phone)) return reply({ error: "Enter a valid phone number." }, 400, headers);
    if (portfolio_url) {
      try { const u = new URL(portfolio_url); if (!["http:", "https:"].includes(u.protocol)) throw new Error(); }
      catch { return reply({ error: "Enter a valid portfolio website URL." }, 400, headers); }
      if (portfolio_url.length > 1000) return reply({ error: "Portfolio URL is too long." }, 400, headers);
    }

    const { data: existing, error: existingError } = await admin.from("vendor_applications")
      .select("id,application_status").eq("user_id", user.id).in("application_status", ["pending","under_review","approved"]).limit(1);
    if (existingError) throw existingError;
    if (existing?.length) return reply({ error: "You already have an active vendor application.", application: existing[0] }, 409, headers);

    const { data, error } = await admin.from("vendor_applications").insert({
      user_id: user.id, business_name, category, city, phone, portfolio_url, application_status: "pending"
    }).select("id,business_name,category,application_status,created_at").single();
    if (error) {
      if ((error as { code?: string }).code === "23505") {
        return reply({ error: "You already have an active vendor application." }, 409, headers);
      }
      throw error;
    }
    return reply({ ok: true, application: data, message: "Your vendor application has been submitted for review." }, 201, headers);
  } catch (error) {
    console.error("vendor-apply failed", error);
    return reply({ error: "Unable to submit your vendor application right now." }, 500, headers);
  }
});