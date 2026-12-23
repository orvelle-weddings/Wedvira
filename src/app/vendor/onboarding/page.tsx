"use client";
import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Store } from "lucide-react";
import { getSupabase } from "@/lib/supabase";
import { normalizeWeddingCategory, WEDVIRA_CATEGORIES } from "@/lib/wedvira-categories";

type ExistingApplication = { business_name: string | null; category: string | null; city: string | null; phone: string | null; portfolio_url: string | null; application_status: string | null };

export default function VendorOnboarding() {
  const [business,setBusiness]=useState("");
  const [category,setCategory]=useState("photography");
  const [city,setCity]=useState("");
  const [phone,setPhone]=useState("");
  const [portfolio,setPortfolio]=useState("");
  const [email,setEmail]=useState("");
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [status,setStatus]=useState("");
  const [error,setError]=useState("");
  const db=getSupabase();

  useEffect(()=>{
    let alive=true;
    async function init(){
      if(!db){if(alive){setError("Supabase is not configured.");setLoading(false);}return;}
      const {data}=await db.auth.getUser();
      if(!data.user){window.location.href="/login?next=/vendor/onboarding";return;}
      if(!alive)return;
      setEmail(data.user.email||"");
      const {data:existingRaw,error:e}=await db.from("vendor_applications").select("business_name,category,city,phone,portfolio_url,application_status").eq("user_id",data.user.id).order("created_at",{ascending:false}).limit(1).maybeSingle();
      const existing=existingRaw as unknown as ExistingApplication | null;
      if(e)setError(e.message);
      if(existing){setBusiness(existing.business_name||"");const savedCategory=existing.category||"";setCategory(normalizeWeddingCategory(savedCategory));setCity(existing.city||"");setPhone(existing.phone||"");setPortfolio(existing.portfolio_url||"");setStatus(existing.application_status||"pending");}
      setLoading(false);
    }
    void init();return()=>{alive=false;};
  },[db]);

  async function submit(e:FormEvent){
    e.preventDefault();if(!db)return;
    setSaving(true);setError("");
    try {
      const {data,error:authError}=await db.auth.getUser();
      if(authError||!data.user)throw new Error("Please sign in again and retry.");
      const application={business_name:business.trim(),category,city:city.trim()||null,phone:phone.trim()||null,portfolio_url:portfolio.trim()||null};
      const {data:result,error:e1}=await db.functions.invoke("vendor-apply",{body:application});
      if(e1||result?.error||!result?.ok)throw new Error(e1?.message||result?.error||"Could not submit your application.");
      setStatus(result.application?.application_status||"pending");
    } catch(error) {
      setError(error instanceof Error?error.message:"Could not submit your application.");
    } finally {
      setSaving(false);
    }
  }

  return <main className="workspace vendor-onboarding-page">
    <header><a href="/vendor/join" className="back-link"><ArrowLeft size={15}/> Back</a><a href="/" className="back-link">WEDVIRA</a></header>
    <section>
      <div className="eyebrow"><Store size={14}/> VENDOR REGISTRATION</div>
      <h1>Let’s put your work<br/><em>in the spotlight.</em></h1>
      <p>{email ? "Registering with "+email : "Create your professional vendor application."}</p>
      {error&&<div role="alert" style={{padding:12,margin:"16px 0",border:"1px solid #a66",borderRadius:10}}>{error}</div>}
      {loading?<div className="workspace-card">Loading your application…</div>:status && status !== "rejected" ?(
        <div className="workspace-card" style={{textAlign:"left"}}>
          <CheckCircle2 size={28}/>
          <h2>{status === "approved" ? "Application approved" : "Application received"}</h2>
          <p>Your vendor application is currently <strong>{status.replace("_"," ")}</strong>. The WEDVIRA team will review the details before your public profile is activated.</p>
          <p style={{fontSize:13,opacity:.8}}>You cannot submit another application while this one is pending, under review or approved.</p>
          {status === "approved" ? <div style={{display:"flex",gap:16,flexWrap:"wrap",marginTop:12}}><a href="/vendor/portfolio">Manage portfolio photos →</a><a href="/vendor/inbox">Open enquiry inbox →</a><a href="/vendor/bookings">Manage bookings →</a></div> : null}
        </div>
      ):(
        <form onSubmit={submit} className="workspace-card" style={{display:"grid",gap:14,textAlign:"left"}}>
          {status === "rejected" ? <p role="status">Your previous application was not approved. You can correct your details and submit a new application for review.</p> : null}
          <label>Business / brand name<input required maxLength={120} value={business} onChange={e=>setBusiness(e.target.value)} placeholder="Your business name"/></label>
          <label>Main service category<select value={category} onChange={e=>setCategory(e.target.value)}>{WEDVIRA_CATEGORIES.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
          <label>City<input maxLength={100} value={city} onChange={e=>setCity(e.target.value)} placeholder="e.g. Mumbai"/></label>
          <label>Business phone<input type="tel" maxLength={24} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Contact number"/></label>
          <label>Portfolio / website link<input type="url" maxLength={500} value={portfolio} onChange={e=>setPortfolio(e.target.value)} placeholder="https://…"/></label>
          <button type="submit" disabled={saving}>{saving?"Submitting…":"Submit vendor application"}</button>
          <small style={{opacity:.75}}>Submitting an application does not publish your profile. Verification and approval are required first.</small>
        </form>
      )}
    </section>
  </main>;
}
