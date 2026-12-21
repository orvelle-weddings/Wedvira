"use client";
import { useCallback,useEffect,useState } from "react";
import { ArrowLeft,CheckCircle2,RefreshCw,FileText } from "lucide-react";
import { getSupabase } from "@/lib/supabase";
type Quote={id:string;enquiry_id:string;version:number;amount:number;currency:string;scope:Record<string,unknown>;exclusions:string|null;valid_until:string|null;status:string;created_at:string;vendor:{display_name:string;primary_category:string}|null;enquiry:{subject:string;message:string}|null;project:{title:string;event_date:string|null;city:string|null}|null};
type BookingConfirmation={reference:string|null;status:string|null};
export default function CustomerQuotesPage(){
 const [quotes,setQuotes]=useState<Quote[]>([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState(""),[booking,setBooking]=useState<BookingConfirmation|null>(null);
 const load=useCallback(async()=>{const db=getSupabase();if(!db){setError("Supabase is not configured.");setLoading(false);return;}setLoading(true);setError("");const {data,error:e}=await db.functions.invoke("customer-quotes",{method:"GET"});if(e||data?.error){setError(data?.error||e?.message||"Could not load quotes.");setLoading(false);return;}setQuotes(data.quotes||[]);setLoading(false);},[]);
 useEffect(()=>{const db=getSupabase();if(!db){void load();return;}void db.auth.getUser().then(({data})=>{if(!data.user){window.location.href="/login?next=/my-weddings/quotes";return;}void load();});},[load]);
 async function accept(id:string){const db=getSupabase();if(!db)return;setBusy(id);setError("");setNotice("");setBooking(null);const {data,error:e}=await db.functions.invoke("customer-accept-quote",{body:{quote_id:id}});if(e||data?.error){setError(data?.error||e?.message||"Could not accept this quote.");setBusy("");return;}const reference=typeof data?.booking_reference==="string"?data.booking_reference:typeof data?.booking?.booking_reference==="string"?data.booking.booking_reference:typeof data?.booking?.reference==="string"?data.booking.reference:null;const status=typeof data?.status==="string"?data.status:typeof data?.booking?.status==="string"?data.booking.status:null;setBooking({reference,status});setNotice("Quote accepted. Your booking request has been created.");setBusy("");await load();}
 const money=(v:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(v);
 const included=(scope:Record<string,unknown>)=>Array.isArray(scope?.included)?scope.included.map(String):Object.entries(scope||{}).map(([k,v])=>k+": "+String(v));
 return <main className="workspace"><header><a href="/my-weddings" className="back-link"><ArrowLeft size={15}/> My weddings</a><a href="/" className="back-link">WEDVIRA</a></header><section>
 <div className="eyebrow"><FileText size={14}/> VENDOR QUOTES</div><h1>Compare your options.<br/><em>Choose with clarity.</em></h1><p>Review vendor proposals and accept the quote that works for your celebration.</p>
 <div style={{display:"flex",justifyContent:"flex-end",margin:"18px 0"}}><button onClick={()=>void load()} disabled={loading} style={{display:"inline-flex",alignItems:"center",gap:8}}><RefreshCw size={15}/> Refresh</button></div>
 {error&&<p role="alert" style={{padding:12,border:"1px solid #a66",borderRadius:10}}>{error}</p>}{notice&&<div role="status" className="workspace-card" style={{textAlign:"left",border:"1px solid #6b9b7a",marginBottom:16}}><p style={{margin:"0 0 8px",fontWeight:650}}><CheckCircle2 size={16} style={{display:"inline",verticalAlign:"middle",marginRight:6}}/>{notice}</p>{booking?.reference&&<p style={{margin:"4px 0"}}>Booking reference: <strong>{booking.reference}</strong></p>}{booking?.status&&<p style={{margin:"4px 0"}}>Booking status: <strong>{booking.status.replaceAll("_"," ")}</strong></p>}<a href="/my-weddings">View your wedding workspace →</a></div>}
 {loading?<div className="workspace-card">Loading your quotes…</div>:quotes.length===0?<div className="workspace-card"><FileText size={28}/><h2>No quotes received yet</h2><p>Once a matched vendor submits a proposal for your enquiry, it will appear here.</p><a href="/vendors">Explore vendors →</a></div>:<div style={{display:"grid",gap:16}}>
 {quotes.map(q=><article key={q.id} className="workspace-card" style={{textAlign:"left",display:"grid",gap:10}}>
 <div className="eyebrow">{q.project?.city||"Your wedding"} · {q.project?.title||q.enquiry?.subject||"Enquiry"}</div><h2 style={{margin:0}}>{q.vendor?.display_name||"Vendor"} <small style={{fontSize:13,opacity:.7}}>· {q.vendor?.primary_category||"Service"}</small></h2>
 <div style={{fontSize:28,fontWeight:650}}>{money(Number(q.amount))}</div><p style={{margin:0,fontSize:13}}>Quote v{q.version} · {q.status.replace("_"," ")}{q.valid_until?" · Valid until "+q.valid_until:""}</p>
 <strong>Included</strong><ul style={{margin:"0 0 0 18px"}}>{included(q.scope).map((x,i)=><li key={i}>{x}</li>)}</ul>{q.exclusions&&<p><strong>Exclusions:</strong> {q.exclusions}</p>}
 {q.status==="submitted"?<button disabled={busy===q.id} onClick={()=>void accept(q.id)} style={{display:"inline-flex",justifyContent:"center",alignItems:"center",gap:8}}><CheckCircle2 size={16}/>{busy===q.id?"Accepting…":"Accept this quote"}</button>:null}
 </article>)}
 </div>}
 </section></main>
}
