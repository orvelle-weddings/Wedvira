import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const sign = async (secret: string, message: string) => {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message)));
};
const safeEqual = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const webhookSecret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const url = Deno.env.get("SUPABASE_URL");
  const keyId = Deno.env.get("RAZORPAY_KEY_ID");
  const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
  if (!webhookSecret || !service || !url || !keyId || !keySecret) return json({ error: "Webhook is not configured" }, 503);

  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  const expected = await sign(webhookSecret, raw);
  if (!safeEqual(signature, expected)) return json({ error: "Invalid signature" }, 401);

  let event: any;
  try { event = JSON.parse(raw); } catch { return json({ error: "Invalid JSON" }, 400); }
  if (event.event !== "payment.captured") return json({ received: true, ignored: event.event ?? "unknown" });

  const payment = event.payload?.payment?.entity;
  const orderId = payment?.order_id;
  const paymentId = payment?.id;
  const amountPaise = payment?.amount;
  if (!orderId || !paymentId || !Number.isInteger(amountPaise) || payment?.currency !== "INR") {
    return json({ error: "Incomplete or unsupported payment payload" }, 400);
  }

  const headers = { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": "application/json" };
  const lookup = await fetch(`${url}/rest/v1/payment_records?provider_order_id=eq.${encodeURIComponent(orderId)}&select=id,user_id,amount_inr,payment_status`, { headers });
  const rows = await lookup.json();
  if (!lookup.ok || !rows.length) return json({ error: "Order not found" }, 404);
  const record = rows[0];
  if (record.payment_status === "success") return json({ received: true, duplicate: true });
  if (amountPaise !== record.amount_inr * 100) return json({ error: "Payment amount mismatch" }, 400);

  const auth = "Basic " + btoa(`${keyId}:${keySecret}`);
  const paymentResp = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, { headers: { Authorization: auth } });
  const verifiedPayment = await paymentResp.json();
  if (!paymentResp.ok || verifiedPayment.id !== paymentId || verifiedPayment.order_id !== orderId ||
      verifiedPayment.status !== "captured" || verifiedPayment.amount !== amountPaise ||
      verifiedPayment.currency !== "INR" || verifiedPayment.captured !== true) {
    return json({ error: "Razorpay payment verification failed" }, 400);
  }

  const orderResp = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, { headers: { Authorization: auth } });
  const order = await orderResp.json();
  const planCode = order?.notes?.plan_code;
  const notedUserId = order?.notes?.user_id;
  const notedPlanId = order?.notes?.plan_id;
  if (!orderResp.ok || order.status !== "paid" || order.amount !== amountPaise || order.currency !== "INR") {
    return json({ error: "Razorpay order verification failed" }, 400);
  }
  if (notedUserId !== record.user_id || typeof notedPlanId !== "string" || !planCode) {
    return json({ error: "Payment order ownership or plan metadata mismatch" }, 400);
  }
  const planResp = await fetch(`${url}/rest/v1/subscription_plans?id=eq.${encodeURIComponent(notedPlanId)}&code=eq.${encodeURIComponent(planCode)}&is_active=eq.true&select=id,code,billing_interval,price_inr`, { headers });
  const plans = await planResp.json();
  if (!planResp.ok || !Array.isArray(plans) || plans.length !== 1) return json({ error: "Plan not found or metadata mismatch" }, 400);
  const plan = plans[0];
  if (plan.id !== notedPlanId || plan.price_inr !== record.amount_inr || plan.price_inr * 100 !== amountPaise) {
    return json({ error: "Payment amount does not match the selected plan" }, 400);
  }

  const activation = await fetch(`${url}/rest/v1/rpc/activate_paid_subscription`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      p_payment_record_id: record.id,
      p_payment_id: paymentId,
      p_amount_paise: amountPaise,
      p_plan_id: plan.id,
      p_billing_interval: plan.billing_interval
    })
  });
  if (!activation.ok) {
    const detail = await activation.text();
    console.error("Atomic subscription activation failed", activation.status, detail);
    return json({ error: "Payment captured; subscription activation needs reconciliation" }, 500);
  }
  return json({ received: true, activated: true });
});