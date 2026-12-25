"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { invokeAdminFunction } from "@/lib/admin-edge";
import { ArrowLeft, ExternalLink, RefreshCw, ShieldCheck, Store } from "lucide-react";

type Application = {
  id: string;
  user_id: string;
  business_name: string;
  category: string;
  city: string | null;
  phone: string | null;
  portfolio_url: string | null;
  application_status: string;
  created_at: string;
};

const dateLabel = (value: string) => new Date(value).toLocaleDateString("en-IN", {
  day: "numeric", month: "short", year: "numeric",
});
const categoryLabel = (value: string) => ({
  photography: "Photography", videography: "Videography", venue: "Venue",
  planner: "Wedding Planning", decor: "Decor & Flowers", catering: "Catering",
  makeup: "Makeup & Hair", jewellery: "Jewellery", mehendi: "Mehendi",
  music: "Music & Entertainment", entertainment: "Entertainment", other: "Other",
}[value] || value);

export default function AdminVendorApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [filter, setFilter] = useState("pending");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setNotice("");
    const db = getSupabase();
    if (!db) {
      setNotice("WEDVIRA connection is unavailable. Check configuration.");
      setLoading(false);
      return;
    }
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError || !user) {
      window.location.href = "/login?next=/admin/vendor-applications";
      return;
    }
    const query: Record<string, string> = filter === "all" ? {} : { status: filter };
    const { data, error } = await invokeAdminFunction("admin-vendor-applications", { method: "GET", query });
    if (error || !data?.ok) {
      setNotice(error?.message || data?.error || "Unable to load vendor applications. Check platform admin access.");
      setLoading(false);
      return;
    }
    setApplications(Array.isArray(data.applications) ? data.applications : []);
    setLoading(false);
  }, [filter]);

  useEffect(() => { void load(); }, [load]);

  async function review(applicationId: string, decision: "approved" | "rejected" | "under_review") {
    const db = getSupabase();
    if (!db) return;
    setBusyId(applicationId);
    setNotice("");
    try {
      const { data, error } = await invokeAdminFunction("admin-vendor-applications", { method: "PATCH", body: { application_id: applicationId, decision } });
      if (error || !data?.ok) throw new Error(error?.message || data?.error || "Could not update this application.");
      setNotice(decision === "approved"
        ? "Vendor approved. The server-side review workflow has completed."
        : decision === "rejected" ? "Application rejected." : "Application moved to review.");
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update this application.");
    } finally {
      setBusyId(null);
    }
  }

  return <main className="wedvira-admin-applications" style={{ minHeight: "100vh", background: "#f5f6f8", color: "#18243a", padding: "28px 18px 60px" }}>
    <div style={{ maxWidth: 1120, margin: "0 auto" }}>
      <a href="/admin/leads" style={{ display: "inline-flex", gap: 8, alignItems: "center", color: "#526078", textDecoration: "none", marginBottom: 22 }}>
        <ArrowLeft size={16}/> Enquiry CRM
      </a>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", marginBottom: 22 }}>
        <div>
          <div style={{ color: "#8b7046", letterSpacing: 2, fontSize: 11, fontWeight: 700 }}>PLATFORM ADMIN</div>
          <h1 style={{ fontSize: 32, margin: "7px 0 4px" }}>Vendor applications</h1>
          <p style={{ color: "#69758a", margin: 0 }}>Review businesses before approving them for the WEDVIRA network.</p>
        </div>
        <button onClick={() => void load()} disabled={loading} style={{ display: "inline-flex", alignItems: "center", gap: 8, border: "1px solid #d8dde5", background: "white", borderRadius: 10, padding: "11px 14px", color: "#25334a", cursor: "pointer" }}>
          <RefreshCw size={15}/> Refresh
        </button>
      </header>

      <section style={{ background: "white", border: "1px solid #e2e6ec", borderRadius: 16, padding: 16, marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {["pending", "under_review", "approved", "rejected", "all"].map(value =>
              <button key={value} onClick={() => setFilter(value)} aria-pressed={filter === value}
                style={{ border: "1px solid " + (filter === value ? "#8b7046" : "#dce1e8"), background: filter === value ? "#f3eee6" : "white", color: "#25334a", borderRadius: 22, padding: "9px 13px", cursor: "pointer" }}>
                {value === "all" ? "All" : value.replace("_", " ").split(" ").map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(" ")}
              </button>
            )}
          </div>
          <span style={{ color: "#68758a", fontSize: 13 }}>{loading ? "Loading…" : applications.length + " applications"}</span>
        </div>
      </section>

      {notice && <div role="status" style={{ background: "#fff8e8", color: "#76551b", border: "1px solid #f0dfb8", padding: 14, borderRadius: 12, marginBottom: 16 }}>{notice}</div>}
      {!loading && !notice && applications.length === 0 && <div style={{ background: "white", border: "1px solid #e2e6ec", borderRadius: 14, padding: 28, color: "#69758a", textAlign: "center" }}>
        <Store size={28}/><h2>No applications in this view</h2><p>New vendor registrations will appear here for review.</p>
      </div>}

      <div style={{ display: "grid", gap: 13 }}>
        {applications.map(application => <article key={application.id} style={{ background: "white", border: "1px solid #e2e6ec", borderRadius: 15, padding: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 19 }}>{application.business_name}</h2>
              <p style={{ margin: "5px 0", color: "#657187", fontSize: 13 }}>{categoryLabel(application.category)} · {application.city || "City not provided"} · Submitted {dateLabel(application.created_at)}</p>
            </div>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 7, borderRadius: 20, padding: "7px 11px", background: "#f3f4f6", color: "#475569", fontSize: 12, fontWeight: 650 }}>
              <ShieldCheck size={14}/> {application.application_status.replace("_", " ")}
            </span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12, marginTop: 14, fontSize: 13 }}>
            <div><b>Business phone</b><div>{application.phone || "Not provided"}</div></div>
            <div><b>Portfolio / website</b><div>{application.portfolio_url
              ? <a href={application.portfolio_url} target="_blank" rel="noreferrer" style={{ color: "#526078", display: "inline-flex", alignItems: "center", gap: 5 }}>Open portfolio <ExternalLink size={12}/></a>
              : "Not provided"}</div></div>
            <div><b>Application ID</b><div style={{ overflowWrap: "anywhere" }}>{application.id}</div></div>
          </div>
          {application.application_status === "pending" || application.application_status === "under_review" ? <div style={{ display: "flex", gap: 9, flexWrap: "wrap", marginTop: 17 }}>
            <button disabled={busyId === application.id} onClick={() => void review(application.id, "approved")} style={{ border: 0, borderRadius: 9, padding: "10px 14px", background: "#183b2b", color: "white", cursor: "pointer", opacity: busyId === application.id ? .6 : 1 }}>{busyId === application.id ? "Saving…" : "Approve vendor"}</button>
            {application.application_status === "pending" && <button disabled={busyId === application.id} onClick={() => void review(application.id, "under_review")} style={{ border: "1px solid #d8dde5", borderRadius: 9, padding: "10px 14px", background: "white", color: "#25334a", cursor: "pointer" }}>Mark under review</button>}
            <button disabled={busyId === application.id} onClick={() => {
              if (window.confirm("Reject this vendor application?")) void review(application.id, "rejected");
            }} style={{ border: "1px solid #e3caca", borderRadius: 9, padding: "10px 14px", background: "white", color: "#8b3434", cursor: "pointer" }}>Reject</button>
          </div> : null}
        </article>)}
      </div>
    </div>
  </main>;
}
