"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { invokeAdminFunction } from "@/lib/admin-edge";
import { ArrowLeft, RefreshCw, ShieldCheck, ShieldAlert, Search } from "lucide-react";
import { weddingCategoryLabel } from "@/lib/wedvira-categories";

type Lead = {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  city: string | null;
  event_date: string | null;
  event_details?: { name: string; date: string | null; start_time?: string | null; end_time?: string | null; city?: string | null; venue?: string | null; guest_count?: number | null; special_requirements?: string | null }[];
  guest_count: number | null;
  budget_min: number | null;
  budget_max: number | null;
  categories: string[];
  message: string | null;
  source: string;
  consent_to_contact?: boolean | null;
  consent_to_share?: boolean | null;
  status: string;
  assigned_to: string | null;
  follow_up_at: string | null;
  internal_notes: string | null;
  converted_at?: string | null;
  converted_project_id?: string | null;
  converted_enquiry_id?: string | null;
  created_at: string;
};

type TeamMember = { id: string; label: string; role: string };
type HandoffMatch = { vendor_id: string; match_score: number; match_reasons: Record<string, unknown>; vendor_profiles: { id: string; display_name: string; verification_status: string; is_published: boolean; organizations: { status: string } | { status: string }[] } };
type HandoffState = { matches: HandoffMatch[]; handoffs: { vendor_id: string; status: string }[] };

const money = (value: number | null) => value == null ? "Not provided" : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
const date = (value: string | null) => value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Not set";
const dateTimeLocal = (value: string | null) => {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  const local = new Date(parsed.getTime() - parsed.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
};

export default function AdminLeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [summary, setSummary] = useState({ total: 0, new: 0, follow_ups_due: 0, received_today: 0 });
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [eventTypeFilter, setEventTypeFilter] = useState("");
  const [eventDateFilter, setEventDateFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [budgetMinFilter, setBudgetMinFilter] = useState("");
  const [budgetMaxFilter, setBudgetMaxFilter] = useState("");
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [notice, setNotice] = useState("Loading secure CRM…");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [processingNotifications, setProcessingNotifications] = useState(false);
  const [notificationNotice, setNotificationNotice] = useState("");
  const [handoffData, setHandoffData] = useState<Record<string, HandoffState>>({});
  const [handoffLoading, setHandoffLoading] = useState<string | null>(null);
  const [conversionUserIds, setConversionUserIds] = useState<Record<string, string>>({});
  const [conversionLoading, setConversionLoading] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setNotice("");
    try {
      const db = getSupabase();
      if (!db) {
        setNotice("WEDVIRA connection is unavailable. Check configuration.");
        return;
      }
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError || !user) {
        window.location.href = "/login?next=/admin/leads";
        return;
      }
      const params = new URLSearchParams({ page: String(page), limit: "25", status: status === "all" ? "" : status, search, event_type: eventTypeFilter, event_date: eventDateFilter, city: cityFilter, budget_min: budgetMinFilter, budget_max: budgetMaxFilter });
      const { data, error } = await invokeAdminFunction("admin-leads", {
        method: "GET",
        query: Object.fromEntries(params.entries()),
      });
      if (error) throw new Error(error.message || "Unable to load CRM. Your account may not have admin access.");
      if (!data?.ok) throw new Error(data?.error || "Unable to load CRM.");
      setLeads(Array.isArray(data.leads) ? data.leads : []);
      setTeam(Array.isArray(data.team) ? data.team : []);
      const nextTotalPages = Math.max(1, Number(data.total_pages ?? 1));
      setTotalPages(nextTotalPages);
      if (page > nextTotalPages) setPage(nextTotalPages);
      setSummary({ total: Number(data.total ?? 0), new: Number(data.summary?.new ?? 0), follow_ups_due: Number(data.summary?.follow_ups_due ?? 0), received_today: Number(data.summary?.received_today ?? 0) });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to load CRM.");
    } finally {
      setLoading(false);
    }
  }, [page, status, search, eventTypeFilter, eventDateFilter, cityFilter, budgetMinFilter, budgetMaxFilter]);

  useEffect(() => { void load(); }, [load]);

  async function processNotificationQueue() {
    const db = getSupabase();
    if (!db) { setNotificationNotice("WEDVIRA connection is unavailable."); return; }
    setProcessingNotifications(true);
    setNotificationNotice("");
    try {
      const { data, error } = await invokeAdminFunction("notification-worker", { method: "POST", body: { limit: 25 } });
      if (error) throw error;
      if (!data?.ok || !data?.summary) throw new Error(data?.error || "Notification queue could not be processed.");
      const result = data.summary;
      setNotificationNotice(
        `Queue checked: ${result.sent ?? 0} sent, ${result.partial ?? 0} partially sent, ${result.failed ?? 0} failed, ${result.waiting_for_config ?? 0} waiting for channel configuration.`
      );
    } catch (error) {
      setNotificationNotice(error instanceof Error ? error.message : "Notification queue could not be processed.");
    } finally {
      setProcessingNotifications(false);
    }
  }

  async function updateLead(id: string, patch: Record<string, unknown>) {
    const db = getSupabase();
    if (!db) {
      setNotice("WEDVIRA connection is unavailable. Check configuration.");
      return;
    }
    setSaving(id);
    setNotice("");
    try {
      const { data, error } = await invokeAdminFunction("admin-leads", { method: "PATCH", body: { lead_id: id, ...patch } });
      if (error) throw new Error(error.message || "Could not save this enquiry.");
      if (data?.error) throw new Error(data.error);
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save this enquiry.");
    } finally {
      setSaving(null);
    }
  }

  async function loadHandoffOptions(leadId: string) {
    const db = getSupabase();
    if (!db) return;
    setHandoffLoading(leadId);
    setNotice("");
    try {
      const { data, error } = await invokeAdminFunction("admin-lead-handoff", { method: "GET", query: { lead_id: leadId } });
      if (error || !data?.ok) throw new Error(data?.error || error?.message || "Could not load vendor matches.");
      setHandoffData(current => ({ ...current, [leadId]: { matches: data.matches ?? [], handoffs: data.handoffs ?? [] } }));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not load vendor matches.");
    } finally {
      setHandoffLoading(null);
    }
  }

  async function runLeadMatching(leadId: string) {
    const db = getSupabase();
    if (!db) return;
    setHandoffLoading(leadId);
    setNotice("");
    try {
      const { data, error } = await invokeAdminFunction("match-wedding-lead", { method: "POST", body: { lead_id: leadId } });
      if (error || !data?.ok) throw new Error(data?.error || error?.message || "Vendor matching failed.");
      await loadHandoffOptions(leadId);
      setNotice(data?.requires_consent ? "Vendor matching blocked: customer sharing consent is required." : "Vendor matching refreshed.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Vendor matching failed.");
    } finally {
      setHandoffLoading(null);
    }
  }

  async function assignVendor(leadId: string, vendorId: string) {
    const db = getSupabase();
    if (!db) return;
    setHandoffLoading(leadId);
    setNotice("");
    try {
      const { data, error } = await invokeAdminFunction("admin-lead-handoff", { method: "POST", body: { lead_id: leadId, vendor_id: vendorId } });
      if (error || !data?.ok) throw new Error(data?.error || error?.message || "Vendor handoff failed.");
      await loadHandoffOptions(leadId);
      setNotice("Lead shared with the selected vendor. Customer consent was verified.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Vendor handoff failed.");
    } finally {
      setHandoffLoading(null);
    }
  }

  async function convertLead(lead: Lead) {
    const db = getSupabase();
    if (!db) { setNotice("WEDVIRA connection is unavailable."); return; }
    const customerUserId = (conversionUserIds[lead.id] ?? "").trim();
    if (!customerUserId) { setNotice("Enter the existing customer Auth user ID before conversion."); return; }
    if (!window.confirm("Confirm that this verified customer account belongs to the person who submitted this lead (" + (lead.email || "no lead email") + ")? WEDVIRA will verify the account email before creating the project.")) return;

    setConversionLoading(lead.id);
    setNotice("");
    try {
      const { data, error } = await invokeAdminFunction("convert-consented-lead", {
        method: "POST",
        body: {
          lead_id: lead.id,
          customer_user_id: customerUserId,
          confirm_customer_identity: true,
          idempotency_key: lead.id,
        },
      });
      if (error || !data?.ok) throw new Error(data?.error || error?.message || "Lead conversion failed.");
      await load();
      setNotice(data.already_converted
        ? "This lead was already converted. The existing project and enquiry were returned safely."
        : "Lead converted successfully. " + Number(data.vendor_match_count ?? 0) + " eligible vendor matches were created.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Lead conversion failed.");
    } finally {
      setConversionLoading(null);
    }
  }

  const visible = leads;

  return <main className="wedvira-admin-leads" style={{ minHeight: "100vh", background: "#f5f6f8", color: "#18243a", padding: "28px 18px 60px" }}>
    <div style={{ maxWidth: 1120, margin: "0 auto" }}>
      <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", marginBottom: 22 }}><a href="/" style={{ display: "inline-flex", gap: 8, alignItems: "center", color: "#526078", textDecoration: "none" }}><ArrowLeft size={16}/> WEDVIRA home</a><a href="/admin/vendor-applications" style={{ color: "#526078", textDecoration: "none", fontSize: 13, fontWeight: 650 }}>Vendor applications →</a><a href="/admin/notifications" style={{ color: "#526078", textDecoration: "none", fontSize: 13, fontWeight: 650 }}>Notification queue →</a></div>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", marginBottom: 22 }}>
        <div><div style={{ color: "#8b7046", letterSpacing: 2, fontSize: 11, fontWeight: 700 }}>PRIVATE WORKSPACE</div><h1 style={{ fontSize: 32, margin: "7px 0 4px" }}>Enquiry CRM</h1><p style={{ color: "#69758a", margin: 0 }}>Review incoming leads and verify vendor-sharing consent before any handoff.</p></div>
        <div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}><button onClick={() => void processNotificationQueue()} disabled={processingNotifications} title="Send queued WEDVIRA admin notifications using configured email and WhatsApp channels" style={{ display: "inline-flex", alignItems: "center", gap: 8, border: "1px solid #18243a", background: "#18243a", borderRadius: 10, padding: "11px 14px", color: "white", cursor: processingNotifications ? "wait" : "pointer", opacity: processingNotifications ? 0.65 : 1 }}>{processingNotifications ? "Processing…" : "Process notification queue"}</button><button onClick={() => void load()} disabled={loading} style={{ display: "inline-flex", alignItems: "center", gap: 8, border: "1px solid #d8dde5", background: "white", borderRadius: 10, padding: "11px 14px", color: "#25334a", cursor: "pointer" }}><RefreshCw size={15}/> Refresh</button></div>
      </header>

      <section aria-label="Enquiry overview" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 12, marginBottom: 16 }}>
        {[["Total enquiries",summary.total],["New enquiries",summary.new],["Follow-ups due",summary.follow_ups_due],["Received today",summary.received_today]].map(([label,value]) => <article key={String(label)} style={{ background: "white", border: "1px solid #e2e6ec", borderRadius: 14, padding: 16 }}><div style={{ color: "#69758a", fontSize: 12, fontWeight: 650 }}>{label}</div><div style={{ fontSize: 28, fontWeight: 750, marginTop: 5 }}>{loading ? "—" : Number(value).toLocaleString("en-IN")}</div></article>)}
      </section>

      <section style={{ background: "white", border: "1px solid #e2e6ec", borderRadius: 16, padding: 16, marginBottom: 16 }}>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <label style={{ display: "flex", alignItems: "center", gap: 8, flex: "1 1 240px", border: "1px solid #dce1e8", borderRadius: 9, padding: "10px 12px" }}><Search size={16}/><input aria-label="Search leads" placeholder="Search name, phone, email or city" value={searchDraft} onChange={e => setSearchDraft(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { setPage(1); setSearch(searchDraft); } }} style={{ border: 0, outline: 0, width: "100%", fontSize: 14 }}/></label>
          <button type="button" onClick={() => { setPage(1); setSearch(searchDraft); }} style={{ border: "1px solid #d8dde5", background: "#18243a", color: "white", borderRadius: 9, padding: "11px 14px", cursor: "pointer" }}>Search</button>
          <select aria-label="Filter by status" value={status} onChange={e => { setPage(1); setStatus(e.target.value); }} style={{ border: "1px solid #dce1e8", borderRadius: 9, padding: "11px 12px", background: "white", color: "#25334a" }}>
            <option value="all">All statuses</option><option value="new">New</option><option value="contacted">Contacted</option><option value="qualified">Qualified</option><option value="closed">Closed</option><option value="spam">Spam</option>
          </select>
          <input aria-label="Filter by event type" placeholder="Event type (e.g. Haldi)" value={eventTypeFilter} onChange={e => { setPage(1); setEventTypeFilter(e.target.value); }} style={{ border: "1px solid #dce1e8", borderRadius: 9, padding: "11px 12px", minWidth: 150 }}/>
          <input aria-label="Filter by individual event date" type="date" value={eventDateFilter} onChange={e => { setPage(1); setEventDateFilter(e.target.value); }} style={{ border: "1px solid #dce1e8", borderRadius: 9, padding: "11px 12px" }}/>
          <input aria-label="Filter by city" placeholder="City" value={cityFilter} onChange={e => { setPage(1); setCityFilter(e.target.value); }} style={{ border: "1px solid #dce1e8", borderRadius: 9, padding: "11px 12px", width: 120 }}/>
          <input aria-label="Minimum budget ₹" type="number" min="0" placeholder="Budget min ₹" value={budgetMinFilter} onChange={e => { setPage(1); setBudgetMinFilter(e.target.value); }} style={{ border: "1px solid #dce1e8", borderRadius: 9, padding: "11px 12px", width: 125 }}/>
          <input aria-label="Maximum budget ₹" type="number" min="0" placeholder="Budget max ₹" value={budgetMaxFilter} onChange={e => { setPage(1); setBudgetMaxFilter(e.target.value); }} style={{ border: "1px solid #dce1e8", borderRadius: 9, padding: "11px 12px", width: 125 }}/>
        </div>
        <div style={{ marginTop: 13, color: "#68758a", fontSize: 13 }}>{loading ? "Loading…" : `${visible.length} shown · ${summary.total.toLocaleString("en-IN")} total enquiries · Page ${page} of ${totalPages}`}</div>
      </section>

      {notificationNotice && <div role="status" style={{ background: "#eef3f8", color: "#25334a", border: "1px solid #d5dfeb", padding: 14, borderRadius: 12, marginBottom: 16 }}>{notificationNotice}</div>}
      {notice && <div role="status" style={{ background: "#fff8e8", color: "#76551b", border: "1px solid #f0dfb8", padding: 14, borderRadius: 12, marginBottom: 16 }}>{notice}</div>}
      {!loading && !notice && visible.length === 0 && <div style={{ background: "white", border: "1px solid #e2e6ec", borderRadius: 14, padding: 28, color: "#69758a", textAlign: "center" }}>No enquiries match this view.</div>}

      <div style={{ display: "grid", gap: 13 }}>
        {visible.map(lead => <article key={lead.id} style={{ background: "white", border: "1px solid #e2e6ec", borderRadius: 15, padding: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
            <div><h2 style={{ margin: 0, fontSize: 19 }}>{lead.full_name || "Unnamed enquiry"}</h2><p style={{ margin: "5px 0", color: "#657187", fontSize: 13 }}>{[lead.city, date(lead.event_date), lead.source].filter(Boolean).join(" · ")}</p></div>
            <label style={{ display: "grid", gap: 4, color: "#657187", fontSize: 11 }}>STATUS<select aria-label={"Status for " + lead.full_name} value={lead.status} disabled={saving === lead.id} onChange={e => void updateLead(lead.id, { status: e.target.value })} style={{ border: "1px solid #dce1e8", borderRadius: 8, padding: "7px 9px", background: "white", color: "#25334a" }}><option value="new">New</option><option value="contacted">Contacted</option><option value="qualified">Qualified</option><option value="closed">Closed</option><option value="spam">Spam</option></select></label>
          </div>
          <label style={{ display: "inline-grid", gap: 5, marginTop: 10, color: "#657187", fontSize: 11 }}>ASSIGNED TO<select aria-label={"Assignee for " + lead.full_name} value={lead.assigned_to ?? ""} disabled={saving === lead.id} onChange={e => void updateLead(lead.id, { assigned_to: e.target.value || null })} style={{ border: "1px solid #dce1e8", borderRadius: 8, padding: "7px 9px", background: "white", color: "#25334a", minWidth: 190 }}><option value="">Unassigned</option>{team.map(member => <option key={member.id} value={member.id}>{member.label} · {member.role}</option>)}</select></label>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 10, marginTop: 14, fontSize: 13 }}>
            <div><b>Phone</b><div>{lead.phone || "Not provided"}</div></div><div><b>Email</b><div>{lead.email || "Not provided"}</div></div><div><b>Guest count</b><div>{lead.guest_count ?? "Not provided"}</div></div><div><b>Budget</b><div>{money(lead.budget_min)} – {money(lead.budget_max)}</div></div>
          </div>
          {lead.event_details && lead.event_details.length > 0 && <section style={{ marginTop: 14, padding: 12, border: "1px solid #dce1e8", borderRadius: 10, background: "#fbfcfe" }}><b style={{ fontSize: 13 }}>Event schedule ({lead.event_details.length})</b><div style={{ display: "grid", gap: 9, marginTop: 9 }}>{lead.event_details.map((event, index) => <div key={`${event.name}-${index}`} style={{ borderTop: index ? "1px solid #e5eaf0" : 0, paddingTop: index ? 9 : 0, fontSize: 13 }}><b>{event.name}</b><div style={{ color: "#56637a", marginTop: 3 }}>{[date(event.date), event.start_time && event.end_time ? `${event.start_time}–${event.end_time}` : event.start_time || event.end_time, event.city, event.venue, event.guest_count ? `${event.guest_count} guests` : null].filter(Boolean).join(" · ") || "Details to be confirmed"}</div>{event.special_requirements && <div style={{ color: "#56637a", marginTop: 3 }}>Requirements: {event.special_requirements}</div>}</div>)}</div></section>}
          <div style={{ marginTop: 13, display: "flex", gap: 9, alignItems: "center", flexWrap: "wrap" }}>
            <div style={{ display: "inline-flex", gap: 8, alignItems: "center", padding: "10px 12px", borderRadius: 10, background: lead.consent_to_contact === true ? "#edf7f0" : "#fff3ed", color: lead.consent_to_contact === true ? "#24633b" : "#8b4429", fontSize: 13, fontWeight: 650 }}>
              {lead.consent_to_contact === true ? <ShieldCheck size={17}/> : <ShieldAlert size={17}/>}
              {lead.consent_to_contact === true
                ? "Contact consent given"
                : lead.consent_to_contact === false
                  ? "No contact consent — do not contact"
                  : "Contact consent unavailable — verify before contact"}
            </div>
            <div style={{ display: "inline-flex", gap: 8, alignItems: "center", padding: "10px 12px", borderRadius: 10, background: lead.consent_to_share === true ? "#edf7f0" : "#fff3ed", color: lead.consent_to_share === true ? "#24633b" : "#8b4429", fontSize: 13, fontWeight: 650 }}>
              {lead.consent_to_share === true ? <ShieldCheck size={17}/> : <ShieldAlert size={17}/>}
              {lead.consent_to_share === true
                ? "Vendor-sharing consent given"
                : lead.consent_to_share === false
                  ? "No vendor-sharing consent — do not share with vendors"
                  : "Sharing consent unavailable — verify before vendor sharing"}
            </div>
          </div>
          <section style={{ marginTop: 13, padding: 12, border: "1px solid #dce1e8", borderRadius: 10, background: "#fbfcfe" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <div><b style={{ fontSize: 13 }}>Vendor handoff</b><div style={{ color: "#657187", fontSize: 12, marginTop: 3 }}>{lead.consent_to_share === true ? "Sharing consent verified. Choose an eligible matched vendor." : "Blocked until the customer explicitly opts in to vendor sharing."}</div></div>
              <button type="button" disabled={lead.consent_to_share !== true || handoffLoading === lead.id} onClick={() => void loadHandoffOptions(lead.id)} style={{ border: "1px solid #cbd5e1", borderRadius: 8, background: "white", padding: "8px 11px", cursor: "pointer" }}>{handoffLoading === lead.id ? "Loading…" : "Load vendor matches"}</button>
            </div>
            {handoffData[lead.id]?.matches?.map(match => {
              const vendor = match.vendor_profiles;
              const vendorOrg = Array.isArray(vendor.organizations) ? vendor.organizations[0] : vendor.organizations;
              const active = handoffData[lead.id].handoffs.some(item => item.vendor_id === match.vendor_id && item.status === "active");
              const eligible = vendor.verification_status === "verified" && vendor.is_published === true && vendorOrg?.status === "active";
              return <div key={match.vendor_id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, paddingTop: 10, marginTop: 10, borderTop: "1px solid #e5eaf0", flexWrap: "wrap" }}>
                <div><b style={{ fontSize: 13 }}>{vendor.display_name}</b><div style={{ fontSize: 12, color: "#657187" }}>Match score {match.match_score} · {eligible ? "Verified and published" : "Not eligible"}</div></div>
                <button type="button" disabled={!eligible || lead.consent_to_share !== true || active || handoffLoading === lead.id} onClick={() => void assignVendor(lead.id, match.vendor_id)} style={{ border: "1px solid #18243a", borderRadius: 8, background: active ? "#eaf4ed" : "#18243a", color: active ? "#24633b" : "white", padding: "8px 11px", cursor: "pointer" }}>{active ? "Shared" : "Share enquiry"}</button>
              </div>;
            })}
            {handoffData[lead.id] && handoffData[lead.id].matches.length === 0 && <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}><p style={{ fontSize: 12, color: "#657187", margin: 0 }}>No vendor matches are available yet.</p><button type="button" disabled={lead.consent_to_share !== true || handoffLoading === lead.id} onClick={() => void runLeadMatching(lead.id)} style={{ border: "1px solid #cbd5e1", borderRadius: 8, background: "white", padding: "7px 10px", cursor: "pointer" }}>{handoffLoading === lead.id ? "Matching…" : "Run vendor matching"}</button></div>}
          </section>
          {lead.converted_at ? (
            <div role="status" style={{ marginTop: 13, padding: 12, border: "1px solid #cfe3d4", borderRadius: 10, background: "#f0f8f2", color: "#245b36", fontSize: 13 }}>
              <b>Converted to customer project</b>
              <div style={{ marginTop: 4 }}>Project ID: {lead.converted_project_id || "Recorded"} · Enquiry ID: {lead.converted_enquiry_id || "Recorded"}</div>
              <div style={{ marginTop: 3 }}>Converted {date(lead.converted_at)}</div>
            </div>
          ) : lead.status === "qualified" && lead.consent_to_share === true && lead.consent_to_contact === true ? (
            <section style={{ marginTop: 13, padding: 12, border: "1px solid #dce1e8", borderRadius: 10, background: "#fbfcfe" }}>
              <b style={{ fontSize: 13 }}>Convert qualified lead to customer project</b>
              <p style={{ color: "#657187", fontSize: 12, lineHeight: 1.5, margin: "5px 0 10px" }}>
                Requires the existing customer Auth user ID. The server checks the account's verified email against this lead; email-only linking is not allowed.
              </p>
              {lead.email ? (
                <div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}>
                  <input
                    aria-label={"Customer Auth user ID for " + lead.full_name}
                    value={conversionUserIds[lead.id] ?? ""}
                    onChange={e => setConversionUserIds(current => ({ ...current, [lead.id]: e.target.value }))}
                    placeholder="Customer Auth user UUID"
                    disabled={conversionLoading === lead.id}
                    style={{ flex: "1 1 280px", minWidth: 0, border: "1px solid #dce1e8", borderRadius: 8, padding: "9px 10px", fontSize: 13 }}
                  />
                  <button
                    type="button"
                    disabled={conversionLoading === lead.id || !conversionUserIds[lead.id]?.trim()}
                    onClick={() => void convertLead(lead)}
                    style={{ border: "1px solid #18243a", borderRadius: 8, background: "#18243a", color: "white", padding: "9px 12px", cursor: conversionLoading === lead.id ? "wait" : "pointer", opacity: conversionLoading === lead.id ? 0.65 : 1 }}
                  >
                    {conversionLoading === lead.id ? "Converting…" : "Convert to project"}
                  </button>
                </div>
              ) : (
                <div style={{ color: "#8b4429", fontSize: 12 }}>Cannot convert: this lead has no email for verified customer identity matching.</div>
              )}
            </section>
          ) : null}
          {lead.categories?.length > 0 && <p style={{ fontSize: 13, margin: "12px 0 0" }}><b>Services:</b> {lead.categories.map(weddingCategoryLabel).join(", ")}</p>}
          {lead.message && <p style={{ fontSize: 13, color: "#56637a", lineHeight: 1.55, margin: "10px 0 0" }}>{lead.message}</p>}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 12, marginTop: 14 }}>
            <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#657187" }}>FOLLOW-UP
              <input type="datetime-local" aria-label={"Follow-up for " + lead.full_name} defaultValue={dateTimeLocal(lead.follow_up_at)} disabled={saving === lead.id} onBlur={e => { const next = e.target.value ? new Date(e.target.value).toISOString() : null; if (next !== lead.follow_up_at) void updateLead(lead.id, { follow_up_at: next }); }} style={{ border: "1px solid #dce1e8", borderRadius: 8, padding: "8px" }}/>
            </label>
            <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#657187" }}>INTERNAL NOTES
              <textarea aria-label={"Internal notes for " + lead.full_name} defaultValue={lead.internal_notes ?? ""} maxLength={5000} disabled={saving === lead.id} onBlur={e => { if (e.target.value !== (lead.internal_notes ?? "")) void updateLead(lead.id, { internal_notes: e.target.value || null }); }} placeholder="Private team notes…" rows={2} style={{ border: "1px solid #dce1e8", borderRadius: 8, padding: "8px", resize: "vertical" }}/>
            </label>
          </div>
          {saving === lead.id && <p style={{ fontSize: 11, color: "#68758a" }}>Saving changes…</p>}
          <p style={{ fontSize: 11, color: "#8a94a5", margin: "12px 0 0" }}>Received {date(lead.created_at)} · Lead ID {lead.id}</p>
        </article>)}
      </div>
      <nav aria-label="Enquiry pages" style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 14, marginTop: 22 }}><button type="button" disabled={loading || page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))} style={{ border: "1px solid #d8dde5", background: "white", borderRadius: 9, padding: "9px 14px", cursor: page <= 1 ? "not-allowed" : "pointer" }}>Previous</button><span style={{ color: "#657187", fontSize: 13 }}>Page {page} of {totalPages}</span><button type="button" disabled={loading || page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))} style={{ border: "1px solid #d8dde5", background: "white", borderRadius: 9, padding: "9px 14px", cursor: page >= totalPages ? "not-allowed" : "pointer" }}>Next</button></nav>
      <footer style={{ marginTop: 24, display: "flex", alignItems: "center", gap: 8, color: "#7b8798", fontSize: 12 }}><ShieldCheck size={15}/> Internal access only. Consent is displayed for review; this screen does not initiate vendor sharing.</footer>
    </div>
  </main>;
}
