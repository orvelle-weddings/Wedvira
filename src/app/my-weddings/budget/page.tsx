"use client";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, IndianRupee, Plus, Trash2, Wallet, RefreshCw } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

type Project = { id:string; title:string; budget_max:number|null };
type BudgetItem = { id:string; wedding_project_id:string; category:string; title:string; estimated_amount:number; actual_amount:number|null; status:"planned"|"booked"|"paid"; notes:string|null; created_at:string };
const categories = ["Venue","Catering","Photography","Videography","Decor","Flowers","Outfits","Makeup","Jewellery","Entertainment","Travel","Accommodation","Invitations","Gifts","Other"];
const money = (n:number) => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n);

export default function WeddingBudgetPage(){
 const db=useMemo(()=>getSupabase(),[]);
 const [projects,setProjects]=useState<Project[]>([]),[projectId,setProjectId]=useState(""),[items,setItems]=useState<BudgetItem[]>([]);
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(""),[showForm,setShowForm]=useState(false),[removing,setRemoving]=useState("");
 const [title,setTitle]=useState(""),[category,setCategory]=useState("Venue"),[estimate,setEstimate]=useState(""),[actual,setActual]=useState(""),[status,setStatus]=useState<"planned"|"booked"|"paid">("planned"),[notes,setNotes]=useState("");
 const [actualDrafts,setActualDrafts]=useState<Record<string,string>>({}),[updatingActual,setUpdatingActual]=useState("");
 const loadProjects=useCallback(async()=>{
  if(!db){setError("WEDVIRA connection is unavailable.");setLoading(false);return;}
  const {data:auth}=await db.auth.getUser();if(!auth.user){window.location.href="/login?next=/my-weddings/budget";return;}
  const {data,error:e}=await db.from("wedding_projects").select("id,title,budget_max").eq("customer_id",auth.user.id).order("created_at",{ascending:false});
  if(e){setError("Could not load your wedding projects.");setLoading(false);return;}
  const rows=(data||[]) as Project[];setProjects(rows);setProjectId(current=>rows.some(p=>p.id===current)?current:(rows[0]?.id||""));setLoading(false);
 },[db]);
 const loadItems=useCallback(async(id:string)=>{
  if(!db||!id){setItems([]);return;}
  const {data,error:e}=await (db as any).from("wedding_budget_items").select("*").eq("wedding_project_id",id).order("created_at",{ascending:false});
  if(e){setError("Budget tracker is not ready yet. The budget database migration must be applied first.");setItems([]);return;}
  setItems((data||[]) as BudgetItem[]);
 },[db]);
 useEffect(()=>{void loadProjects();},[loadProjects]);
 useEffect(()=>{if(projectId)void loadItems(projectId);else setItems([]);},[projectId,loadItems]);
 async function addItem(e:FormEvent){
  e.preventDefault();if(!db||!projectId)return;const amount=Number(estimate),actualAmount=actual.trim()===""?null:Number(actual);
  if(!title.trim()||!Number.isFinite(amount)||amount<0||(actualAmount!==null&&(!Number.isFinite(actualAmount)||actualAmount<0))){setError("Enter a valid item name and amount.");return;}
  setSaving(true);setError("");const {data:auth}=await db.auth.getUser();
  const {data,error:e1}=await (db as any).from("wedding_budget_items").insert({wedding_project_id:projectId,category,title:title.trim(),estimated_amount:amount,actual_amount:actualAmount,status,notes:notes.trim()||null,created_by:auth.user?.id}).select("*").single();
  if(e1){setError("Could not save this budget item. Confirm the budget migration has been applied.");setSaving(false);return;}
  setItems(current=>[data as BudgetItem,...current]);setTitle("");setEstimate("");setActual("");setNotes("");setStatus("planned");setShowForm(false);setSaving(false);
 }
 async function updateStatus(item:BudgetItem,next:"planned"|"booked"|"paid"){
  if(!db)return;const {error:e}=await (db as any).from("wedding_budget_items").update({status:next,updated_at:new Date().toISOString()}).eq("id",item.id);
  if(e){setError("Could not update this item.");return;}setItems(current=>current.map(x=>x.id===item.id?{...x,status:next}:x));
 }
 async function updateActualAmount(item:BudgetItem){
  if(!db)return;const raw=actualDrafts[item.id]??(item.actual_amount===null?"":String(item.actual_amount));const amount=raw.trim()===""?null:Number(raw);
  if(amount!==null&&(!Number.isFinite(amount)||amount<0)){setError("Enter a valid actual amount.");return;}
  setUpdatingActual(item.id);const {error:e}=await (db as any).from("wedding_budget_items").update({actual_amount:amount,updated_at:new Date().toISOString()}).eq("id",item.id);
  if(e)setError("Could not update the actual amount.");else{setItems(current=>current.map(x=>x.id===item.id?{...x,actual_amount:amount}:x));setActualDrafts(current=>({...current,[item.id]:amount===null?"":String(amount)}));}
  setUpdatingActual("");
 }
 async function removeItem(id:string){
  if(!db)return;setRemoving(id);const {error:e}=await (db as any).from("wedding_budget_items").delete().eq("id",id);
  if(e)setError("Could not remove this item.");else setItems(current=>current.filter(x=>x.id!==id));setRemoving("");
 }
 const totals=items.reduce((a,x)=>({estimated:a.estimated+Number(x.estimated_amount||0),actual:a.actual+Number(x.actual_amount??0),paid:a.paid+(x.status==="paid"?Number(x.actual_amount??x.estimated_amount??0):0)}),{estimated:0,actual:0,paid:0});
 const project=projects.find(p=>p.id===projectId),limit=Number(project?.budget_max||0),remaining=limit?limit-totals.estimated:null;
 return <main className="workspace"><header><a href="/my-weddings" className="back-link"><ArrowLeft size={15}/> Wedding planner</a><a href="/" className="back-link">WEDVIRA</a></header><section>
  <div className="eyebrow"><Wallet size={14}/> WEDDING FINANCES</div><h1>Every rupee,<br/><em>thoughtfully planned.</em></h1><p>Track estimates, actual costs and payments across every part of your celebration.</p>
  {error&&<p role="alert" style={{padding:12,border:"1px solid #a66",borderRadius:10}}>{error}</p>}
  {loading?<div className="workspace-card">Loading your budget…</div>:projects.length===0?<div className="workspace-card"><h2>Create a wedding project first</h2><p>Your budget is linked to a wedding in your planner.</p><a href="/my-weddings">Open wedding planner →</a></div>:<>
   <label style={{display:"grid",gap:7,maxWidth:420,margin:"24px 0 16px"}}>Wedding project<select value={projectId} onChange={e=>setProjectId(e.target.value)} style={{padding:12,border:"1px solid #d8d5ce",borderRadius:8,background:"white"}}>{projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
   <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:12,marginBottom:18}}>
    {[["Planned budget",totals.estimated],["Actual costs entered",totals.actual],["Paid",totals.paid]].map(([label,value])=><article key={String(label)} className="workspace-card" style={{textAlign:"left",padding:18}}><small>{label}</small><div style={{fontSize:23,fontWeight:700,marginTop:8}}>{money(Number(value))}</div></article>)}
   </div>
   {limit>0&&<div className="workspace-card" style={{textAlign:"left",marginBottom:18}}><div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}><strong>Overall budget</strong><strong>{money(limit)}</strong></div><div style={{height:8,background:"#d9d5cd",borderRadius:10,overflow:"hidden",margin:"12px 0"}}><div style={{height:"100%",width:Math.min(100,totals.estimated/limit*100)+"%",background:remaining!==null&&remaining<0?"#b35a55":"#7088a6"}}/></div><p style={{margin:0,fontSize:12}}>{remaining!==null&&remaining>=0?money(remaining)+" remaining":money(Math.abs(remaining||0))+" over budget"} · {Math.round(totals.estimated/limit*100)}% allocated</p></div>}
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,margin:"22px 0 14px",flexWrap:"wrap"}}><h2 style={{margin:0}}>Budget breakdown</h2><button onClick={()=>setShowForm(v=>!v)} style={{display:"inline-flex",gap:8,alignItems:"center"}}><Plus size={15}/> Add expense</button></div>
   {showForm&&<form onSubmit={addItem} className="workspace-card" style={{display:"grid",gap:12,textAlign:"left",marginBottom:16}}>
    <h3 style={{margin:0}}>Add budget item</h3><label>Item name<input required maxLength={160} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Banquet hall advance"/></label>
    <label>Category<select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
    <label>Estimated amount (₹)<input required type="number" min="0" step="1" value={estimate} onChange={e=>setEstimate(e.target.value)} placeholder="50000"/></label>
    <label>Actual amount (₹), optional<input type="number" min="0" step="1" value={actual} onChange={e=>setActual(e.target.value)} placeholder="Leave blank until known"/></label>
    <label>Payment status<select value={status} onChange={e=>setStatus(e.target.value as "planned"|"booked"|"paid")}><option value="planned">Planned</option><option value="booked">Booked</option><option value="paid">Paid</option></select></label>
    <label>Notes, optional<textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={2}/></label>
    <button type="submit" disabled={saving}>{saving?"Saving…":"Save budget item"}</button>
   </form>}
   {items.length===0?<div className="workspace-card"><IndianRupee size={26}/><h3>No budget items yet</h3><p>Add your first venue, catering or photography cost to start tracking.</p></div>:<div style={{display:"grid",gap:10}}>{items.map(item=><article key={item.id} className="workspace-card" style={{textAlign:"left",display:"grid",gap:9}}>
    <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"flex-start"}}><div><small>{item.category}</small><h3 style={{margin:"4px 0"}}>{item.title}</h3>{item.notes&&<p style={{margin:0,fontSize:12}}>{item.notes}</p>}</div><button type="button" aria-label={"Remove "+item.title} disabled={removing===item.id} onClick={()=>void removeItem(item.id)}><Trash2 size={15}/></button></div>
    <div style={{display:"flex",gap:18,flexWrap:"wrap",fontSize:13}}><span>Estimate: <strong>{money(Number(item.estimated_amount))}</strong></span><label style={{display:"flex",gap:6,alignItems:"center"}}>Actual (₹)<input aria-label={"Actual amount for "+item.title} type="number" min="0" step="1" value={actualDrafts[item.id]??(item.actual_amount===null?"":String(item.actual_amount))} onChange={e=>setActualDrafts(current=>({...current,[item.id]:e.target.value}))} placeholder="Not entered" style={{width:110}}/></label><button type="button" disabled={updatingActual===item.id} onClick={()=>void updateActualAmount(item)}>{updatingActual===item.id?"Saving…":"Save amount"}</button></div>
    <label style={{display:"flex",gap:8,alignItems:"center",fontSize:12}}>Status <select value={item.status} onChange={e=>void updateStatus(item,e.target.value as "planned"|"booked"|"paid")}><option value="planned">Planned</option><option value="booked">Booked</option><option value="paid">Paid</option></select></label>
   </article>)}</div>}
   <div style={{marginTop:18}}><button type="button" onClick={()=>void loadItems(projectId)} disabled={!projectId} style={{display:"inline-flex",gap:8,alignItems:"center"}}><RefreshCw size={14}/> Refresh budget</button></div>
  </>}
 </section></main>;
}
