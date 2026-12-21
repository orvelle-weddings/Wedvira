import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const allowedOrigins = new Set(["https://www.wedvira.com", "https://wedvira.com", "https://app.wedvira.com"]);
const isAllowedOrigin = (origin: string) => allowedOrigins.has(origin) || /^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\\.vercel\\.app$/.test(origin);
const corsFor = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && isAllowedOrigin(origin) ? origin : "https://www.wedvira.com",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const json = (body: unknown, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsFor(origin), "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsFor(origin) });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const keyId = Deno.env.get("RAZORPAY_KEY_ID");
  const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
  if (!url || !anon || !service) return json({ error: "Payment service is not configured" }, 503, origin);
  if (!keyId || !keySecret) return json({ error: "Razorpay keys are pending website verification and secure configuration." }, 503, origin);

  const auth = req.headers.get("Authorization");
  if (!auth) return json({ error: "Sign-in required" }, 401, origin);
  const userResp = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: auth } });
  if (!userResp.ok) return json({ error: "Invalid session" }, 401, origin);
  const user = await userResp.json();

  const body = await req.json().catch(() => ({}));
  const planCode = typeof body.plan_code === "string" ? body.plan_code.trim().toLowerCase() : "";
  if (!["basic", "plus", "premium"].includes(planCode)) return json({ error: "Choose a valid paid plan" }, 400, origin);

  const plansResp = await fetch(`${url}/rest/v1/subscription_plans?code=eq.${encodeURIComponent(planCode)}&is_active=eq.true&select=id,code,name,price_inr,billing_interval`, {
    headers: { apikey: service, Authorization: `Bearer ${service}` },
  });
  const plans = await plansResp.json();
  if (!plansResp.ok || !Array.isArray(plans) || plans.length !== 1) return json({ error: "Unknown or inactive plan" }, 400, origin);
  const plan = plans[0];
  if (!Number.isInteger(plan.price_inr) || plan.price_inr <= 0) return json({ error: "This plan does not require a payment" }, 400, origin);

  const receipt = `wv_${crypto.randomUUID().replaceAll("-", "").slice(0, 24)}`;
  const orderResp = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { "Authorization": "Basic " + btoa(`${keyId}:${keySecret}`), "Content-Type": "application/json" },
    body: JSON.stringify({ amount: plan.price_inr * 100, currency: "INR", receipt, notes: { user_id: user.id, plan_code: plan.code, plan_id: plan.id } }),
  });
  const order = await orderResp.json();
  if (!orderResp.ok) return json({ error: "Razorpay order creation failed", details: order.error?.description ?? "Gateway error" }, 502, origin);

  const insertResp = await fetch(`${url}/rest/v1/payment_records`, {
    method: "POST",
    headers: { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify({
      user_id: user.id,
      payment_provider: "razorpay",
      provider_order_id: order.id,
      amount_inr: plan.price_inr,
      payment_type: "subscription",
      payment_status: "pending",
    }),
  });
  if (!insertResp.ok) {
    // Keep the unrecorded gateway order unusable by the client; surface a safe retry message.
    return json({ error: "Could not securely record the payment order. Please retry." }, 500, origin);
  }
  return json({ order_id: order.id, amount: order.amount, currency: order.currency, key_id: keyId, plan: { code: plan.code, name: plan.name, price_inr: plan.price_inr } }, 200, origin);
});