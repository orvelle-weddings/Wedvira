"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, ShieldCheck, Sparkles } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

const plans = [
  {
    code: "trial",
    name: "Free Trial",
    price: "₹0",
    period: "for 3 days",
    description: "For eligible new accounts. Your 3-day trial starts automatically after successful sign-up.",
    features: ["Wedding vendor discovery", "Wedding planner workspace", "Basic support"],
    cta: "Start free trial",
    trial: true,
  },
  {
    code: "basic",
    name: "Basic",
    price: "₹199",
    period: "per month",
    description: "The essentials to organise your celebration.",
    features: ["Wedding vendor discovery", "Wedding planner workspace"],
    cta: "Choose Basic",
  },
  {
    code: "plus",
    name: "Plus",
    price: "₹499",
    period: "per month",
    description: "More ways to shortlist and plan with confidence.",
    features: ["Everything in Basic", "Saved vendor shortlists", "Priority support"],
    cta: "Choose Plus",
    popular: true,
  },
  {
    code: "premium",
    name: "Premium",
    price: "₹999",
    period: "per month",
    description: "The complete WEDVIRA planning experience.",
    features: ["Everything in Plus", "Advanced planning tools", "Priority support"],
    cta: "Choose Premium",
  },
];

function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-wedvira-razorpay="true"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.wedviraRazorpay = "true";
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function PricingPage() {
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");

  async function choosePlan(code: string, trial = false) {
    setNotice("");
    const supabase = getSupabase();
    if (!supabase) {
      setNotice("Secure sign-in is not available right now. Please try again shortly.");
      return;
    }

    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      setNotice("We couldn't verify your sign-in. Please sign in again.");
      return;
    }
    if (!sessionData.session) {
      window.location.href = "/login?next=" + encodeURIComponent("/pricing");
      return;
    }
    if (trial) {
      window.location.href = "/my-weddings";
      return;
    }

    setBusy(code);
    try {
      const { data, error } = await supabase.functions.invoke("razorpay-create-order", {
        body: { plan_code: code },
      });
      if (error || !data?.order_id || !data?.key_id) {
        setNotice(data?.error || "Secure checkout is not configured yet. Please try again later or contact WEDVIRA support.");
        return;
      }

      const ready = await loadRazorpay();
      if (!ready || !window.Razorpay) {
        setNotice("The payment window could not be loaded. Please check your connection and retry.");
        return;
      }

      const checkout = new window.Razorpay({
        key: data.key_id,
        amount: data.amount,
        currency: data.currency,
        order_id: data.order_id,
        name: "WEDVIRA",
        description: data.plan?.name ? data.plan.name + " subscription" : "WEDVIRA subscription",
        prefill: { email: sessionData.session.user.email || "" },
        theme: { color: "#101b31" },
        handler: () => {
          setNotice("Payment submitted. WEDVIRA is securely verifying it; your plan will update after server confirmation.");
        },
        modal: { ondismiss: () => setNotice("Checkout was closed. No subscription change has been confirmed.") },
      });
      checkout.open();
    } catch {
      setNotice("Checkout could not be started. Please retry or contact WEDVIRA support.");
    } finally {
      setBusy("");
    }
  }

  return (
    <main className="pricing-page">
      <header className="pricing-header">
        <a href="/" className="pricing-brand"><span className="brand-mark">W</span><span>WEDVIRA<small>YOUR WEDDING, WELL PLANNED</small></span></a>
        <a href="/" className="pricing-back"><ArrowLeft size={15}/> Back to home</a>
      </header>
      <section className="pricing-intro">
        <div className="eyebrow"><Sparkles size={14}/> SIMPLE PLANS, MORE BEAUTIFUL PLANNING</div>
        <h1>Make every wedding detail<br/><em>feel effortless.</em></h1>
        <p>Start with a 3-day free trial, then choose the planning experience that works for you.</p>
        <div className="pricing-assurance"><ShieldCheck size={16}/> Secure checkout through Razorpay. Your plan changes only after server-side payment verification.</div>
      </section>
      <section className="pricing-grid" aria-label="WEDVIRA subscription plans">
        {plans.map((plan) => (
          <article className={plan.popular ? "pricing-card pricing-popular" : "pricing-card"} key={plan.code}>
            {plan.popular && <span className="pricing-ribbon">MOST POPULAR</span>}
            <div className="pricing-card-top">
              <span className="pricing-plan-name">{plan.name}</span>
              <h2>{plan.price}</h2>
              <span className="pricing-period">{plan.period}</span>
              <p>{plan.description}</p>
            </div>
            <ul>{plan.features.map((feature) => <li key={feature}><Check size={15}/>{feature}</li>)}</ul>
            <button disabled={Boolean(busy)} onClick={() => choosePlan(plan.code, Boolean(plan.trial))}>
              {busy === plan.code ? "Preparing checkout…" : plan.cta} <ArrowRight size={15}/>
            </button>
          </article>
        ))}
      </section>
      {notice && <p className="pricing-notice" role="status">{notice}</p>}
      <p className="pricing-footnote">The 3-day trial is for eligible new accounts and is provisioned after sign-up; it cannot be restarted for an existing account. Paid plans are billed monthly in INR. A payment is not treated as successful until WEDVIRA verifies it with Razorpay.</p>
      <footer className="pricing-footer"><span>© {new Date().getFullYear()} WEDVIRA</span><span><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/login">Sign in</a></span></footer>
      <style>{`
        .pricing-page{min-height:100vh;background:#f6f4ef;color:#172238}
        .pricing-header{height:78px;padding:0 8%;display:flex;align-items:center;justify-content:space-between;background:#fbfaf7;border-bottom:1px solid #e3e1dc}
        .pricing-brand{display:flex;align-items:center;gap:11px;color:#101b31;font-size:18px;font-weight:700;letter-spacing:2px}
        .pricing-brand small{display:block;font-size:7px;letter-spacing:1.4px;color:#7b8491;margin-top:3px}
        .pricing-back{display:flex;align-items:center;gap:8px;font-size:11px;color:#687487}
        .pricing-intro{text-align:center;padding:72px 20px 38px}
        .pricing-intro .eyebrow{justify-content:center}
        .pricing-intro h1{font:500 clamp(38px,5vw,58px)/1.12 'Playfair Display',serif;letter-spacing:-1.5px;color:#101b31;margin:20px 0 12px}
        .pricing-intro h1 em{color:#71839b}
        .pricing-intro>p{font-size:13px;color:#687487;line-height:1.8}
        .pricing-assurance{display:flex;justify-content:center;align-items:center;gap:8px;color:#71839b;font-size:10px;margin-top:20px}
        .pricing-grid{max-width:1120px;padding:15px 24px 50px;margin:auto;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;align-items:stretch}
        .pricing-card{position:relative;background:#fff;border:1px solid #e3e1dc;padding:25px 20px;display:flex;flex-direction:column;min-height:355px}
        .pricing-popular{border-color:#8a9bb0;box-shadow:0 12px 36px #17223810}
        .pricing-ribbon{position:absolute;right:0;top:0;background:#152843;color:#fff;padding:7px 10px;font-size:7px;letter-spacing:1.2px}
        .pricing-plan-name{font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#71839b}
        .pricing-card h2{font:500 36px 'Playfair Display',serif;color:#101b31;margin:15px 0 0}
        .pricing-period{font-size:9px;color:#8b929c}
        .pricing-card-top p{font-size:10px;line-height:1.7;color:#687487;min-height:50px;margin:18px 0}
        .pricing-card ul{list-style:none;padding:16px 0 20px;margin:0;border-top:1px solid #eceae5;display:grid;gap:12px;flex:1}
        .pricing-card li{display:flex;align-items:flex-start;gap:8px;font-size:10px;line-height:1.5;color:#536176}
        .pricing-card li svg{flex:none;color:#8a7655}
        .pricing-card button{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;border:0;background:#101b31;color:#fff;padding:14px 13px;font-size:10px;cursor:pointer}
        .pricing-card button:disabled{opacity:.55;cursor:wait}
        .pricing-notice{max-width:720px;margin:0 auto 18px;padding:14px 18px;background:#e9edf0;color:#263b56;font-size:11px;line-height:1.7}
        .pricing-footnote{text-align:center;padding:0 20px 55px;font-size:9px;color:#87909c}
        .pricing-footer{border-top:1px solid #e3e1dc;padding:24px 8%;display:flex;justify-content:space-between;color:#89919b;font-size:9px}
        .pricing-footer span:last-child{display:flex;gap:20px}
        @media(max-width:900px){.pricing-grid{grid-template-columns:repeat(2,minmax(0,1fr));max-width:700px}.pricing-intro{padding-top:55px}}
        @media(max-width:560px){.pricing-header{height:68px;padding:0 5%}.pricing-brand{font-size:15px}.pricing-intro{padding:48px 18px 24px}.pricing-intro h1{font-size:39px}.pricing-assurance{max-width:330px;margin:18px auto 0;line-height:1.6}.pricing-grid{grid-template-columns:1fr;padding:14px 18px 35px;max-width:430px}.pricing-card{min-height:0;padding:23px}.pricing-card-top p{min-height:0}.pricing-footer{padding:22px 6%;gap:12px;flex-wrap:wrap}}
      `}</style>
    </main>
  );
}
