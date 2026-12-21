"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { ArrowLeft, ArrowRight, Mail, LockKeyhole, UserRound } from "lucide-react";

function safeNextPath(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes(String.fromCharCode(92))) return "/my-weddings";
  try { return new URL(value, window.location.origin).origin === window.location.origin ? value : "/my-weddings"; }
  catch { return "/my-weddings"; }
}

export default function SignupPage() {
  const params = useSearchParams();
  const [name,setName]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [success,setSuccess]=useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setNotice("");
    const db=getSupabase();
    if(!db){setNotice("Registration is temporarily unavailable. Please try again shortly.");setBusy(false);return;}
    try {
      const next=safeNextPath(params.get("next"));
      const emailRedirectTo=new URL("/auth/callback?next="+encodeURIComponent(next),window.location.origin).toString();
      const {data,error}=await db.auth.signUp({
        email:email.trim(),
        password,
        options:{emailRedirectTo,data:{full_name:name.trim()}}
      });
      if(error) throw error;
      if(data.session) window.location.assign(next);
      else setSuccess(true);
    } catch(error) {
      setNotice(error instanceof Error?error.message:"We couldn't create your account. Please try again.");
    } finally {setBusy(false);}
  }

  return <main className="auth-shell">
    <a href="/" className="back-link"><ArrowLeft size={16}/> Back to WEDVIRA</a>
    <section className="auth-card">
      <div className="brand"><span className="brand-mark">W</span><span>WEDVIRA<small>YOUR WEDDING, WELL PLANNED</small></span></div>
      <div className="eyebrow">CREATE YOUR ACCOUNT</div>
      <h1>Begin your<br/><em>story here.</em></h1>
      {success ? <>
        <p role="status">Check your email for the confirmation link. After confirming, you can sign in and continue.</p>
        <a href={"/login?next="+encodeURIComponent(safeNextPath(params.get("next")))}>Go to sign in <ArrowRight size={16}/></a>
      </> : <>
        <p>Create a secure WEDVIRA account to manage your wedding plans or vendor application.</p>
        <form onSubmit={submit}>
          <label htmlFor="signup-name">Full name</label>
          <div className="auth-input"><UserRound size={17}/><input id="signup-name" autoComplete="name" required maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="Your full name"/></div>
          <label htmlFor="signup-email" style={{display:"block",marginTop:18}}>Email address</label>
          <div className="auth-input"><Mail size={17}/><input id="signup-email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></div>
          <label htmlFor="signup-password" style={{display:"block",marginTop:18}}>Password</label>
          <div className="auth-input"><LockKeyhole size={17}/><input id="signup-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></div>
          <button disabled={busy}>{busy?"Creating account…":"Create account"} <ArrowRight size={16}/></button>
        </form>
        {notice&&<p className="auth-notice" role="alert">{notice}</p>}
      </>}
      <div className="secure-note">Already registered? <a href={"/login?next="+encodeURIComponent(safeNextPath(params.get("next")))}>Sign in</a></div>
      <small className="auth-terms">By continuing, you agree to our <a href="/terms">Terms</a> and <a href="/privacy">Privacy Policy</a>.</small>
    </section>
  </main>;
}
