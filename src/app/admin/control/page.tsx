"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { invokeAdminFunction } from "@/lib/admin-edge";
import {
  Activity, ArrowUpRight, Bell, BriefcaseBusiness, CheckCircle2,
  CircleAlert, ClipboardList, Database, ExternalLink, Globe, RefreshCw,
  ShieldCheck, Smartphone, Store, Workflow
} from "lucide-react";

type DashboardData = {
  ok: true;
  generated_at: string;
  metrics: Record<string, number>;
  application_status_counts: Record<string, number>;
  verified_published_vendors: number;
};

const number = (value: number | undefined) =>
  new Intl.NumberFormat("en-IN").format(Number(value ?? 0));

const metricCards = [
  { key: "lead_inquiries", label: "Incoming leads", icon: ClipboardList },
  { key: "vendor_applications", label: "Vendor applications", icon: Store },
  { key: "vendor_profiles", label: "Vendor profiles", icon: BriefcaseBusiness },
  { key: "bookings", label: "Bookings", icon: CheckCircle2 },
  { key: "subscriptions", label: "Subscriptions", icon: Activity },
  { key: "payment_records", label: "Payment records", icon: Database },
];

const shortcuts = [
  { href: "/admin/leads", title: "1. Review new enquiries", detail: "Read each customer request and check consent before assigning a vendor.", icon: ClipboardList },
  { href: "/admin/vendor-applications", title: "2. Approve vendors", detail: "Verify business details before publishing a professional profile.", icon: Store },
  { href: "/admin/notifications", title: "3. Check notifications", detail: "Review queued customer and admin messages and confirm delivery.", icon: Bell },
];

function LinkCard({ item }: { item: typeof shortcuts[number] }) {
  const Icon = item.icon;
  return (
    <a href={item.href} className="control-link">
      <span className="control-link-icon"><Icon size={19}/></span>
      <span className="control-link-copy"><b>{item.title}</b><small>{item.detail}</small></span>
      <ArrowUpRight size={17} className="control-arrow"/>
    </a>
  );
}

export default function AdminControlPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const db = getSupabase();
      if (!db) throw new Error("WEDVIRA connection is not configured for this deployment.");
      const { data: authData, error: authError } = await db.auth.getUser();
      if (authError || !authData.user) {
        window.location.assign("/login?next=%2Fadmin%2Fcontrol");
        return;
      }
      const { data: result, error: functionError } = await invokeAdminFunction("admin-dashboard", { method: "GET" });
      if (functionError) throw new Error("Admin dashboard could not load. Verify your platform admin access.");
      if (!result?.ok) throw new Error(result?.error || "Platform admin access is required.");
      setData(result as DashboardData);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load the command center.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const appStatus = data?.application_status_counts ?? {};

  return (
    <main className="control-page">
      <div className="control-wrap">
        <header className="control-top">
          <a className="control-brand" href="/" aria-label="WEDVIRA home"><img src="/images/wedvira-official-logo.svg" alt="WEDVIRA official logo"/></a>
          <div className="control-top-right"><span><ShieldCheck size={14}/> PRIVATE ADMIN WORKSPACE</span><button onClick={() => void load()} disabled={loading}><RefreshCw size={15}/> {loading ? "Refreshing" : "Refresh"}</button></div>
        </header>

        <section className="control-hero">
          <div className="control-eyebrow"><Activity size={14}/> CENTRAL OPERATIONS</div>
          <h1>ADMIN CONTROL CENTER</h1>
          <p>Start with customer enquiries, approve vendors, then check notifications. Your key operations are organised below.</p>
          <div className="control-hero-meta">
            <span><span className={data ? "status-dot good" : "status-dot"}/>{data ? "Admin data connected" : loading ? "Checking secure connection…" : "Connection needs attention"}</span>
            {data?.generated_at && <span>Updated {new Date(data.generated_at).toLocaleString("en-IN")}</span>}
          </div>
        </section>

        {error && <div className="control-error" role="alert"><CircleAlert size={18}/><span>{error}</span></div>}

        <section className="control-section">
          <div className="control-section-head"><div><div className="control-eyebrow">LIVE PLATFORM DATA</div><h2>Business overview</h2></div><span className="control-section-note">Protected by Supabase admin authorization</span></div>
          <div className="control-metrics">
            {metricCards.map((item) => {
              const Icon = item.icon;
              return <article className="control-metric" key={item.key}><span><Icon size={17}/>{item.label}</span><strong>{loading ? "—" : number(data?.metrics[item.key])}</strong></article>;
            })}
          </div>
          <div className="control-verified"><ShieldCheck size={17}/><span>Verified and published vendors</span><b>{loading ? "—" : number(data?.verified_published_vendors)}</b></div>
        </section>

        <section className="control-section">
          <div className="control-section-head"><div><div className="control-eyebrow">YOUR DAILY WORKFLOW</div><h2>Start here</h2></div><span className="control-section-note">Follow these steps in order</span></div>
          <div className="control-shortcuts">{shortcuts.map((item) => <LinkCard key={item.href} item={item}/>)}</div>
        </section>

        <section className="control-section">
          <div className="control-section-head"><div><div className="control-eyebrow">RELEASE PIPELINE</div><h2>Build, test and launch</h2></div></div>
          <div className="control-pipeline">
            <a href="https://github.com/orvelle-weddings/Wedvira/actions" target="_blank" rel="noreferrer"><Workflow size={20}/><span><b>GitHub CI</b><small>Type checks, database tests, security audit and build verification.</small></span><ExternalLink size={15}/></a>
            <a href="https://vercel.com/jivman09-6872/wedvira" target="_blank" rel="noreferrer"><Globe size={20}/><span><b>Vercel · wedvira</b><small>Preview and deployment history.</small></span><ExternalLink size={15}/></a>
            <a href="https://www.wedvira.com" target="_blank" rel="noreferrer"><Globe size={20}/><span><b>Live WEDVIRA website</b><small>Open the customer-facing website.</small></span><ExternalLink size={15}/></a>
            <a href="https://www.wedvira.com/manifest.webmanifest" target="_blank" rel="noreferrer"><Smartphone size={20}/><span><b>Android app · PWA manifest</b><small>Check the install metadata used by Android Chrome.</small></span><ExternalLink size={15}/></a>
          </div>
          <div className="control-release-note"><ShieldCheck size={17}/><span>Release safety is enabled: this dashboard does not deploy to production, modify billing, or submit an app. Those actions stay behind explicit owner approval.</span></div>
        </section>

        <section className="control-section">
          <div className="control-section-head"><div><div className="control-eyebrow">VENDOR PIPELINE</div><h2>Application status</h2></div></div>
          <div className="control-status-grid">
            {["pending", "under_review", "approved", "rejected"].map((key) => <div className="control-status" key={key}><span>{key.replace("_", " ")}</span><b>{loading ? "—" : number(appStatus[key])}</b></div>)}
          </div>
        </section>

        <footer className="control-footer">WEDVIRA ONE CONTROL · Owner-approved release workflow · No production changes from this screen</footer>
      </div>

      <style jsx>{`
        .control-page{min-height:100vh;background:#F6F3ED;color:#33343A;padding:0 22px 56px}
        .control-wrap{max-width:1080px;margin:0 auto}
        .control-top{min-height:76px;border-bottom:1px solid #ffffff24;display:flex;align-items:center;justify-content:space-between;gap:14px;background:#101B31;padding:0 18px}
        .control-brand{display:flex;align-items:center;gap:10px;text-decoration:none}
        .control-brand img{display:block;width:150px;max-height:58px;object-fit:contain}
        .control-top-right{display:flex;align-items:center;gap:16px}
        .control-top-right>span{display:flex;align-items:center;gap:7px;color:#D8BD87;font-size:10px;letter-spacing:.12em}
        .control-top-right button{display:flex;align-items:center;gap:7px;background:#C6A66A;border:1px solid #C6A66A;border-radius:8px;padding:9px 12px;color:#101B31;cursor:pointer;font-weight:700}
        .control-top-right button:disabled{opacity:.6;cursor:wait}
        .control-hero{padding:42px 28px 30px;background:linear-gradient(115deg,#101B31,#1B304C);color:#fff;border-radius:0 0 18px 18px}
        .control-eyebrow{display:flex;align-items:center;gap:7px;color:#C6A66A;font-size:10px;font-weight:700;letter-spacing:.16em;text-transform:uppercase}
        .control-hero h1{font-family:Georgia,serif;font-weight:400;font-size:clamp(38px,7vw,60px);letter-spacing:.015em;margin:12px 0 8px;color:#fff}
        .control-hero p{color:#E0E4EA;font-size:15px;margin:0}
        .control-hero-meta{display:flex;gap:18px;flex-wrap:wrap;margin-top:22px;color:#D2D8E0;font-size:11px}
        .control-hero-meta span{display:flex;align-items:center;gap:7px}
        .status-dot{width:7px;height:7px;border-radius:50%;background:#D3A45D}
        .status-dot.good{background:#62C58B}
        .control-section{margin-top:28px}
        .control-section-head{display:flex;align-items:end;justify-content:space-between;gap:14px;margin-bottom:14px}
        .control-section-head h2{font-family:Georgia,serif;font-size:25px;font-weight:400;margin:7px 0 0;color:#101B31}
        .control-section-note{font-size:11px;color:#77736B}
        .control-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:11px}
        .control-metric{background:#fff;border:1px solid #E8DFD0;border-radius:13px;padding:16px;box-shadow:0 8px 24px #101b310c}
        .control-metric span{display:flex;align-items:center;gap:8px;color:#77736B;font-size:11px}
        .control-metric span svg{color:#9C7437}
        .control-metric strong{display:block;color:#101B31;font:600 28px Georgia,serif;margin-top:13px}
        .control-verified{display:flex;align-items:center;gap:9px;margin-top:11px;border:1px solid #C7D9CB;background:#EFF6F0;border-radius:12px;padding:13px 15px;color:#315D43;font-size:12px}
        .control-verified b{margin-left:auto;color:#101B31;font-size:17px}
        .control-shortcuts{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:11px}
        .control-link{display:flex;align-items:center;gap:12px;background:#fff;border:1px solid #E8DFD0;border-radius:13px;padding:15px;color:#33343A;text-decoration:none;min-width:0;box-shadow:0 8px 24px #101b3109}
        .control-link:hover,.control-pipeline a:hover{border-color:#C6A66A;background:#FFFEFC}
        .control-link-icon{width:36px;height:36px;flex:none;border-radius:10px;background:#F6F3ED;color:#9C7437;display:grid;place-items:center}
        .control-link-copy{display:grid;gap:5px;min-width:0}
        .control-link-copy b{font-size:13px;color:#101B31}
        .control-link-copy small{font-size:11px;line-height:1.45;color:#77736B}
        .control-arrow{margin-left:auto;flex:none;color:#9C7437}
        .control-pipeline{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:11px}
        .control-pipeline a{display:flex;align-items:center;gap:12px;background:#fff;border:1px solid #E8DFD0;border-radius:13px;padding:15px;color:#9C7437;text-decoration:none;min-width:0}
        .control-pipeline a span{display:grid;gap:5px;flex:1;min-width:0}
        .control-pipeline a b{color:#101B31;font-size:13px}
        .control-pipeline a small{color:#77736B;font-size:11px;line-height:1.45}
        .control-release-note{display:flex;align-items:flex-start;gap:9px;margin-top:12px;border:1px solid #E8DFD0;border-radius:12px;padding:13px;color:#686970;font-size:11px;line-height:1.55;background:#fff}
        .control-release-note svg{flex:none;color:#9C7437}
        .control-error{display:flex;align-items:center;gap:10px;border:1px solid #E7BDB5;background:#FFF0ED;color:#8E3429;padding:13px 15px;border-radius:12px;font-size:13px;margin-top:18px}
        .control-status-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:11px}
        .control-status{display:flex;justify-content:space-between;align-items:center;background:#fff;border:1px solid #E8DFD0;border-radius:11px;padding:14px;color:#686970;text-transform:capitalize;font-size:12px}
        .control-status b{color:#101B31;font-size:18px}
        .control-footer{margin-top:36px;border-top:1px solid #E8DFD0;padding-top:18px;color:#77736B;font-size:10px;letter-spacing:.08em;text-align:center}
        @media(max-width:600px){
          .control-page{padding:0 14px 38px}
          .control-top{align-items:flex-start;padding:15px 12px;flex-direction:column}
          .control-brand img{width:132px}
          .control-top-right{width:100%;justify-content:space-between}
          .control-top-right>span{font-size:9px}
          .control-hero{padding:32px 18px 24px}
          .control-hero p{font-size:13px;line-height:1.6}
          .control-status-grid{grid-template-columns:repeat(2,1fr)}
          .control-section-head{align-items:flex-start;flex-direction:column}
          .control-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
          .control-metric{padding:13px}
          .control-metric strong{font-size:24px}
          .control-shortcuts,.control-pipeline{grid-template-columns:1fr}
        }
        @media(prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important}}
`}</style>
    </main>
  );
}
