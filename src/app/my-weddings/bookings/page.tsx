"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, CalendarDays, RefreshCw, ClipboardList, Store } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

type Booking = {
  id: string;
  booking_reference: string;
  event_date: string | null;
  agreed_amount: number;
  currency: string;
  status: "requested" | "confirmed" | "in_progress" | "completed" | "cancelled" | "disputed";
  created_at: string;
  vendor: { display_name: string; primary_category: string } | null;
  project: { title: string; city: string | null } | null;
};
type BookingEvent = { id: string; booking_id: string; event_type: string; description: string | null; created_at: string };
const statusLabel: Record<string, string> = {
  requested: "Request sent", confirmed: "Confirmed", in_progress: "In progress",
  completed: "Completed", cancelled: "Cancelled", disputed: "Under review",
};
const money = (amount: number, currency: string) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: currency || "INR", maximumFractionDigits: 0,
}).format(amount);

export default function CustomerBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [events, setEvents] = useState<BookingEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState("");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const db = getSupabase();
    if (!db) { setError("WEDVIRA connection is unavailable."); setLoading(false); return; }
    setLoading(true); setError("");
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) { window.location.href = "/login?next=/my-weddings/bookings"; return; }
    const { data, error: bookingError } = await (db as any).from("bookings")
      .select("id,booking_reference,event_date,agreed_amount,currency,status,created_at,vendor:vendor_profiles(display_name,primary_category),project:wedding_projects(title,city)")
      .eq("customer_id", auth.user.id).order("created_at", { ascending: false });
    if (bookingError) { setError("Could not load your bookings. Please refresh and try again."); setLoading(false); return; }
    const rows = (data || []) as Booking[];
    setBookings(rows);
    if (rows.length) {
      const { data: eventRows, error: eventError } = await (db as any).from("booking_events")
        .select("id,booking_id,event_type,description,created_at")
        .in("booking_id", rows.map(x => x.id)).order("created_at", { ascending: false });
      if (eventError) setError("Bookings loaded, but the activity timeline is temporarily unavailable.");
      setEvents((eventRows || []) as BookingEvent[]);
    } else setEvents([]);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);
  async function cancelBooking(booking: Booking) {
    if (!window.confirm(`Cancel booking ${booking.booking_reference}? This will notify the vendor.`)) return;
    const db = getSupabase();
    if (!db) return;
    setBusy(booking.id); setError(""); setNotice("");
    const { data, error: cancelError } = await db.functions.invoke("advance-booking-status", {
      body: { booking_id: booking.id, action: "customer_cancel" },
    });
    if (cancelError || data?.error) {
      setError(data?.error || cancelError?.message || "Could not cancel this booking.");
      setBusy("");
      return;
    }
    setNotice(`Booking ${booking.booking_reference} has been cancelled.`);
    setBusy("");
    await load();
  }

  const dateLabel = (value: string) => new Date(value + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

  return <main className="workspace">
    <header><a href="/my-weddings" className="back-link"><ArrowLeft size={15}/> My weddings</a><a href="/" className="back-link">WEDVIRA</a></header>
    <section>
      <div className="eyebrow"><ClipboardList size={14}/> BOOKING MANAGEMENT</div>
      <h1>Your bookings.<br/><em>All in one place.</em></h1>
      <p>Track vendor booking requests, agreed amounts and booking updates for your wedding.</p>
      <div style={{ display: "flex", justifyContent: "flex-end", margin: "18px 0" }}>
        <button onClick={() => void load()} disabled={loading} style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><RefreshCw size={15}/> Refresh</button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert" style={{ padding: 12, border: "1px solid #a66", borderRadius: 10 }}>{error}</p>}
      {loading ? <div className="workspace-card">Loading your bookings…</div> : bookings.length === 0 ?
        <div className="workspace-card"><Store size={28}/><h2>No bookings yet</h2><p>When you accept a vendor quote, your booking request and reference will appear here.</p><a href="/my-weddings/quotes">Review vendor quotes →</a></div> :
        <div style={{ display: "grid", gap: 14 }}>
          {bookings.map(booking => {
            const timeline = events.filter(event => event.booking_id === booking.id);
            return <article key={booking.id} className="workspace-card" style={{ textAlign: "left", display: "grid", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div><small>BOOKING REFERENCE</small><h2 style={{ margin: "4px 0" }}>{booking.booking_reference}</h2></div>
                <span style={{ alignSelf: "flex-start", border: "1px solid #a99b86", borderRadius: 20, padding: "6px 11px", fontSize: 12 }}>{statusLabel[booking.status] || booking.status}</span>
              </div>
              <div><strong>{booking.vendor?.display_name || "Wedding vendor"}</strong><div style={{ fontSize: 13, opacity: .75 }}>{booking.vendor?.primary_category || "Service"} · {booking.project?.title || "Wedding project"}</div></div>
              <div style={{ display: "flex", gap: 18, flexWrap: "wrap", fontSize: 13 }}>
                <span><strong>{money(Number(booking.agreed_amount), booking.currency)}</strong> agreed amount</span>
                {booking.event_date && <span><CalendarDays size={14} style={{ verticalAlign: "middle" }}/> {dateLabel(booking.event_date)}</span>}
                {booking.project?.city && <span>{booking.project.city}</span>}
              </div>
              {["requested", "confirmed"].includes(booking.status) && <button type="button" disabled={busy === booking.id} onClick={() => void cancelBooking(booking)} style={{ justifySelf: "start" }}>
                {busy === booking.id ? "Cancelling…" : "Cancel booking"}
              </button>}
              <button type="button" onClick={() => setExpanded(current => current === booking.id ? "" : booking.id)} style={{ justifySelf: "start" }}>
                {expanded === booking.id ? "Hide activity" : "View booking activity"}
              </button>
              {expanded === booking.id && <div style={{ borderTop: "1px solid #817a70", paddingTop: 12 }}>
                <strong>Booking timeline</strong>
                {timeline.length === 0 ? <p style={{ fontSize: 13 }}>No additional updates have been shared yet.</p> :
                  <ol style={{ margin: "10px 0 0", paddingLeft: 20, display: "grid", gap: 10 }}>
                    {timeline.map(event => <li key={event.id}><strong>{event.event_type.replaceAll("_", " ")}</strong><div style={{ fontSize: 13 }}>{event.description || "Booking updated"}</div><small>{new Date(event.created_at).toLocaleString("en-IN")}</small></li>)}
                  </ol>}
              </div>}
            </article>;
          })}
        </div>}
    </section>
  </main>;
}
