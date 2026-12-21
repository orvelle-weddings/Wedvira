"use client";

import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, HeartHandshake } from "lucide-react";

const categories = ["Photography", "Videography", "Venue", "Wedding Planning", "Decor & Flowers", "Catering", "Makeup & Hair", "Bridal Wear", "Groom Wear", "Mehendi", "Music & Entertainment", "Invitations", "Jewellery"];

export default function EnquiryPage() {
  const [name,setName]=useState("");
  const [phone,setPhone]=useState("");
  const [email,setEmail]=useState("");
  const [city,setCity]=useState("");
  const [date,setDate]=useState("");
  const [guests,setGuests]=useState("");
  const [budget,setBudget]=useState("");
  const [selected,setSelected]=useState<string[]>([]);
  const [vendorContext,setVendorContext]=useState("");
  useEffect(()=>{const params=new URLSearchParams(window.location.search);const category=params.get("category");const vendor=params.get("vendor");if(category)setSelected([category]);if(vendor)setVendorContext(vendor);},[]);
  const [message,setMessage]=useState("");
  const [consent,setConsent]=useState(false);
  const [consentToShare,setConsentToShare]=useState(false);
  const [website,setWebsite]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState(false);

  function toggleCategory(value:string) {
    setSelected(current=>current.includes(value)?current.filter(x=>x!==value):[...current,value]);
  }

  async function submit(e:FormEvent) {
    e.preventDefault();
    if(!consent){setError("Please allow WEDVIRA to contact you about this enquiry.");return;}
    setBusy(true);setError("");
    try {
      const supabaseUrl=process.env.NEXT_PUBLIC_SUPABASE_URL;
      const supabaseKey=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY??process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if(!supabaseUrl||!supabaseKey) throw new Error("WEDVIRA enquiry service is not configured. Please try again later.");
      const intakeUrl=new URL("/functions/v1/public-lead-intake",supabaseUrl).toString();
      const response=await fetch(intakeUrl,{
        method:"POST",
        headers:{"Content-Type":"application/json","apikey":supabaseKey},
        body:JSON.stringify({
          full_name:name.trim(),phone:phone.trim(),email:email.trim()||null,city:city.trim()||null,
          event_date:date||null,guest_count:guests?Number(guests):null,
          budget_max:budget?Number(budget):null,categories:selected,
          event_types:["Wedding"],message:[vendorContext?`Customer is enquiring about: ${vendorContext}`:"",message.trim()].filter(Boolean).join("\
")||null,
          source:"wedvira_mobile_web",coordination_mode:"wedvira_assist",
          consent_to_contact:consent,consent_to_share:consentToShare,website
        })
      });
      const result=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(result.error||"We couldn't send your enquiry. Please try again.");
      setSuccess(true);
    } catch(err) {
      setError(err instanceof Error?err.message:"Something went wrong. Please try again.");
    } finally {setBusy(false);}
  }

  if(success) return <main className="workspace"><header><a href="/" className="back-link"><ArrowLeft size={15}/> WEDVIRA</a></header><section><div className="workspace-card"><CheckCircle2 size={34}/><div className="eyebrow">ENQUIRY RECEIVED</div><h1>We’ll help you find<br/><em>your wedding team.</em></h1><p>Your enquiry has been submitted. Our team can review your requirements and match suitable verified professionals.</p><a className="join-button" href="/">Back to WEDVIRA <ArrowRight size={16}/></a></div></section></main>;

  return <main className="workspace">
    <header><a href="/" className="back-link"><ArrowLeft size={15}/> WEDVIRA</a><a href="/vendors">Explore vendors</a></header>
    <section>
      <div className="eyebrow"><HeartHandshake size={14}/> LET WEDVIRA HELP</div>
      <h1>Tell us about your<br/><em>celebration.</em></h1>
      <p>Share a few details and we’ll help you discover wedding professionals for your requirements.</p>
      <form onSubmit={submit} className="workspace-card" style={{display:"grid",gap:14,textAlign:"left",marginTop:24}}>
        <label>Your name<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="Full name"/></label>
        <label>Mobile number<input required type="tel" minLength={8} maxLength={20} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="10-digit mobile number"/></label>
        <label>Email (optional)<input type="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
        <label>Wedding city<input maxLength={120} value={city} onChange={e=>setCity(e.target.value)} placeholder="e.g. Mumbai"/></label>
        <label>Wedding date<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
        <label>Expected guests<input type="number" min="1" max="100000" value={guests} onChange={e=>setGuests(e.target.value)} placeholder="e.g. 300"/></label>
        <label>Approximate total budget (₹)<input type="number" min="0" value={budget} onChange={e=>setBudget(e.target.value)} placeholder="e.g. 1000000"/></label>
        {vendorContext&&<p className="eyebrow">ENQUIRY ABOUT: {vendorContext}</p>}
        <div><strong>What services do you need?</strong><div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:10}}>{categories.map(c=><button type="button" key={c} onClick={()=>toggleCategory(c)} aria-pressed={selected.includes(c)} style={{border:"1px solid #a99b86",borderRadius:22,padding:"8px 12px",background:selected.includes(c)?"#e8dfd0":"transparent",color:selected.includes(c)?"#182338":"inherit"}}>{c}</button>)}</div></div>
        <label>Anything else we should know?<textarea rows={4} maxLength={3000} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Share your preferences or requirements"/></label>
        <label style={{position:"absolute",left:"-10000px"}} aria-hidden="true">Leave this field empty<input tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/></label>
        <label style={{display:"flex",alignItems:"flex-start",gap:10}}><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} required style={{width:18,height:18,marginTop:3}}/><span>I agree that WEDVIRA may contact me about this enquiry. My details will only be shared with vendors if I separately agree.</span></label>
        <label style={{display:"flex",alignItems:"flex-start",gap:10}}><input type="checkbox" checked={consentToShare} onChange={e=>setConsentToShare(e.target.checked)} style={{width:18,height:18,marginTop:3}}/><span><strong>Optional:</strong> I agree that WEDVIRA may share the wedding requirements and my contact details with relevant verified vendors so they can contact me with availability and quotes. I can leave this unchecked and still submit my enquiry.</span></label>
        {error&&<p role="alert" style={{color:"#efb8b8"}}>{error}</p>}
        <button type="submit" disabled={busy}>{busy?"Sending enquiry…":"Send my enquiry"} <ArrowRight size={16}/></button>
        <small>Your enquiry is subject to verification and vendor availability. Submitting does not confirm a booking.</small>
      </form>
    </section>
  </main>;
}
