"use client";

import { ChangeEvent, useEffect, useState } from "react";
import { ArrowLeft, ImagePlus, Trash2, UploadCloud, ShieldCheck } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

type Asset = { id: string; storage_path: string; caption: string | null; display_order: number; is_public: boolean; signedUrl?: string };

export default function VendorPortfolioPage() {
  const [vendorId, setVendorId] = useState("");
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadAssets(id: string) {
    const db = getSupabase();
    if (!db) return;
    const { data, error: queryError } = await (db as any).from("portfolio_assets")
      .select("id,storage_path,caption,display_order,is_public")
      .eq("vendor_id", id).order("display_order", { ascending: true });
    if (queryError) throw queryError;
    const rows = (data || []) as Asset[];
    const hydrated = await Promise.all(rows.map(async (asset) => {
      const { data: signed } = await db.storage.from("vendor-portfolio").createSignedUrl(asset.storage_path, 60 * 30);
      return { ...asset, signedUrl: signed?.signedUrl };
    }));
    setAssets(hydrated);
  }

  useEffect(() => {
    let alive = true;
    void (async () => {
      const db = getSupabase();
      if (!db) { setError("Supabase is not configured."); setLoading(false); return; }
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) { window.location.href = "/login?next=/vendor/portfolio"; return; }
      const { data: member, error: memberError } = await (db as any).from("organization_members")
        .select("organization_id,role,organizations!inner(organization_type,status)")
        .eq("user_id", auth.user.id).eq("organizations.organization_type", "vendor")
        .eq("organizations.status", "active").limit(1).maybeSingle();
      if (!alive) return;
      if (memberError || !member || !["owner","admin","manager"].includes(member.role)) { setError("An active vendor workspace with owner, admin or manager access is required to manage portfolio photos."); setLoading(false); return; }
      const { data: profile, error: profileError } = await (db as any).from("vendor_profiles")
        .select("id").eq("organization_id", member.organization_id).maybeSingle();
      if (!alive) return;
      if (profileError || !profile) { setError("Your vendor profile is not ready yet."); setLoading(false); return; }
      setVendorId(profile.id);
      try { await loadAssets(profile.id); } catch { setError("Could not load your portfolio."); }
      setLoading(false);
    })();
    return () => { alive = false; };
  }, []);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length || !vendorId) return;
    const db = getSupabase();
    if (!db) return;
    setUploading(true); setError(""); setNotice("");
    try {
      for (const file of files) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Only JPG, PNG and WebP images are allowed.");
        if (file.size > 10 * 1024 * 1024) throw new Error("Each image must be 10 MB or smaller.");
        const ext = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
        const path = vendorId + "/" + crypto.randomUUID() + "." + ext;
        const { error: uploadError } = await db.storage.from("vendor-portfolio").upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) throw uploadError;
        const { error: insertError } = await (db as any).from("portfolio_assets").insert({
          vendor_id: vendorId, asset_type: "image", storage_path: path,
          caption: file.name.slice(0, 180), display_order: assets.length, is_public: true
        });
        if (insertError) {
          await db.storage.from("vendor-portfolio").remove([path]);
          throw insertError;
        }
      }
      await loadAssets(vendorId);
      setNotice("Portfolio images uploaded. They appear publicly only when your vendor profile is published and verified.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed. Please try again.");
    } finally { setUploading(false); }
  }

  async function remove(asset: Asset) {
    const db = getSupabase();
    if (!db) return;
    setError(""); setNotice("");
    const { error: rowError } = await (db as any).from("portfolio_assets").delete().eq("id", asset.id).eq("vendor_id", vendorId);
    if (rowError) { setError("Could not remove this portfolio image."); return; }
    const { error: fileError } = await db.storage.from("vendor-portfolio").remove([asset.storage_path]);
    if (fileError) setNotice("Image removed from your portfolio. A storage cleanup retry may be needed.");
    await loadAssets(vendorId);
  }

  return <main className="workspace vendor-portfolio-page">
    <header><a href="/vendor/onboarding" className="back-link"><ArrowLeft size={15}/> Vendor workspace</a><a href="/" className="back-link">WEDVIRA</a></header>
    <section>
      <div className="eyebrow"><ImagePlus size={14}/> VENDOR PORTFOLIO</div>
      <h1>Show your work<br/><em>with confidence.</em></h1>
      <p>Upload real work samples so couples can understand your style before they enquire.</p>
      <div className="workspace-card" style={{display:"grid",gap:14,textAlign:"left"}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}><ShieldCheck size={18}/> <strong>Private, permission-controlled storage</strong></div>
        <p style={{margin:0,fontSize:13,opacity:.8}}>JPG, PNG or WebP · Maximum 10 MB each. Public viewing is enabled only for published, verified vendor profiles.</p>
        {error && <p role="alert" style={{color:"#b45353"}}>{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <label style={{display:"flex",alignItems:"center",justifyContent:"center",gap:10,padding:18,border:"1px dashed currentColor",borderRadius:12,cursor:"pointer"}}>
          <UploadCloud size={18}/>{uploading ? "Uploading…" : "Choose portfolio images"}
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploading || !vendorId} onChange={upload} style={{display:"none"}}/>
        </label>
        {loading ? <p>Loading portfolio…</p> : assets.length ? <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(140px,1fr))",gap:12}}>
          {assets.map(asset => <article key={asset.id} style={{border:"1px solid var(--line, #ddd)",borderRadius:12,overflow:"hidden"}}>
            {asset.signedUrl ? <img src={asset.signedUrl} alt={asset.caption || "Vendor portfolio image"} style={{width:"100%",aspectRatio:"1/1",objectFit:"cover"}}/> : <div style={{aspectRatio:"1/1",display:"grid",placeItems:"center"}}>Preview unavailable</div>}
            <button type="button" onClick={() => void remove(asset)} style={{width:"100%",padding:10,display:"flex",justifyContent:"center",gap:6}}><Trash2 size={14}/> Remove</button>
          </article>)}
        </div> : <p>Your portfolio is empty. Upload your best work to get started.</p>}
      </div>
    </section>
  </main>;
}
