"use client";

import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, HeartHandshake } from "lucide-react";
import { normalizeWeddingCategory, WEDVIRA_CATEGORIES } from "@/lib/wedvira-categories";

const EVENT_OPTIONS = [
  "Engagement", "Roka", "Pre-wedding", "Haldi", "Mehendi", "Sangeet", "Wedding", "Reception", "Birthday", "Anniversary", "Baby shower", "Naming ceremony", "Corporate event", "Party", "Other function",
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
  const [eventDetails,setEventDetails]=useState<Record<string,{date:string;start_time:string;end_time:string;city:string;venue:string;guests:string;requirements:string}>>({});
  const [customEvent,setCustomEvent]=useState("");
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
    setEventTypes(current=>current.includes(value)?current.filter(x=>x!==value):current.length>=20?current:[...current,value]);
  }
  function updateEvent(value:string,field:keyof (typeof eventDetails)[string],next:string) {
    setEventDetails(current=>({...current,[value]:{...current[value],[field]:next}}));
  }
  function addCustomEvent() {
    const value=customEvent.trim().slice(0,60);
    if(!value||eventTypes.length>=20||eventTypes.some(x=>x.toLowerCase()===value.toLowerCase()))return;
    setEventTypes(current=>[...current,value]);setCustomEvent("");
  }

  async function saveDraft() {
    setBusy(true);setError("");
    try {
      const response=await fetch("/api/customer-enquiry-draft",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({draft:{full_name:name,phone,email,city,event_types:eventTypes,event_details:eventDetails,guest_count:guests,budget,categories:selected,message}})});
      const result=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(result.error||"Please sign in to save your enquiry.");
      setError("Your private enquiry draft has been saved to your account.");
    } catch(err) { setError(err instanceof Error?err.message:"Unable to save draft."); }
    finally { setBusy(false); }
  }

  async function resumeDraft() {
    setBusy(true);setError("");
    try {
      const response=await fetch("/api/customer-enquiry-draft",{method:"GET",cache:"no-store"});
      const result=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(result.error||"Unable to load your saved enquiry.");
      const draft=result.draft?.draft_data;
      if(!draft){setError("No saved enquiry draft was found for this account.");return;}
      setName(String(draft.full_name??""));setPhone(String(draft.phone??""));setEmail(String(draft.email??""));setCity(String(draft.city??""));
      setEventTypes(Array.isArray(draft.event_types)?draft.event_types.slice(0,20):[]);
      setEventDetails(draft.event_details&&typeof draft.event_details==="object"?draft.event_details:{});
      setGuests(String(draft.guest_count??""));setBudget(String(draft.budget??""));
      setSelected(Array.isArray(draft.categories)?draft.categories:[]);setMessage(String(draft.message??""));
      setConsent(false);setConsentToShare(false);
      setError("Saved enquiry restored. Please review it and give fresh consent before submitting.");
    } catch(err) { setError(err instanceof Error?err.message:"Unable to resume draft."); }
    finally { setBusy(false); }
  }

  async function submit(e:FormEvent) {
    e.preventDefault();
    if(eventTypes.length===0){setError("Please select at least one function.");return;}
    if(!consent){setError("Please allow WEDVIRA to contact you about this enquiry.");return;}
    const chosenBudget=BUDGET_OPTIONS.find(option=>String(option.min)===budget);
    const details=eventTypes.map(type=>({name:type,date:eventDetails[type]?.date||null,start_time:eventDetails[type]?.start_time||null,end_time:eventDetails[type]?.end_time||null,city:eventDetails[type]?.city.trim()||city.trim()||null,venue:eventDetails[type]?.venue.trim()||null,guest_count:eventDetails[type]?.guests?Number(eventDetails[type].guests):null,special_requirements:eventDetails[type]?.requirements.trim()||null}));
    const schedule=details.map(item=>`${item.name}: ${item.date||"Date to be confirmed"}`).join("\n");
    const notes=[vendorContext?`Customer is enquiring about: ${vendorContext}`:"",`Function schedule:\n${schedule}`,message.trim()].filter(Boolean).join("\n\n");
    setBusy(true);setError("");
    try {
      const response=await fetch("/api/public-lead-intake",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          full_name:name.trim(),phone:phone.trim(),email:email.trim()||null,city:city.trim()||null,
          event_date:details.find(item=>item.name==="Wedding")?.date||details.find(item=>item.date)?.date||null,
          guest_count:details.find(item=>item.name==="Wedding")?.guest_count??(guests?Number(guests):null),
          event_details:details,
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
          <p style={{fontSize:13,color:"#555B64",margin:"5px 0 10px"}}>Select all that apply.</p>
          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            {EVENT_OPTIONS.map(type=><button type="button" key={type} onClick={()=>toggleEvent(type)} aria-pressed={eventTypes.includes(type)} style={{border:"1px solid #a99b86",borderRadius:22,padding:"10px 14px",background:eventTypes.includes(type)?"#e8dfd0":"transparent",color:eventTypes.includes(type)?"#182338":"inherit",fontWeight:eventTypes.includes(type)?700:500}}>{eventTypes.includes(type)?"✓ ":""}{type}</button>)}
          </div>
          <div style={{display:"flex",gap:8,marginTop:12,flexWrap:"wrap"}}><input aria-label="Custom function name" maxLength={60} value={customEvent} onChange={e=>setCustomEvent(e.target.value)} placeholder="Add another function" style={{flex:"1 1 180px"}}/><button type="button" onClick={addCustomEvent} disabled={!customEvent.trim()||eventTypes.length>=20}>Add function</button></div>
          <small style={{color:"#555B64"}}>Choose up to 20 functions. Custom functions are supported.</small>
        </div>

        {eventTypes.length>0&&<div style={{display:"grid",gap:14}}>
          <strong>2. Details for each function</strong>
          {eventTypes.map(type=><fieldset key={type} style={{border:"1px solid #a99b86",borderRadius:12,padding:12,display:"grid",gap:10}}><legend style={{fontWeight:700,padding:"0 6px"}}>{type}</legend><label>Date<input type="date" value={eventDetails[type]?.date||""} onChange={e=>updateEvent(type,"date",e.target.value)}/></label><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}><label>Start time (optional)<input type="time" value={eventDetails[type]?.start_time||""} onChange={e=>updateEvent(type,"start_time",e.target.value)}/></label><label>End time (optional)<input type="time" value={eventDetails[type]?.end_time||""} onChange={e=>updateEvent(type,"end_time",e.target.value)}/></label></div><label>City<input maxLength={120} value={eventDetails[type]?.city||""} onChange={e=>updateEvent(type,"city",e.target.value)} placeholder={city||"City"}/></label><label>Venue (optional)<input maxLength={180} value={eventDetails[type]?.venue||""} onChange={e=>updateEvent(type,"venue",e.target.value)} placeholder="Venue name or area"/></label><label>Expected guests (optional)<input type="number" min="1" max="100000" value={eventDetails[type]?.guests||""} onChange={e=>updateEvent(type,"guests",e.target.value)}/></label><label>Special requirements (optional)<textarea rows={2} maxLength={1000} value={eventDetails[type]?.requirements||""} onChange={e=>updateEvent(type,"requirements",e.target.value)} placeholder="Tell us what is needed for this function"/></label><button type="button" onClick={()=>setEventTypes(current=>current.filter(x=>x!==type))} style={{justifySelf:"start"}}>Remove function</button></fieldset>)}
          <small style={{opacity:.75}}>Dates can be left blank until confirmed. Each function can have its own location, guests and requirements.</small>
        </div>}

        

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
        <div style={{display:"flex",gap:10,flexWrap:"wrap"}}><button type="button" onClick={saveDraft} disabled={busy}>Save private draft</button><button type="button" onClick={resumeDraft} disabled={busy}>Resume saved draft</button></div>
        {error&&<p role="status" style={{color:"#efb8b8"}}>{error}</p>}
        <button type="submit" disabled={busy}>{busy?"Sending enquiry…":"Send my enquiry"} <ArrowRight size={16}/></button>
        <small>Your enquiry is subject to verification and vendor availability. Submitting does not confirm a booking.</small>
      </form>
    </section>
  </main>;
}
