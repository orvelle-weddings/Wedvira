"use client";

import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, HeartHandshake } from "lucide-react";
import { normalizeWeddingCategory, WEDVIRA_CATEGORIES } from "@/lib/wedvira-categories";

const EVENT_OPTIONS = [
  "Engagement", "Roka", "Pre-wedding", "Haldi", "Mehendi", "Sangeet", "Wedding", "Reception", "Other function",
] as const;

const BUDGET_OPTIONS = [
  { label: "₹10,000 – ₹50,000", min: 10000, max: 50000 },
  { label: "₹50,000 – ₹1 lakh", min: 50000, max: 100000 },
  { label: "₹1 lakh – ₹3 lakh", min: 100000, max: 300000 },
  { label: "₹3 lakh – ₹5 lakh", min: 300000, max: 500000 },
  { label: "₹5 lakh – ₹10 lakh", min: 500000, max: 1000000 },
  { label: "₹10 lakh – ₹25 lakh", min: 1000000, max: 2500000 },
  { label: "₹25 lakh – ₹50 lakh", min: 2500000, max: 5000000 },
  { label: "₹50 lakh – ₹1 crore", min: 5000000, max: 10000000 },
  { label: "₹1 crore – ₹3 crore", min: 10000000, max: 30000000 },
  { label: "₹3 crore – ₹5 crore", min: 30000000, max: 50000000 },
  { label: "₹5 crore – ₹10 crore", min: 50000000, max: 100000000 },
  { label: "₹10 crore – ₹25 crore", min: 100000000, max: 250000000 },
  { label: "₹25 crore – ₹50 crore", min: 250000000, max: 500000000 },
  { label: "₹50 crore – ₹100 crore", min: 500000000, max: 1000000000 },
  { label: "Above ₹100 crore", min: 1000000000, max: null },
] as const;

export default function EnquiryPage() {
  const [name,setName]=useState("");
  const [phone,setPhone]=useState("");
  const [email,setEmail]=useState("");
  const [city,setCity]=useState("");
  const [eventTypes,setEventTypes]=useState<string[]>([]);
  const [eventDates,setEventDates]=useState<Record<string,string>>({});
  const [guests,setGuests]=useState("");
  const [budget,setBudget]=useState("");
  const [selected,setSelected]=useState<string[]>([]);
  const [vendorContext,setVendorContext]=useState("");
  useEffect(()=>{const params=new URLSearchParams(window.location.search);const category=params.get("category");const vendor=params.get("vendor");if(category)setSelected([normalizeWeddingCategory(category)]);if(vendor)setVendorContext(vendor);},[]);
  const [message,setMessage]=useState("");
  const [consent,setConsent]=useState(false);
  const [consentToShare,setConsentToShare]=useState(false);
  const [website,setWebsite]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState(false);
  const [enquiryId,setEnquiryId]=useState("");

  function toggleCategory(value:string) {
    setSelected(current=>current.includes(value)?current.filter(x=>x!==value):[...current,value]);
  }
  function toggleEvent(value:string) {
    setEventTypes(current=>current.includes(value)?current.filter(x=>x!==value):[...current,value]);
  }

  async function submit(e:FormEvent) {
    e.preventDefault();
    if(eventTypes.length===0){setError("Please select at least one function.");return;}
    if(!consent){setError("Please allow WEDVIRA to contact you about this enquiry.");return;}
    const chosenBudget=BUDGET_OPTIONS.find(option=>String(option.min)===budget);
    const schedule=eventTypes.map(type=>`${type}: ${eventDates[type]||"Date to be confirmed"}`).join("\n");
    const notes=[vendorContext?`Customer is enquiring about: ${vendorContext}`:"",`Function schedule:\n${schedule}`,message.trim()].filter(Boolean).join("\n\n");
    setBusy(true);setError("");
    try {
      const response=await fetch("/api/public-lead-intake",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          full_name:name.trim(),phone:phone.trim(),email:email.trim()||null,city:city.trim()||null,
          event_date:eventDates["Wedding"]||eventTypes.map(type=>eventDates[type]).find(Boolean)||null,
          guest_count:eventTypes.includes("Wedding")&&guests?Number(guests):null,
          budget_min:chosenBudget?.min??null,budget_max:chosenBudget?.max??null,categories:selected,
          event_types:eventTypes,message:notes||null,
          source:"wedvira_mobile_web",coordination_mode:"wedvira_assist",
          consent_to_contact:consent,consent_to_share:consentToShare,website
        })
      });
      const result=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(result.error||"We couldn't send your enquiry. Please try again.");
      if(typeof result.enquiry_id==="string")setEnquiryId(result.enquiry_id);
      setSuccess(true);
    } catch(err) {
      setError(err instanceof Error?err.message:"Something went wrong. Please try again.");
    } finally {setBusy(false);}
  }

  if(success) return <main className="workspace"><header><a href="/" className="back-link"><ArrowLeft size={15}/> WEDVIRA</a></header><section><div className="workspace-card"><CheckCircle2 size={34}/><div className="eyebrow">ENQUIRY RECEIVED</div><h1>We’ll help you find<br/><em>your celebration team.</em></h1><p>Your enquiry has been submitted. Our team can review your functions and match suitable verified professionals.</p>{enquiryId&&<p className="eyebrow">YOUR ENQUIRY REFERENCE: WED-{enquiryId.slice(0,8).toUpperCase()}</p>}<p>You can quote this reference when contacting WEDVIRA about your request.</p><a className="join-button" href="/">Back to WEDVIRA <ArrowRight size={16}/></a></div></section></main>;

  return <main className="workspace">
    <header><a href="/" className="back-link"><ArrowLeft size={15}/> WEDVIRA</a><a href="/vendors">Explore vendors</a></header>
    <section>
      <div className="eyebrow"><HeartHandshake size={14}/> LET WEDVIRA HELP</div>
      <h1>Tell us about your<br/><em>celebration.</em></h1>
      <p>Select your functions first. You can add a separate date for every function.</p>
      <form onSubmit={submit} className="workspace-card" style={{display:"grid",gap:16,textAlign:"left",marginTop:24}}>
        <label>Your name<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="Full name"/></label>
        <label>Mobile number<input required type="tel" minLength={8} maxLength={20} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="10-digit mobile number"/></label>
        <label>Email (optional)<input type="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
        <label>Celebration city<input maxLength={120} value={city} onChange={e=>setCity(e.target.value)} placeholder="e.g. Mumbai"/></label>

        <div>
          <strong>1. Which functions are you planning?</strong>
          <p style={{fontSize:13,opacity:.75,margin:"5px 0 10px"}}>Select all that apply.</p>
          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            {EVENT_OPTIONS.map(type=><button type="button" key={type} onClick={()=>toggleEvent(type)} aria-pressed={eventTypes.includes(type)} style={{border:"1px solid #a99b86",borderRadius:22,padding:"10px 14px",background:eventTypes.includes(type)?"#e8dfd0":"transparent",color:eventTypes.includes(type)?"#182338":"inherit",fontWeight:eventTypes.includes(type)?700:500}}>{eventTypes.includes(type)?"✓ ":""}{type}</button>)}
          </div>
        </div>

        {eventTypes.length>0&&<div style={{display:"grid",gap:12}}>
          <strong>2. Select the date for each function</strong>
          {EVENT_OPTIONS.filter(type=>eventTypes.includes(type)).map(type=><label key={type}>{type} date<input type="date" value={eventDates[type]||""} onChange={e=>setEventDates(current=>({...current,[type]:e.target.value}))}/></label>)}
          <small style={{opacity:.75}}>If a date is not fixed yet, leave it blank. You can update it later.</small>
        </div>}

        {eventTypes.includes("Wedding")&&<label>3. Expected guests at the wedding<input type="number" min="1" max="100000" value={guests} onChange={e=>setGuests(e.target.value)} placeholder="e.g. 300"/></label>}

        <label>4. Approximate total celebration budget
          <select required value={budget} onChange={e=>setBudget(e.target.value)} style={{width:"100%",padding:"13px 14px",border:"1px solid #a99b86",borderRadius:10,background:"#f5f0e7",color:"#182338",fontSize:16}}>
            <option value="">Select your budget range</option>
            {BUDGET_OPTIONS.map(option=><option key={option.min} value={String(option.min)}>{option.label}</option>)}
          </select>
        </label>

        {vendorContext&&<p className="eyebrow">ENQUIRY ABOUT: {vendorContext}</p>}
        <div><strong>What services do you need?</strong><div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:10}}>{WEDVIRA_CATEGORIES.filter(c=>c.id!=="other").map(c=><button type="button" key={c.id} onClick={()=>toggleCategory(c.id)} aria-pressed={selected.includes(c.id)} style={{border:"1px solid #a99b86",borderRadius:22,padding:"8px 12px",background:selected.includes(c.id)?"#e8dfd0":"transparent",color:selected.includes(c.id)?"#182338":"inherit"}}>{c.label}</button>)}</div></div>
        <label>Anything else we should know?<textarea rows={4} maxLength={3000} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Share your preferences or requirements"/></label>
        <label style={{position:"absolute",left:"-10000px"}} aria-hidden="true">Leave this field empty<input tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/></label>
        <label style={{display:"flex",alignItems:"flex-start",gap:10}}><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} required style={{width:18,height:18,marginTop:3}}/><span>I agree that WEDVIRA may contact me about this enquiry. My details will only be shared with vendors if I separately agree.</span></label>
        <label style={{display:"flex",alignItems:"flex-start",gap:10}}><input type="checkbox" checked={consentToShare} onChange={e=>setConsentToShare(e.target.checked)} style={{width:18,height:18,marginTop:3}}/><span><strong>Optional:</strong> I agree that WEDVIRA may share the celebration requirements and my contact details with relevant verified vendors so they can contact me with availability and quotes. I can leave this unchecked and still submit my enquiry.</span></label>
        {error&&<p role="alert" style={{color:"#efb8b8"}}>{error}</p>}
        <button type="submit" disabled={busy}>{busy?"Sending enquiry…":"Send my enquiry"} <ArrowRight size={16}/></button>
        <small>Your enquiry is subject to verification and vendor availability. Submitting does not confirm a booking.</small>
      </form>
    </section>
  </main>;
}
