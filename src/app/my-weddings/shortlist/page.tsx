"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Bookmark, MapPin, ShieldCheck, Trash2 } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

type SavedVendor = {
  id: string;
  created_at: string;
  vendor_profiles: {
    id: string; display_name: string; primary_category: string;
    tagline: string | null; starting_price: number | null;
    organizations?: { service_city?: string | null; service_areas?: string[] | null } | null;
  } | null;
};

export default function WeddingShortlistPage() {
  const [items, setItems] = useState<SavedVendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState("");

  async function load() {
    const db = getSupabase();
    if (!db) { setError("Your shortlist is temporarily unavailable."); setLoading(false); return; }
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) { window.location.href = "/login?next=/my-weddings/shortlist"; return; }
    const { data, error: queryError } = await (db as any).from("saved_vendors")
      .select("id,created_at,vendor_profiles!inner(id,display_name,primary_category,tagline,starting_price,organizations!vendor_profiles_organization_id_fkey(service_city,service_areas))")
      .eq("user_id", auth.user.id).order("created_at", { ascending: false });
    if (queryError) setError("Could not load your saved vendors. Please try again.");
    setItems((data || []) as SavedVendor[]);
    setLoading(false);
  }

  useEffect(() => { void load(); }, []);

  async function remove(id: string) {
    const db = getSupabase();
    if (!db) return;
    setRemoving(id); setError("");
    const { error: deleteError } = await (db as any).from("saved_vendors").delete().eq("id", id);
    if (deleteError) setError("Could not remove this vendor.");
    else setItems(current => current.filter(item => item.id !== id));
    setRemoving("");
  }

  return <main className="workspace">
    <header><a href="/my-weddings" className="back-link"><ArrowLeft size={15}/> Wedding planner</a><a href="/" className="back-link">WEDVIRA</a></header>
    <section>
      <div className="eyebrow"><Bookmark size={14}/> YOUR SHORTLIST</div>
      <h1>Your favourite<br/><em>wedding partners.</em></h1>
      <p>All the verified professionals you have saved, together in one place.</p>
      {error && <p role="alert" style={{color:"#f1caca"}}>{error}</p>}
      {loading ? <div className="workspace-card">Loading your shortlist…</div> :
        items.length === 0 ? <div className="workspace-card"><Bookmark size={25}/><h2>Your shortlist is ready</h2><p>Explore verified vendors and tap Save to keep the professionals you like here.</p><a href="/vendors">Explore vendors →</a></div> :
        <div style={{display:"grid",gap:12,marginTop:22}}>
          {items.map(item => {
            const vendor = item.vendor_profiles;
            if (!vendor) return null;
            const city = vendor.organizations?.service_city || vendor.organizations?.service_areas?.[0] || "Location on request";
            return <article key={item.id} className="workspace-card" style={{display:"flex",gap:14,alignItems:"center",textAlign:"left",flexWrap:"wrap"}}>
              <div style={{width:54,height:54,borderRadius:12,display:"grid",placeItems:"center",background:"#24344c",color:"#f2eadc",fontSize:24}}>{vendor.display_name.slice(0,1).toUpperCase()}</div>
              <div style={{flex:1,minWidth:180}}>
                <small>{vendor.primary_category}</small>
                <h2 style={{margin:"4px 0"}}>{vendor.display_name}</h2>
                <p style={{margin:0}}><MapPin size={13} style={{verticalAlign:"middle"}}/> {city}</p>
                <p style={{margin:"5px 0"}}>{vendor.starting_price ? "From ₹"+Number(vendor.starting_price).toLocaleString("en-IN") : "Request pricing"}</p>
              </div>
              <div style={{display:"flex",gap:12,alignItems:"center"}}>
                <a href={"/vendors/"+encodeURIComponent(vendor.id)}>View profile →</a>
                <button type="button" disabled={removing===item.id} onClick={()=>void remove(item.id)} aria-label={"Remove "+vendor.display_name} style={{display:"inline-flex",gap:6,alignItems:"center"}}><Trash2 size={15}/>{removing===item.id?"Removing…":"Remove"}</button>
              </div>
            </article>;
          })}
        </div>}
    </section>
  </main>;
}
