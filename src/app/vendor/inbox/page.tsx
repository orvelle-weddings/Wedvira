"use client";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Inbox, Send, RefreshCw } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

type Enquiry = { enquiry_id:string; status:string; assigned_at:string; enquiries:{id:string;subject:string;message:string;categories:string[];status:string;created_at:string;wedding_projects:{title:string;event_date:string|null;city:string|null;guest_count:number|null;budget_min:number|null;budget_max:number|null;currency:string}} };
type Quote = { id:string; enquiry_id:string; version:number; amount:number; currency:string; status:string; valid_until:string|null; created_at:string };
type SharedLead = { id:string; full_name:string; phone:string; email:string|null; city:string|null; event_date:string|null; guest_count:number|null; budget_min:number|null; budget_max:number|null; currency_code:string; categories:string[]; message:string|null; event_details?:{name:string;date:string|null;start_time?:string|null;end_time?:string|null;city?:string|null;venue?:string|null;guest_count?:number|null;special_requirements?:string|null}[]; created_at:string };
export default function VendorInboxPage(){
 const [rows,setRows]=useState<Enquiry[]>([]),[quotes,setQuotes]=useState<Quote[]>([]),[sharedLeads,setSharedLeads]=useState<SharedLead[]>([]);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [amount,setAmount]=useState<Record<string,string>>({}),[scope,setScope]=useState<Record<string,string>>({}),[exclusions,setExclusions]=useState<Record<string,string>>({}),[valid,setValid]=useState<Record<string,string>>({});
 const load=useCallback(async()=>{
  const db=getSupabase(); if(!db){setError("Supabase is not configured.");setLoading(false);return;}
  setLoading(true);setError("");
  const [assignedResult,sharedResult]=await Promise.all([
   db.functions.invoke("vendor-submit-quote",{method:"GET"}),
   db.functions.invoke("vendor-lead-inbox",{method:"GET"})
  ]);
  const assignedError=assignedResult.error||assignedResult.data?.error;
  const sharedError=sharedResult.error||sharedResult.data?.error;
  setRows(assignedError?[]:assignedResult.data?.enquiries||[]);
  setQuotes(assignedError?[]:assignedResult.data?.quotes||[]);
  setSharedLeads(sharedError?[]:sharedResult.data?.leads||[]);
  const errors=[
   assignedError?(assignedResult.data?.error||assignedResult.error?.message||"Could not load assigned enquiries."):null,
   sharedError?(sharedResult.data?.error||sharedResult.error?.message||"Could not load consented WEDVIRA leads."):null
  ].filter(Boolean);
  setError(errors.join(" "));
  setLoading(false);
 },[]);
 useEffect(()=>{void load()},[load]);
 async function submit(id:string){
  const db=getSupabase();if(!db)return;
  const price=Number(amount[id]),included=(scope[id]||"").split("\n").map(x=>x.trim()).filter(Boolean);
  if(!Number.isFinite(price)||price<0||!included.length){setError("Enter a valid amount and at least one included service.");return;}
  setBusy(id);setError("");setNotice("");
  try {
   const {data,error:e}=await db.functions.invoke("vendor-submit-quote",{body:{enquiry_id:id,amount:price,currency:"INR",scope:{included},exclusions:exclusions[id]||"",valid_until:valid[id]||null}});
   if(e||data?.error)throw new Error(data?.error||e?.message||"Quote could not be submitted.");
   setNotice("Quote submitted successfully.");
   await load();
  } catch(error) {
   setError(error instanceof Error?error.message:"Quote could not be submitted.");
  } finally {
   setBusy("");
  }
 }
 const money=(v:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(v);
 return <main className="workspace vendor-inbox-page"><header><a href="/vendor/onboarding" className="back-link"><ArrowLeft size={15}/> Vendor workspace</a><nav style={{display:"flex",gap:14,alignItems:"center"}}><a href="/vendor/bookings" className="back-link">Bookings</a><a href="/" className="back-link">WEDVIRA</a></nav></header><section>
  <div className="eyebrow"><Inbox size={14}/> VENDOR LEAD INBOX</div><h1>Your next booking<br/><em>starts here.</em></h1><p>Review enquiries assigned to your verified vendor profile and send clear, itemized quotes.</p>
  <div style={{display:"flex",justifyContent:"flex-end",margin:"18px 0"}}><button onClick={()=>void load()} disabled={loading} style={{display:"inline-flex",alignItems:"center",gap:8}}><RefreshCw size={15}/> Refresh</button></div>
  {error&&<p role="alert" style={{padding:12,border:"1px solid #a66",borderRadius:10}}>{error}</p>}{notice&&<p role="status">{notice}</p>}
  {!loading&&sharedLeads.length>0&&<section style={{display:"grid",gap:12,marginBottom:18}}>
   <div><div className="eyebrow">WEDVIRA CONSENTED LEADS</div><h2 style={{margin:"6px 0"}}>New shared enquiries</h2><p>These customers explicitly agreed to share their enquiry details with matched vendors.</p></div>
   {sharedLeads.map(lead=><article key={lead.id} className="workspace-card" style={{textAlign:"left",display:"grid",gap:9}}>
    <div><div className="eyebrow">{lead.city||"Wedding enquiry"} · {new Date(lead.created_at).toLocaleDateString("en-IN")}</div><h2 style={{margin:"5px 0"}}>{lead.full_name}</h2></div>
    <div style={{display:"flex",gap:14,flexWrap:"wrap",fontSize:13}}><span>Phone: <a href={"tel:"+lead.phone}>{lead.phone}</a></span>{lead.email&&<span>Email: <a href={"mailto:"+lead.email}>{lead.email}</a></span>}</div>
    <div style={{display:"flex",gap:14,flexWrap:"wrap",fontSize:13,opacity:.85}}>{lead.event_date&&<span>Event: {lead.event_date}</span>}{lead.guest_count&&<span>Guests: {lead.guest_count}</span>}{lead.budget_min!=null&&<span>Budget: {money(Number(lead.budget_min))} – {money(Number(lead.budget_max??lead.budget_min))}</span>}</div>
    {(lead.event_details?.length ?? 0)>0&&<div style={{display:"grid",gap:7}}><b style={{fontSize:13}}>Function schedule</b>{lead.event_details?.map((event,index)=><div key={`${event.name}-${index}`} style={{fontSize:13,padding:"8px 10px",border:"1px solid var(--line,#aaa)",borderRadius:8}}><b>{event.name}</b><div>{[event.date,event.start_time&&event.end_time?`${event.start_time}–${event.end_time}`:event.start_time||event.end_time,event.city,event.venue,event.guest_count?`${event.guest_count} guests`:null].filter(Boolean).join(" · ")}</div>{event.special_requirements&&<div>{event.special_requirements}</div>}</div>)}</div>}
    {lead.categories?.length>0&&<p style={{fontSize:13,margin:0}}>Services: {lead.categories.join(", ")}</p>}
    {lead.message&&<p style={{whiteSpace:"pre-wrap",fontSize:13,margin:0}}>{lead.message}</p>}
   </article>)}
  </section>}
  {loading?<div className="workspace-card">Loading enquiries…</div>:rows.length===0?<div className="workspace-card"><Inbox size={28}/><h2>No assigned enquiries yet</h2><p>When a couple sends an enquiry that matches your published vendor profile, it will appear here.</p></div>:<div style={{display:"grid",gap:16}}>
   {rows.map(row=>{const e=row.enquiries,p=e.wedding_projects,q=quotes.filter(x=>x.enquiry_id===row.enquiry_id);return <article key={row.enquiry_id} className="workspace-card" style={{textAlign:"left",display:"grid",gap:12}}>
    <div><div className="eyebrow">{p.city||"Wedding enquiry"} · {new Date(e.created_at).toLocaleDateString("en-IN")}</div><h2 style={{margin:"6px 0"}}>{e.subject||p.title}</h2><p style={{whiteSpace:"pre-wrap"}}>{e.message}</p>{e.categories?.length>0&&<p style={{fontSize:13,margin:0}}>Services: {e.categories.join(", ")}</p>}</div>
    <div style={{display:"flex",gap:14,flexWrap:"wrap",fontSize:13,opacity:.85}}>{p.event_date&&<span>Event: {p.event_date}</span>}{p.guest_count&&<span>Guests: {p.guest_count}</span>}{p.budget_min!==null&&<span>Budget: {money(Number(p.budget_min))}</span>}</div>
    {q.map(x=><div key={x.id} style={{padding:10,border:"1px solid var(--line,#aaa)",borderRadius:10,fontSize:13}}>Quote v{x.version}: <strong>{money(Number(x.amount))}</strong> · {x.status.replace("_"," ")}</div>)}
    <div style={{borderTop:"1px solid var(--line,#888)",paddingTop:12,display:"grid",gap:10}}>
     <strong>Send / revise quote</strong>
     <label>Quote amount (₹)<input type="number" min="0" step="1" value={amount[row.enquiry_id]??""} onChange={ev=>setAmount(s=>({...s,[row.enquiry_id]:ev.target.value}))} placeholder="e.g. 75000"/></label>
     <label>What's included (one item per line)<textarea rows={4} value={scope[row.enquiry_id]??""} onChange={ev=>setScope(s=>({...s,[row.enquiry_id]:ev.target.value}))} placeholder={"Photography coverage\nCinematic highlight film\nEdited digital gallery"}/></label>
     <label>Exclusions / notes<textarea rows={2} value={exclusions[row.enquiry_id]??""} onChange={ev=>setExclusions(s=>({...s,[row.enquiry_id]:ev.target.value}))} placeholder="Travel, accommodation, extra hours…"/></label>
     <label>Quote valid until<input type="date" value={valid[row.enquiry_id]??""} onChange={ev=>setValid(s=>({...s,[row.enquiry_id]:ev.target.value}))}/></label>
     <button disabled={busy===row.enquiry_id} onClick={()=>void submit(row.enquiry_id)} style={{display:"inline-flex",justifyContent:"center",alignItems:"center",gap:8}}><Send size={15}/>{busy===row.enquiry_id?"Submitting…":"Submit quote"}</button>
    </div>
   </article>})}
  </div>}
 </section></main>
}
