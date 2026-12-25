"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { invokeAdminFunction } from "@/lib/admin-edge";
import { ArrowLeft, ArrowRight, RefreshCw, RotateCcw, ShieldCheck } from "lucide-react";

type Notification = {
  id: string;
  lead_id: string | null;
  event_type: string;
  channels: string[];
  status: string;
  attempts: number;
  last_error: string | null;
  scheduled_for: string | null;
  created_at: string;
  processed_at: string | null;
};

type Summary = { queued: number; processing: number; sent: number; partial: number; failed: number; skipped: number };

const emptySummary: Summary = { queued: 0, processing: 0, sent: 0, partial: 0, failed: 0, skipped: 0 };

export default function AdminNotificationsPage() {
  const [items, setItems] = useState<Notification[]>([]);
  const [summary, setSummary] = useState<Summary>(emptySummary);
  const [notice, setNotice] = useState("Loading notification queue…");
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setNotice("");
    const db = getSupabase();
    if (!db) { setNotice("WEDVIRA connection is unavailable."); setLoading(false); return; }
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError || !user) { window.location.href = "/login?next=/admin/notifications"; return; }
    const { data, error } = await invokeAdminFunction("admin-notifications", { method: "GET", query: { limit: "75" } });
    if (error || !data?.ok) {
      setNotice(error?.message || data?.error || "Unable to load notification queue. Admin access is required.");
      setLoading(false);
      return;
    }
    setItems(Array.isArray(data.notifications) ? data.notifications : []);
    setSummary({ ...emptySummary, ...(data.summary ?? {}) });
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function retry(id: string) {
    const db = getSupabase();
    if (!db) return;
    setRetrying(id);
    setNotice("");
    try {
      const { data, error } = await invokeAdminFunction("admin-notifications", { method: "PATCH", body: { id } });
      if (error || !data?.ok) throw new Error(error?.message || data?.error || "Could not queue this notification for retry.");
      setNotice("Notification queued for retry. Run the queue processor from Enquiry CRM when channel configuration is ready.");
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not queue this notification for retry.");
    } finally {
      setRetrying(null);
    }
  }

  const statusStyle = (status: string) => ({
    display: "inline-flex", padding: "5px 9px", borderRadius: 99, fontSize: 12, fontWeight: 700,
    background: status === "sent" ? "#edf7f0" : status === "failed" ? "#fff0ed" : status === "partial" ? "#fff8e8" : "#eef3f8",
    color: status === "sent" ? "#24633b" : status === "failed" ? "#9a3528" : status === "partial" ? "#805b18" : "#34445e",
  } as const);

  return <main className="wedvira-admin-notifications" style={{ minHeight: "100vh", background: "#f5f6f8", color: "#18243a", padding: "28px 18px 60px" }}>
    <div style={{ maxWidth: 1050, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 22 }}>
        <a href="/admin/leads" style={{ display: "inline-flex", alignItems: "center", gap: 8, color: "#526078", textDecoration: "none" }}><ArrowLeft size={16}/> Enquiry CRM</a><a href="/admin/leads" style={{ display: "inline-flex", alignItems: "center", gap: 8, border: "1px solid #18243a", background: "#18243a", color: "white", textDecoration: "none", borderRadius: 10, padding: "10px 13px", fontWeight: 700 }}>Process queue in Enquiry CRM <ArrowRight size={15}/></a>
        <button type="button" onClick={() => void load()} disabled={loading} style={{ display: "inline-flex", alignItems: "center", gap: 8, border: "1px solid #d8dde5", background: "white", borderRadius: 10, padding: "10px 13px", color: "#25334a" }}><RefreshCw size={15}/> Refresh</button>
      </div>
      <header style={{ marginBottom: 22 }}>
        <div style={{ color: "#8b7046", letterSpacing: 2, fontSize: 11, fontWeight: 700 }}>PRIVATE WORKSPACE</div>
        <h1 style={{ fontSize: 32, margin: "7px 0 4px" }}>Notification queue</h1>
        <p style={{ color: "#69758a", margin: 0 }}>Monitor WEDVIRA admin email and WhatsApp delivery jobs. Processing is manual for now: use Enquiry CRM to send queued messages after checking channel configuration.</p>
      </header>
      <section aria-label="Notification summary" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 10, marginBottom: 16 }}>
        {Object.entries(summary).map(([label, value]) => <article key={label} style={{ background: "white", border: "1px solid #e2e6ec", borderRadius: 12, padding: 14 }}>
          <div style={{ color: "#69758a", fontSize: 12, fontWeight: 650, textTransform: "capitalize" }}>{label}</div>
          <div style={{ fontSize: 26, fontWeight: 750, marginTop: 4 }}>{loading ? "—" : value.toLocaleString("en-IN")}</div>
        </article>)}
      </section>
      {summary.queued > 0 && <div role="status" style={{ background: "#fff8e8", color: "#76551b", border: "1px solid #f0dfb8", padding: 14, borderRadius: 12, marginBottom: 16 }}>{summary.queued} notification(s) are waiting. Open <a href="/admin/leads" style={{ color: "#76551b", fontWeight: 800, textDecoration: "underline" }}>Enquiry CRM</a> and select “Process notification queue”. These jobs send to WEDVIRA’s configured admin email/WhatsApp contacts; they are not customer confirmations.</div>}
      {notice && <div role="status" style={{ background: "#eef3f8", color: "#25334a", border: "1px solid #d5dfeb", padding: 14, borderRadius: 12, marginBottom: 16 }}>{notice}</div>}
      <section style={{ background: "white", border: "1px solid #e2e6ec", borderRadius: 15, overflow: "hidden" }}>
        <div style={{ padding: 16, borderBottom: "1px solid #e8ebf0", fontWeight: 700 }}>Recent delivery jobs</div>
        {loading ? <p style={{ padding: 18, color: "#69758a" }}>Loading…</p> : items.length === 0 ? <p style={{ padding: 18, color: "#69758a" }}>No notification jobs found.</p> : <div style={{ display: "grid" }}>
          {items.map(item => <article key={item.id} style={{ padding: 16, borderBottom: "1px solid #edf0f4", display: "grid", gap: 9 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <div style={{ fontWeight: 700 }}>{item.event_type.replaceAll("_", " ")}</div>
              <span style={statusStyle(item.status)}>{item.status}</span>
            </div>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", color: "#657187", fontSize: 13 }}>
              <span>Channels: {(item.channels ?? []).join(", ") || "Not set"}</span>
              <span>Attempts: {item.attempts}</span>
              <span>Created: {new Date(item.created_at).toLocaleString("en-IN")}</span>
              {item.scheduled_for && <span>Scheduled: {new Date(item.scheduled_for).toLocaleString("en-IN")}</span>}
            </div>
            {item.last_error && <div style={{ background: "#fff8e8", color: "#76551b", borderRadius: 8, padding: 10, fontSize: 12, overflowWrap: "anywhere" }}>Last error: {item.last_error}</div>}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span style={{ color: "#8a94a5", fontSize: 11 }}>Job ID {item.id}{item.lead_id ? " · Lead " + item.lead_id : ""}</span>
              {["failed", "partial", "skipped"].includes(item.status) && <button type="button" onClick={() => void retry(item.id)} disabled={retrying === item.id} style={{ display: "inline-flex", alignItems: "center", gap: 7, border: "1px solid #d8dde5", background: "white", borderRadius: 8, padding: "8px 11px", color: "#25334a" }}><RotateCcw size={14}/>{retrying === item.id ? "Queuing…" : "Queue retry"}</button>}
            </div>
          </article>)}
        </div>}
      </section>
      <footer style={{ marginTop: 20, display: "flex", alignItems: "center", gap: 8, color: "#7b8798", fontSize: 12 }}><ShieldCheck size={15}/> This screen does not send messages automatically. Use Enquiry CRM to manually process queued jobs.</footer>
    </div>
  </main>;
}
