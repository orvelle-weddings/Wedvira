"use client";

import { ArrowRight, CheckCircle2, ClipboardList, HeartHandshake, Search, ShieldCheck } from "lucide-react";

const steps = [
  { number: "01", title: "Tell us what you're planning", detail: "Share your wedding city, dates, guest count, budget and the services you need.", icon: ClipboardList },
  { number: "02", title: "Discover trusted professionals", detail: "Explore wedding vendors, compare their profiles and shortlist the right teams.", icon: Search },
  { number: "03", title: "Connect and compare", detail: "Send an enquiry and review relevant vendor responses and quotations.", icon: HeartHandshake },
  { number: "04", title: "Bring your plans together", detail: "Coordinate your selected services and keep your wedding plans organised.", icon: CheckCircle2 },
];

export default function HowItWorksPage() {
  return <main className="wedvira-how" style={{minHeight:"100vh",background:"#f7f4ee",color:"#18243a"}}>
    <header style={{maxWidth:1080,margin:"auto",padding:"24px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
      <a href="/" style={{fontFamily:"Georgia,serif",fontSize:22,letterSpacing:".12em",color:"inherit",textDecoration:"none"}}>WEDVIRA</a>
      <nav style={{display:"flex",gap:18,fontSize:13}}><a href="/vendors">Explore vendors</a><a href="/enquire">Get matches</a><a href="/login">Sign in</a></nav>
    </header>
    <section style={{maxWidth:900,margin:"auto",padding:"72px 24px 36px",textAlign:"center"}}>
      <div style={{fontSize:11,letterSpacing:".2em",color:"#9a8056"}}>A CLEARER WAY TO PLAN</div>
      <h1 style={{fontFamily:"Georgia,serif",fontSize:"clamp(40px,7vw,68px)",fontWeight:400,lineHeight:1.08,margin:"18px 0"}}>From first thought<br/><i>to forever.</i></h1>
      <p style={{maxWidth:600,margin:"auto",lineHeight:1.8,color:"#647084"}}>WEDVIRA brings wedding discovery and planning into one thoughtful journey. Start with what matters to you, then find the people who can bring it to life.</p>
      <a href="/enquire" style={{display:"inline-flex",alignItems:"center",gap:10,marginTop:28,padding:"14px 20px",background:"#18243a",color:"#fff",textDecoration:"none",borderRadius:5}}>Get vendor matches <ArrowRight size={16}/></a>
    </section>
    <section style={{maxWidth:1000,margin:"32px auto 80px",padding:"0 24px",display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(210px,1fr))",gap:14}}>
      {steps.map(step=>{const Icon=step.icon;return <article key={step.number} style={{background:"#fff",border:"1px solid #e8e1d5",padding:24,borderRadius:10}}>
        <div style={{display:"flex",justifyContent:"space-between",color:"#a48b62"}}><span>{step.number}</span><Icon size={20}/></div>
        <h2 style={{fontFamily:"Georgia,serif",fontWeight:400,fontSize:23,margin:"28px 0 10px"}}>{step.title}</h2>
        <p style={{fontSize:13,lineHeight:1.7,color:"#647084"}}>{step.detail}</p>
      </article>})}
    </section>
    <footer style={{textAlign:"center",padding:"28px",borderTop:"1px solid #e5ded2",fontSize:12,color:"#647084"}}><ShieldCheck size={15} style={{verticalAlign:"middle",marginRight:6}}/>Thoughtful planning, with WEDVIRA.</footer>
  </main>;
}
