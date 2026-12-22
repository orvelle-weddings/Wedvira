"use client";

import { FormEvent, useState } from "react";
import { ArrowLeft, ArrowUp, Bot, LoaderCircle, ShieldCheck, Sparkles } from "lucide-react";

type Entry = { role: "user" | "assistant"; content: string };

export default function AICommanderClient() {
  const [entries, setEntries] = useState<Entry[]>([
    { role: "assistant", content: "Namaste! Main WEDVIRA AI Commander hoon. Product, technology, operations, sales, growth, finance ya customer success ke kaam mein madad kar sakta hoon. Bataiye, kis kaam ko priority dein?" },
  ]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(event: FormEvent) {
    event.preventDefault();
    const prompt = message.trim();
    if (!prompt || busy) return;
    setEntries((current) => [...current, { role: "user", content: prompt }]);
    setMessage("");
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/ai-commander", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: prompt }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Request failed.");
      setEntries((current) => [...current, { role: "assistant", content: result.answer }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Commander is temporarily unavailable.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="commander-page">
      <header className="commander-header">
        <a href="/" aria-label="Back to WEDVIRA"><ArrowLeft size={18}/> WEDVIRA</a>
        <span><ShieldCheck size={15}/> OWNER ACCESS</span>
      </header>
      <section className="commander-shell">
        <div className="commander-intro">
          <div className="commander-icon"><Bot size={27}/></div>
          <div><div className="eyebrow"><Sparkles size={13}/> YOUR AI OPERATIONS DESK</div><h1>AI Commander</h1><p>One place to think through WEDVIRA’s next move.</p></div>
        </div>
        <div className="commander-chat" aria-live="polite">
          {entries.map((entry, index) => (
            <article className={entry.role === "user" ? "commander-message user" : "commander-message assistant"} key={index}>
              <span>{entry.role === "user" ? "YOU" : "COMMANDER"}</span>
              <p>{entry.content}</p>
            </article>
          ))}
          {busy && <div className="commander-loading"><LoaderCircle size={16}/> Thinking…</div>}
        </div>
        {error && <p className="commander-error" role="alert">{error}</p>}
        <form className="commander-form" onSubmit={send}>
          <textarea value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Tell Commander what WEDVIRA needs next…" rows={3} maxLength={4000} disabled={busy}/>
          <button type="submit" disabled={busy || !message.trim()} aria-label="Send message"><ArrowUp size={19}/></button>
        </form>
        <p className="commander-note">Secure owner-only access. The assistant can advise; connected system actions require separate implementation and verification.</p>
      </section>
      <style jsx>{`
        .commander-page{min-height:100vh;background:#0d1729;color:#f4f0e8;padding:24px max(20px,calc((100vw - 900px)/2));}
        .commander-header{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #ffffff18;padding:8px 0 22px;font-size:13px;letter-spacing:.08em}
        .commander-header a{display:flex;align-items:center;gap:9px;color:#f4f0e8;text-decoration:none;font-weight:650}
        .commander-header span{display:flex;align-items:center;gap:7px;color:#c9b995;font-size:10px}
        .commander-shell{max-width:760px;margin:58px auto 0}
        .commander-intro{display:flex;gap:18px;align-items:center;margin-bottom:30px}
        .commander-icon{width:58px;height:58px;border:1px solid #c9b99566;border-radius:18px;display:grid;place-items:center;color:#d8c7a2}
        .eyebrow{display:flex;align-items:center;gap:7px;color:#c9b995;font-size:10px;letter-spacing:.16em}
        h1{font-family:Georgia,serif;font-weight:400;font-size:clamp(32px,6vw,48px);margin:8px 0}
        .commander-intro p{color:#aeb8c8;margin:0;font-size:14px}
        .commander-chat{height:min(55vh,520px);overflow:auto;border:1px solid #ffffff18;border-radius:18px;background:#111f34;padding:18px;display:flex;flex-direction:column;gap:16px}
        .commander-message{max-width:88%;padding:13px 15px;border-radius:13px;background:#1a2a42}
        .commander-message.user{align-self:flex-end;background:#24334b}
        .commander-message span{font-size:9px;letter-spacing:.14em;color:#c9b995}
        .commander-message p{white-space:pre-wrap;line-height:1.65;margin:7px 0 0;font-size:14px}
        .commander-loading{display:flex;align-items:center;gap:8px;color:#c9b995;font-size:13px}
        .commander-error{color:#ffb4a9;font-size:13px}
        .commander-form{display:flex;gap:12px;margin-top:14px;padding:12px;border:1px solid #ffffff25;border-radius:16px;background:#111f34}
        .commander-form textarea{flex:1;resize:vertical;min-height:58px;background:transparent;border:0;outline:0;color:#f4f0e8;font:inherit;font-size:14px}
        .commander-form textarea::placeholder{color:#8793a6}
        .commander-form button{align-self:flex-end;width:42px;height:42px;border:0;border-radius:12px;background:#d8c7a2;color:#101b31;display:grid;place-items:center;cursor:pointer}
        .commander-form button:disabled{opacity:.45;cursor:not-allowed}
        .commander-note{font-size:11px;line-height:1.5;color:#8491a5;text-align:center;margin-top:14px}
        @media(max-width:600px){.commander-shell{margin-top:38px}.commander-chat{height:56vh}.commander-message{max-width:96%}}
      `}</style>
    </main>
  );
}
