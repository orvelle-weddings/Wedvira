"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { ArrowLeft, ArrowRight, LockKeyhole, Mail } from "lucide-react";

function ResetPasswordForm() {
  const params=useSearchParams();
  const updating=params.get("mode")==="update";
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [complete,setComplete]=useState(false);
  const [recoveryReady,setRecoveryReady]=useState(false);

  useEffect(()=>{
    const db=getSupabase(); if(!db||!updating)return;
    let alive=true;
    db.auth.getSession().then(({data})=>{if(alive&&data.session)setRecoveryReady(true);});
    const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{
      if(alive&&(event==="PASSWORD_RECOVERY"||session))setRecoveryReady(true);
    });
    return()=>{alive=false;subscription.unsubscribe();};
  },[updating]);

  async function requestReset(e:React.FormEvent) {
    e.preventDefault();setBusy(true);setNotice("");
    const db=getSupabase();
    if(!db){setNotice("Password recovery is temporarily unavailable.");setBusy(false);return;}
    try {
      const redirectTo=new URL("/auth/callback?next="+encodeURIComponent("/reset-password?mode=update"),window.location.origin).toString();
      const {error}=await db.auth.resetPasswordForEmail(email.trim(),{redirectTo});
      if(error)throw error;
      setComplete(true);
    } catch(error) {setNotice(error instanceof Error?error.message:"Could not send the reset email.");}
    finally {setBusy(false);}
  }

  async function updatePassword(e:React.FormEvent) {
    e.preventDefault();setBusy(true);setNotice("");
    const db=getSupabase();
    if(!db){setNotice("Password update is temporarily unavailable.");setBusy(false);return;}
    try {
      const {data:{session},error:sessionError}=await db.auth.getSession();
      if(sessionError||!session)throw new Error("Your reset link is invalid or expired. Request a new one.");
      const {error}=await db.auth.updateUser({password});
      if(error)throw error;
      await db.auth.signOut();
      setComplete(true);
    } catch(error) {setNotice(error instanceof Error?error.message:"Could not update your password.");}
    finally {setBusy(false);}
  }

  return <main className="auth-shell">
    <a href="/login" className="back-link"><ArrowLeft size={16}/> Back to sign in</a>
    <section className="auth-card">
      <a href="/" className="brand" aria-label="WEDVIRA home"><img className="brand-logo" src="/images/wedvira-official-logo.svg" alt="WEDVIRA official logo" /><span>WEDVIRA<small>YOUR WEDDING, WELL PLANNED</small></span></a>
      <div className="eyebrow">ACCOUNT RECOVERY</div>
      <h1>Get back<br/><em>to planning.</em></h1>
      {complete ? <><p role="status">{updating?"Your password has been updated. Please sign in with your new password.":"If an account exists for that email, a password reset link has been sent."}</p><a href="/login">Go to sign in <ArrowRight size={16}/></a></> :
      updating ? recoveryReady ? <form onSubmit={updatePassword}>
        <p>Choose a new password for your WEDVIRA account.</p>
        <label htmlFor="new-password">New password</label>
        <div className="auth-input"><LockKeyhole size={17}/><input id="new-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></div>
        <button disabled={busy}>{busy?"Updating…":"Update password"} <ArrowRight size={16}/></button>
      </form> : <p role="status">Checking your secure reset link… If it has expired, request another reset email.</p> :
      <form onSubmit={requestReset}>
        <p>Enter your registered email address and we’ll send a secure password reset link.</p>
        <label htmlFor="reset-email">Email address</label>
        <div className="auth-input"><Mail size={17}/><input id="reset-email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></div>
        <button disabled={busy}>{busy?"Sending…":"Send reset link"} <ArrowRight size={16}/></button>
      </form>}
      {notice&&<p className="auth-notice" role="alert">{notice}</p>}
      <small className="auth-terms">Need an account? <a href="/signup">Create one</a>.</small>
    </section>
  </main>;
}

export default function ResetPasswordPage() {
  return <Suspense fallback={<main className="auth-shell"><section className="auth-card">Loading secure recovery…</section></main>}><ResetPasswordForm/></Suspense>;
}
