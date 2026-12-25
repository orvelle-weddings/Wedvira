"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { ArrowLeft, ArrowRight, LockKeyhole, Mail, ShieldCheck } from "lucide-react";

function safeNextPath() {
  const requested = new URLSearchParams(window.location.search).get("next");
  if (!requested || !requested.startsWith("/") || requested.startsWith("//") || requested.includes(String.fromCharCode(92))) return "/my-weddings";
  try {
    return new URL(requested, window.location.origin).origin === window.location.origin ? requested : "/my-weddings";
  } catch {
    return "/my-weddings";
  }
}

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const signupNext = typeof window === "undefined" ? "/my-weddings" : (new URLSearchParams(window.location.search).get("next") || "/my-weddings");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const error = params.get("error");
    if (error === "auth_config") {
      setNotice("Secure sign-in is temporarily unavailable. Please try again shortly.");
    } else if (error === "auth_callback") {
      setNotice("Your sign-in or recovery link could not be verified. It may have expired. Please try again.");
    }
  }, []);

  async function sendMagicLink() {
    setBusy(true);
    setNotice("");
    const db = getSupabase();
    if (!db) {
      setNotice("Email sign-in is temporarily unavailable. Please try again shortly.");
      setBusy(false);
      return;
    }
    try {
      const { error } = await db.auth.signInWithOtp({
        email: email.trim(),
        options: {
          shouldCreateUser: false,
          emailRedirectTo: new URL(
            "/auth/callback?next=" + encodeURIComponent(safeNextPath()),
            window.location.origin
          ).toString(),
        },
      });
      if (error) throw error;
      setNotice("If an account exists for this email, a secure sign-in link will arrive shortly. Open it on this same browser.");
    } catch {
      setNotice("We couldn't send a sign-in link. Check the email address or try password sign-in.");
    } finally {
      setBusy(false);
    }
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice("");
    const db = getSupabase();
    if (!db) {
      setNotice("Login is temporarily unavailable. Please try again shortly.");
      setBusy(false);
      return;
    }

    try {
      const { error } = await db.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      window.location.assign(safeNextPath());
    } catch {
      setNotice("We couldn't sign you in. Check your email and password, or request a secure sign-in link.");
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <a href="/" className="back-link"><ArrowLeft size={16} /> Back to WEDVIRA</a>
      <section className="auth-card">
        <a href="/" className="brand" aria-label="WEDVIRA home"><img className="brand-logo" src="/images/wedvira-official-logo.svg" alt="WEDVIRA official logo" /><span>WEDVIRA<small>YOUR WEDDING, WELL PLANNED</small></span></a>
        <div className="eyebrow">WELCOME BACK</div>
        <h1>Let’s make it<br /><em>memorable.</em></h1>
        <p>Sign in with your password or request a secure one-time email link.</p>
        <form onSubmit={signIn}>
          <label htmlFor="login-email">Email address</label>
          <div className="auth-input"><Mail size={17} /><input id="login-email" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></div>
          <label htmlFor="login-password" style={{ display: "block", marginTop: 18 }}>Password</label>
          <div className="auth-input"><LockKeyhole size={17} /><input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" /></div>
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 }}><a href="/reset-password" style={{ fontSize: 10, color: "#8a7655", textDecoration: "underline" }}>Forgot password?</a></div>
          <button disabled={busy}>{busy ? "Please wait…" : "Sign in with password"} <ArrowRight size={16} /></button>
          <button type="button" disabled={busy || !email.trim()} onClick={() => void sendMagicLink()} style={{ marginTop: 10, background: "transparent", color: "#8a7655", border: "1px solid #d8c9ad" }}>
            {busy ? "Please wait…" : "Email me a secure sign-in link"}
          </button>
        </form>
        {notice && <p className="auth-notice" role="alert">{notice}</p>}
        <div className="secure-note"><ShieldCheck size={16} /> Secure password and password-free email sign-in</div>
        <p style={{ textAlign: "center", marginTop: 16 }}>New to WEDVIRA? <a href={"/signup?next=" + encodeURIComponent(signupNext)} style={{ color: "#8a7655", textDecoration: "underline" }}>Create an account</a></p>
        <small className="auth-terms">By continuing, you agree to our <a href="/terms">Terms</a> and <a href="/privacy">Privacy Policy</a>.</small>
      </section>
    </main>
  );
}
