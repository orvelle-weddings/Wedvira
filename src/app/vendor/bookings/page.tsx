"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, CalendarDays, ClipboardList, RefreshCw } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

type Status = "requested"|"confirmed"|"in_progress"|"completed"|"cancelled"|"disputed";
type Booking = { id:string; booking_reference:string; event_date:string|null; agreed_amount:number; currency:string; status:Status; created_at:string; wedding_projects:{title:string;city:string|null;guest_count:number|null}|null };
type Event = { id:string; booking_id:string; event_type:string; description:string|null; created_at:string };
const labels:Record<string,string>={requested:"Awaiting confirmation",confirmed:"Confirmed",in_progress:"In progress",completed:"Completed",cancelled:"Cancelled",disputed:"Under review"};
const money=(amount:number,currency:string)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:currency||"INR",maximumFractionDigits:0}).format(amount);
const dateLabel=(value:string)=>new Date(value+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});

export default function VendorBookingsPage(){
 const [bookings,setBookings]=useState<Booking[]>([]),[events,setEvents]=useState<Event[]>([]);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const load=useCallback(async()=>{
  const db=getSupabase();if(!db){setError("WEDVIRA connection is unavailable.");setLoading(false);return;}
  setLoading(true);setError("");
  const {data:auth}=await db.auth.getUser();
  if(!auth.user){window.location.href="/login?next=/vendor/bookings";return;}
  // Reuse the already deployed, server-authorized vendor booking endpoint.
  const {data,error:e}=await db.functions.invoke("vendor-respond-booking",{method:"GET"});
  if(e||data?.error){setError(data?.error||e?.message||"Could not load vendor bookings.");setLoading(false);return;}
  const rows=(data.bookings||[]) as Booking[];
  setBookings(rows);
  const ids=rows.map(b=>b.id);
  if(ids.length){
   // The existing participant-read RLS policy scopes this timeline to the signed-in vendor/customer.
   const {data:eventRows,error:eventError}=await db.from("booking_events").select("id,booking_id,event_type,description,created_at").in("booking_id",ids).order("created_at",{ascending:false}).limit(500);
   if(eventError){setEvents([]);setNotice("Bookings loaded; activity timeline is temporarily unavailable.");}
   else setEvents((eventRows||[]) as Event[]);
  }else setEvents([]);
  setLoading(false);
 },[]);
 useEffect(()=>{void load()},[load]);
 async function update(booking:Booking,action:"confirm"|"decline"|"vendor_start"|"vendor_complete"){
  const db=getSupabase();if(!db)return;
  setBusy(booking.id);setError("");setNotice("");
  const isDecision=action==="confirm"||action==="decline";
  const functionName=isDecision?"vendor-respond-booking":"advance-booking-status";
  const body=isDecision?{booking_id:booking.id,decision:action}:{booking_id:booking.id,action};
  const {data,error:e}=await db.functions.invoke(functionName,{body});
  if(e||data?.error){setError(data?.error||e?.message||"Booking could not be updated.");setBusy("");return;}
  setNotice(data?.already_processed?"This booking update was already applied.":`Booking ${booking.booking_reference} updated: ${labels[data?.status||""]||data?.status||"saved"}.`);
  setBusy("");await load();
 }
 return <main className="workspace vendor-bookings-page">
  <header><a href="/vendor/inbox" className="back-link"><ArrowLeft size={15}/> Vendor workspace</a><a href="/" className="back-link">WEDVIRA</a></header>
  <section>
   <div className="eyebrow"><ClipboardList size={14}/> VENDOR BOOKING MANAGEMENT</div>
   <h1>Manage your bookings.<br/><em>Every update matters.</em></h1>
   <p>Confirm accepted quote requests, track work in progress and keep couples informed.</p>
   <div style={{display:"flex",justifyContent:"flex-end",margin:"18px 0"}}><button onClick={()=>void load()} disabled={loading} style={{display:"inline-flex",alignItems:"center",gap:8}}><RefreshCw size={15}/> Refresh</button></div>
   {error&&<p role="alert" style={{padding:12,border:"1px solid #a66",borderRadius:10}}>{error}</p>}
   {notice&&<p role="status">{notice}</p>}
   {loading?<div className="workspace-card">Loading bookings…</div>:bookings.length===0?
    <div className="workspace-card"><ClipboardList size={28}/><h2>No bookings to manage yet</h2><p>When a couple accepts your quote, the booking will appear here.</p><a href="/vendor/inbox">Open enquiry inbox →</a></div>:
    <div style={{display:"grid",gap:14}}>
     {bookings.map(booking=>{
      const timeline=events.filter(x=>x.booking_id===booking.id);
      const actions: {action:"confirm"|"decline"|"vendor_start"|"vendor_complete";label:string}[]=booking.status==="requested"?[{action:"confirm",label:"Confirm booking"},{action:"decline",label:"Decline request"}]:booking.status==="confirmed"?[{action:"vendor_start",label:"Mark work started"}]:booking.status==="in_progress"?[{action:"vendor_complete",label:"Mark completed"}]:[];
      const project=booking.wedding_projects;
      return <article key={booking.id} className="workspace-card" style={{textAlign:"left",display:"grid",gap:11}}>
       <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
        <div><small>BOOKING REFERENCE</small><h2 style={{margin:"4px 0"}}>{booking.booking_reference}</h2></div>
        <span style={{alignSelf:"flex-start",border:"1px solid #a99b86",borderRadius:20,padding:"6px 11px",fontSize:12}}>{labels[booking.status]||booking.status}</span>
       </div>
       <div><strong>{project?.title||"Wedding project"}</strong><div style={{fontSize:13,opacity:.75}}>{project?.city||"Location not provided"}{project?.guest_count? " · "+project.guest_count+" guests":""}</div></div>
       <div style={{display:"flex",gap:18,flexWrap:"wrap",fontSize:13}}><span><strong>{money(Number(booking.agreed_amount),booking.currency)}</strong> agreed amount</span>{booking.event_date&&<span><CalendarDays size={14} style={{verticalAlign:"middle"}}/> {dateLabel(booking.event_date)}</span>}</div>
       {actions.length>0&&<div style={{display:"flex",gap:8,flexWrap:"wrap",borderTop:"1px solid #817a70",paddingTop:12}}>
        {actions.map(item=><button key={item.action} disabled={busy===booking.id} onClick={()=>void update(booking,item.action)}>{busy===booking.id?"Updating…":item.label}</button>)}
       </div>}
       <div style={{borderTop:"1px solid #817a70",paddingTop:10}}><strong>Activity timeline</strong>
        {timeline.length===0?<p style={{fontSize:13}}>No activity recorded yet.</p>:<ol style={{margin:"8px 0 0",paddingLeft:20,display:"grid",gap:8}}>{timeline.map(event=><li key={event.id}><strong>{event.event_type.replaceAll("_"," ")}</strong><div style={{fontSize:13}}>{event.description||"Booking updated"}</div><small>{new Date(event.created_at).toLocaleString("en-IN")}</small></li>)}</ol>}
       </div>
      </article>
     })}
    </div>}
  </section>
 </main>;
}
