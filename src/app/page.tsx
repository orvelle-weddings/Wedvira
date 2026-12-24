"use client";

import { useMemo, useState } from "react";
import { ArrowRight, CalendarDays, Camera, Check, ChevronDown, Heart, MapPin, Menu, Search, ShieldCheck, Sparkles, Store, X } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

const categories = ["Photography", "Venue", "Makeup & Hair", "Decor & Flowers", "Catering", "Mehendi", "Music & Entertainment", "Wedding Planning"];
const highlights = [
  {icon:Camera,title:"Photography & Films",desc:"Capture every once-in-a-lifetime moment."},
  {icon:Store,title:"Venues & Vendors",desc:"Explore spaces and trusted wedding pros."},
  {icon:CalendarDays,title:"Wedding Planning",desc:"Keep your dates, tasks and bookings together."},
];

export default function Home() {
  const [city,setCity] = useState("");
  const [category,setCategory] = useState("All categories");
  const [query,setQuery] = useState("");
  const [mobileOpen,setMobileOpen] = useState(false);
  const [message,setMessage] = useState("");
  const [loading,setLoading] = useState(false);
  const options = useMemo(()=>categories.filter(x=>x.toLowerCase().includes(query.toLowerCase())),[query]);
  async function startPlanning() {
    setLoading(true); setMessage("");
    try {
      const supabase=getSupabase();
      if (!supabase) {
        setMessage("WEDVIRA is being connected. Please check back shortly.");
        setLoading(false);
        return;
      }
      const {data:{user},error}=await supabase.auth.getUser();
      if (error) throw error;
      window.location.href=user?"/my-weddings":"/login?next=/my-weddings";
    } catch {
      setMessage("We couldn't start your planning session. Please try again.");
      setLoading(false);
    }
  }
  return <main>
    <header className="topbar"><a className="brand" href="/" aria-label="WEDVIRA YOUR WEDDING, WELL PLANNED home"><img className="brand-logo" src="/images/wedvira-official-logo.svg" alt="WEDVIRA official logo" /><span>WEDVIRA<small>YOUR WEDDING, WELL PLANNED</small></span></a><nav className={mobileOpen?"nav nav-open":"nav"}><a href="#discover" onClick={()=>setMobileOpen(false)}>Explore vendors</a><a href="#how" onClick={()=>setMobileOpen(false)}>How it works</a><a href="/vendor/join">List your business</a><a href="/enquire">Get vendor matches</a><a href="/pricing">Free access</a><a href="/login" className="nav-login">Log in</a></nav><button className="mobile-menu" onClick={()=>setMobileOpen(!mobileOpen)} aria-label="Toggle menu">{mobileOpen?<X/>:<Menu/>}</button><a className="nav-login-quick" href="/login">Log in</a><a className="nav-cta" href="/login">Get started <ArrowRight size={15}/></a></header>
    <section className="hero"><div className="hero-copy"><div className="eyebrow"><Sparkles size={14}/> THE WEDDING PLANNING DESTINATION</div><h1>Your story.<br/><em>Beautifully</em> planned.</h1><p className="hero-lead">From the first idea to the final celebration, find the right people and bring every wedding detail together.</p><div className="search-panel" id="discover"><label className="search-field"><MapPin size={18}/><span><small>LOCATION</small><input aria-label="City" value={city} onChange={e=>setCity(e.target.value)} placeholder="Choose city"/></span><ChevronDown size={15}/></label><label className="search-field"><Search size={18}/><span><small>WHAT ARE YOU LOOKING FOR?</small><input aria-label="Service" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Photographers, venues..."/></span><ChevronDown size={15}/></label><a className="search-button" href={`/vendors?city=${encodeURIComponent(city)}&category=${encodeURIComponent(category)}&q=${encodeURIComponent(query)}`}>Explore <ArrowRight size={16}/></a></div>{query&&<div className="suggestions">{options.slice(0,5).map(x=><button key={x} onClick={()=>{setCategory(x);setQuery(x)}}>{x}</button>)}</div>}<div className="trust-row"><span><ShieldCheck size={16}/> Thoughtful discovery</span><span><Heart size={15}/> Made for your moments</span></div></div><div className="hero-art"><div className="art-frame"><div className="art-sun"/><div className="art-arch"><div className="arch-inner"><span>THE</span><strong>WEDDING</strong><span>OF YOUR DREAMS</span></div></div><div className="art-caption"><span>MAKE IT YOURS</span><span>01 / 04</span></div></div><div className="floating-note"><Sparkles size={17}/><span>Every detail,<br/><b>one beautiful place.</b></span></div></div></section>
    <section className="intro" id="how"><div><div className="eyebrow">A BETTER WAY TO PLAN</div><h2>Less searching.<br/><em>More celebrating.</em></h2></div><p>Wedding planning should feel exciting, not overwhelming. WEDVIRA brings discovery, inspiration and planning tools into one simple experience—for couples and the professionals who make it happen.</p></section>
    <section className="feature-grid">{highlights.map(({icon:Icon,title,desc},i)=><article className="feature" key={title}><div className="feature-icon"><Icon size={22}/></div><span className="feature-no">0{i+1}</span><h3>{title}</h3><p>{desc}</p><a href="/vendors">Discover <ArrowRight size={15}/></a></article>)}</section>
    <section className="categories"><div className="section-heading"><div><div className="eyebrow">FIND YOUR PEOPLE</div><h2>Everything your day needs.</h2></div><a href="/vendors">Explore all services <ArrowRight size={15}/></a></div><div className="category-list">{categories.map((c,i)=><a key={c} href={`/vendors?category=${encodeURIComponent(c)}`}><span>0{i+1}</span>{c}<ArrowRight size={15}/></a>)}</div></section>
    <section className="final-cta"><div className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</div><h2>Make room for the<br/><em>moments that matter.</em></h2><button onClick={startPlanning} disabled={loading}>{loading?"One moment...":"Start planning with WEDVIRA"} <ArrowRight size={16}/></button>{message&&<p className="status-message">{message}</p>}</section>
    <footer><a className="brand footer-brand" href="/"><img className="brand-logo" src="/images/wedvira-official-logo.svg" alt="WEDVIRA official logo" /><span>WEDVIRA<small>YOUR WEDDING, WELL PLANNED</small></span></a><p>Thoughtfully bringing wedding dreams together.</p><div className="footer-links"><a href="/vendors">Explore</a><a href="/vendor/join">For vendors</a><a href="/enquire">Get vendor matches</a><a href="/pricing">Free access</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></div><div className="footer-contact" aria-label="WEDVIRA contact details"><strong>CONTACT WEDVIRA</strong><a href="tel:+919604848427">Call: +91 96048 48427</a><a href="https://wa.me/919604848427" target="_blank" rel="noreferrer">WhatsApp: +91 96048 48427</a><a href="mailto:info.wedvira@gmail.com">Email: info.wedvira@gmail.com</a><a className="footer-admin-link" href="/login?next=%2Fadmin%2Fcontrol">Admin login → Control Center</a></div><small>© {new Date().getFullYear()} WEDVIRA. All rights reserved.</small></footer>
  </main>;
}
