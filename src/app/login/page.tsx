"use client";
import {useEffect,useState} from "react";
import {getSupabase} from "@/lib/supabase";
import {ArrowLeft,ArrowRight,Mail,ShieldCheck} from "lucide-react";

function safeNextPath() {
  const requested = new URLSearchParams(window.location.search).get("next");
  if (!requested || !requested.startsWith("/") || requested.startsWith("//") || requested.includes(String.fromCharCode(92))) return "/my-weddings";
  try { return new URL(requested, window.location.origin).origin === window.location.origin ? requested : "/my-weddings"; }
  catch { return "/my-weddings"; }
}

export default function LoginPage(){
  const[email,setEmail]=useState("");
  const[busy,setBusy]=useState(false);
  const[notice,setNotice]=useState("");
  useEffect(()=>{
    const params=new URLSearchParams(window.location.search);
    const error=params.get("error");
    if(error==="auth_config") setNotice("Secure sign-in is not configured yet. Please contact WEDVIRA support.");
    else if(error==="auth_callback") setNotice("Your sign-in link could not be verified. It may have expired or already been used. Please request a fresh link.");
  },[]);
  async function sendLink(e:React.FormEvent){
    e.preventDefault();
    setBusy(true);
    setNotice("");
    const db=getSupabase();
    if(!db){
      setNotice("Sign-in is being connected. Please try again shortly.");
      setBusy(false);
      return;
    }
    const next=safeNextPath();
    try {
      const{error}=await db.auth.signInWithOtp({
        email,
        options:{
          emailRedirectTo:window.location.origin+"/auth/callback?next="+encodeURIComponent(next)
        }
      });
      if(error) throw error;
      setNotice("Check your email and open the secure sign-in link on this same browser to finish signing in.");
    } catch(error) {
      setNotice(error instanceof Error ? error.message : "We couldn't send your sign-in link. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  return <main className="auth-shell">
    <a href="/" className="back-link"><ArrowLeft size={16}/> Back to WEDVIRA</a>
    <section className="auth-card">
      <div className="brand"><span className="brand-mark">W</span><span>WEDVIRA<small>YOUR WEDDING, WELL PLANNED</small></span></div>
      <div className="eyebrow">WELCOME TO YOUR NEXT CHAPTER</div>
      <h1>Let’s make it<br/><em>memorable.</em></h1>
      <p>Sign in securely with your email. We’ll send you a one-time link. Open that link on this same browser to complete sign-in.</p>
      <form onSubmit={sendLink}>
        <label>Email address</label>
        <div className="auth-input"><Mail size={17}/><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></div>
        <button disabled={busy}>{busy?"Sending link…":"Continue with email"} <ArrowRight size={16}/></button>
      </form>
      {notice&&<p className="auth-notice" role="status">{notice}</p>}
      <div className="secure-note"><ShieldCheck size={16}/> Secure, password-free sign in</div>
      <small className="auth-terms">By continuing, you agree to our <a href="/terms">Terms</a> and <a href="/privacy">Privacy Policy</a>.</small>
    </section>
  </main>;
}
