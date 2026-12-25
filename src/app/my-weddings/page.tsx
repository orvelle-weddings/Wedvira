"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, CalendarDays, Check, Circle, ClipboardList, IndianRupee, LogOut, MapPin, Plus, Sparkles, Users } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

type Project = {
  id: string; title: string; event_date: string | null; city: string | null;
  guest_count: number | null; budget_min: number | null; budget_max: number | null; status: string;
};
type Task = { id: string; title: string; category: string; status: "todo" | "in_progress" | "done"; due_date: string | null };
type Enquiry = { id: string; subject: string | null; message: string | null; status: string; source: string; created_at: string; categories: string[] };

const starterTasks = [
  ["Set your wedding date", "Planning"], ["Shortlist wedding venues", "Venue"],
  ["Book photographer and filmmaker", "Photography"], ["Plan outfits and styling", "Fashion"],
  ["Finalize catering", "Catering"], ["Plan decor and flowers", "Decor"],
];

export default function MyWeddings() {
  const [email, setEmail] = useState("");
  const [userId, setUserId] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [selected, setSelected] = useState("");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("Our Wedding");
  const [date, setDate] = useState("");
  const [city, setCity] = useState("");
  const [guests, setGuests] = useState("");
  const [budget, setBudget] = useState("");
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskCategory, setTaskCategory] = useState("Planning");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [savingTask, setSavingTask] = useState(false);

  const db = useMemo(() => getSupabase(), []);
  const loadProjects = useCallback(async (uid: string) => {
    if (!db) return;
    const { data, error: e } = await db.from("wedding_projects").select("*").eq("customer_id", uid).order("created_at", { ascending: false });
    if (e) { setError(e.message); return; }
    const rows = (data || []) as Project[];
    setProjects(rows);
    setSelected(current => rows.length && !rows.some(p => p.id === current) ? rows[0].id : current);
  }, [db]);

  const loadTasks = useCallback(async (projectId: string) => {
    if (!db || !projectId) { setTasks([]); return; }
    const { data, error: e } = await db.from("wedding_tasks").select("*").eq("wedding_project_id", projectId).order("created_at", { ascending: true });
    if (e) { setError(e.message); return; }
    setTasks((data || []) as Task[]);
  }, [db]);

  useEffect(() => {
    let alive = true;
    async function init() {
      if (!db) { if (alive) { setError("Supabase is not configured for this deployment."); setReady(true); } return; }
      const { data, error: authError } = await db.auth.getUser();
      if (!data.user) { window.location.href = "/login?next=/my-weddings"; return; }
      if (!alive) return;
      setUserId(data.user.id);
      setEmail(data.user.email || "");
      await loadProjects(data.user.id);
      setReady(true);
      if (authError) setError(authError.message);
    }
    void init();
    return () => { alive = false; };
  }, [db, loadProjects]);

  const loadEnquiries = useCallback(async (projectId: string) => {
    if (!db || !projectId) { setEnquiries([]); return; }
    const { data, error: e } = await db.from("enquiries")
      .select("id,subject,message,status,source,created_at,categories")
      .eq("wedding_project_id", projectId)
      .order("created_at", { ascending: false });
    if (e) { setError(e.message); return; }
    setEnquiries((data || []) as Enquiry[]);
  }, [db]);

  useEffect(() => {
    if (selected) {
      void loadTasks(selected);
      void loadEnquiries(selected);
    } else {
      setEnquiries([]);
    }
  }, [selected, loadTasks, loadEnquiries]);

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    if (!db || !userId) return;
    setLoading(true); setError("");
    const { data: projectId, error: createError } = await db.rpc("create_wedding_project_with_checklist", {
      p_title: title.trim() || "Our Wedding",
      p_event_date: date || null,
      p_city: city.trim() || null,
      p_guest_count: guests ? Number(guests) : null,
      p_budget_max: budget ? Number(budget) : null,
    } as never);
    if (createError || !projectId) {
      setError(createError?.message || "Could not create your wedding and checklist.");
      setLoading(false);
      return;
    }
    await loadProjects(userId);
    setSelected(projectId as string);
    setShowCreate(false);
    setLoading(false);
  }

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!db || !selected || !userId || !taskTitle.trim()) return;
    setSavingTask(true); setError("");
    const { data, error: e1 } = await db.from("wedding_tasks").insert({
      wedding_project_id: selected, title: taskTitle.trim(), category: taskCategory,
      due_date: taskDueDate || null, created_by: userId, status: "todo",
    } as never).select("id,title,category,status,due_date").single();
    if (e1 || !data) { setError(e1?.message || "Could not add this task."); setSavingTask(false); return; }
    setTasks(current => [...current, data as Task]);
    setTaskTitle(""); setTaskDueDate(""); setTaskCategory("Planning"); setShowTaskForm(false); setSavingTask(false);
  }

  async function toggleTask(task: Task) {
    if (!db) return;
    const next = task.status === "done" ? "todo" : "done";
    const { error: e } = await db.from("wedding_tasks").update({ status: next } as never).eq("id", task.id);
    if (e) { setError(e.message); return; }
    setTasks(current => current.map(t => t.id === task.id ? { ...t, status: next } : t));
  }

  async function signOut() { await db?.auth.signOut(); window.location.href = "/"; }
  const project = projects.find(p => p.id === selected);
  const completed = tasks.filter(t => t.status === "done").length;
  const progress = tasks.length ? Math.round(completed / tasks.length * 100) : 0;
  const money = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

  return <main className="workspace customer-wedding-dashboard">
    <header><a href="/" className="back-link"><ArrowLeft size={15}/> WEDVIRA</a><button onClick={signOut}><LogOut size={15}/> Sign out</button></header>
    <section>
      <div className="eyebrow"><Sparkles size={14}/> YOUR WEDDING SPACE</div>
      <h1>Let’s plan something<br/><em>unforgettable.</em></h1>
      <p>{ready ? (email ? "Signed in as " + email : "Your private planning space") : "Loading your wedding space…"}</p>
      <nav className="workspace-links" aria-label="Wedding planning tools"><a href="/my-weddings/shortlist">Saved vendors <span aria-hidden="true">→</span></a><a href="/my-weddings/quotes">Vendor quotes <span aria-hidden="true">→</span></a><a href="/my-weddings/budget">Wedding budget <span aria-hidden="true">→</span></a><a href="/my-weddings/bookings">Vendor bookings <span aria-hidden="true">→</span></a></nav>
      {error && <div role="alert" style={{margin:"18px 0",padding:"12px 16px",border:"1px solid #8b6a6a",borderRadius:12,color:"#f1caca"}}>{error}</div>}
      {!ready ? <div className="workspace-card"><Sparkles size={24}/><p>Preparing your wedding workspace…</p></div> : <>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,margin:"28px 0 14px",flexWrap:"wrap"}}>
          <div><div className="eyebrow">YOUR PROJECTS</div><h2 style={{margin:"6px 0"}}>Wedding planner</h2></div>
          <button className="workspace-primary-button" onClick={()=>setShowCreate(v=>!v)}><Plus size={16}/> New wedding</button>
        </div>
        {showCreate && <form onSubmit={createProject} className="workspace-card" style={{display:"grid",gap:12,textAlign:"left",marginBottom:18}}>
          <h2 style={{margin:0}}>Create your wedding</h2>
          <label>Wedding title<input value={title} onChange={e=>setTitle(e.target.value)} required placeholder="e.g. Aanya & Rohan" /></label>
          <label>Wedding date<input type="date" value={date} onChange={e=>setDate(e.target.value)} /></label>
          <label>City<input value={city} onChange={e=>setCity(e.target.value)} placeholder="e.g. Mumbai" /></label>
          <label>Expected guests<input type="number" min="1" value={guests} onChange={e=>setGuests(e.target.value)} placeholder="e.g. 300" /></label>
          <label>Maximum budget (₹)<input type="number" min="0" value={budget} onChange={e=>setBudget(e.target.value)} placeholder="e.g. 1500000" /></label>
          <button className="workspace-primary-button" type="submit" disabled={loading}>{loading ? "Creating…" : "Create wedding"}</button>
        </form>}
        {projects.length === 0 ? <div className="workspace-card"><CalendarDays size={26}/><h2>Start with your wedding</h2><p>Create a wedding project to organize your date, city, guest count, budget and planning checklist.</p><button className="workspace-primary-button" onClick={()=>setShowCreate(true)}>Create your first wedding</button></div> : <>
          <div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:18}}>
            {projects.map(p=><button key={p.id} onClick={()=>setSelected(p.id)} style={{background:selected===p.id?"#e8dfd0":"transparent",color:selected===p.id?"#182338":"#f4eee5",border:"1px solid #a99b86",borderRadius:30,padding:"10px 16px"}}>{p.title}</button>)}
          </div>
          {project && <div className="workspace-card" style={{textAlign:"left"}}>
            <div className="eyebrow"><CalendarDays size={14}/> WEDDING OVERVIEW</div>
            <h2>{project.title}</h2>
            <div style={{display:"flex",gap:18,flexWrap:"wrap",margin:"16px 0",color:"inherit"}}>
              {project.event_date && <span><CalendarDays size={15} style={{verticalAlign:"middle"}}/> {new Date(project.event_date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}</span>}
              {project.city && <span><MapPin size={15} style={{verticalAlign:"middle"}}/> {project.city}</span>}
              {project.guest_count && <span><Users size={15} style={{verticalAlign:"middle"}}/> {project.guest_count} guests</span>}
              {project.budget_max !== null && <span><IndianRupee size={15} style={{verticalAlign:"middle"}}/> {money(Number(project.budget_max))} budget</span>}
            </div>
            <div style={{display:"flex",justifyContent:"space-between",fontSize:13,marginBottom:8}}><span>Planning progress</span><strong>{progress}%</strong></div>
            <div style={{height:7,background:"#5c5a56",borderRadius:10,overflow:"hidden"}}><div style={{height:"100%",width:progress+"%",background:"#d7c5a3",borderRadius:10}}/></div>
          </div>}
          <div className="workspace-card" style={{textAlign:"left",marginTop:16}}>
            <div className="eyebrow">ENQUIRY TRACKING</div>
            <h2 style={{margin:"6px 0"}}>Your wedding requests</h2>
            {enquiries.length === 0 ? <p>Enquiries linked to this wedding will appear here after WEDVIRA reviews and adds them to your workspace.</p> :
              <div style={{display:"grid",gap:12}}>
                {enquiries.map(enquiry=><div key={enquiry.id} style={{borderTop:"1px solid #817a70",paddingTop:12}}>
                  <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}>
                    <strong>{enquiry.subject || "Wedding enquiry"}</strong>
                    <span style={{fontSize:12,border:"1px solid #a99b86",borderRadius:20,padding:"4px 9px"}}>{enquiry.status.replaceAll("_"," ")}</span>
                  </div>
                  {enquiry.categories?.length>0&&<small style={{display:"block",opacity:.75,marginTop:5}}>{enquiry.categories.join(" · ")}</small>}
                  {enquiry.message&&<p style={{fontSize:13,margin:"7px 0"}}>{enquiry.message}</p>}
                  <small style={{opacity:.7}}>Submitted {new Date(enquiry.created_at).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}</small>
                </div>)}
              </div>}
          </div>
          <div className="workspace-card" style={{textAlign:"left",marginTop:16}}>
            <div className="eyebrow"><ClipboardList size={14}/> YOUR CHECKLIST</div>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}><h2 style={{margin:0}}>One step at a time.</h2><button className="workspace-secondary-button" type="button" onClick={()=>setShowTaskForm(v=>!v)}><Plus size={15}/> Add task</button></div>
            <p>Tick off each task as your plans come together.</p>
            {showTaskForm && <form onSubmit={addTask} style={{display:"grid",gap:10,padding:"14px 0",borderTop:"1px solid #817a70"}}><label>Task name<input required maxLength={160} value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} placeholder="e.g. Finalize wedding invitation design"/></label><label>Category<select value={taskCategory} onChange={e=>setTaskCategory(e.target.value)}>{["Planning","Venue","Photography","Catering","Decor","Fashion","Guests","Travel","Other"].map(x=><option key={x}>{x}</option>)}</select></label><label>Due date<input type="date" value={taskDueDate} onChange={e=>setTaskDueDate(e.target.value)}/></label><button className="workspace-primary-button" type="submit" disabled={savingTask}>{savingTask?"Adding…":"Save task"}</button></form>}
            {tasks.length===0 ? <p>Your checklist is empty.</p> : tasks.map(task=><button key={task.id} onClick={()=>void toggleTask(task)} style={{display:"flex",width:"100%",alignItems:"center",gap:12,textAlign:"left",background:"transparent",color:"inherit",border:"0",borderTop:"1px solid #817a70",borderRadius:0,padding:"14px 2px"}}>
              {task.status==="done"?<Check size={19}/>:<Circle size={19}/>}<span style={{flex:1,textDecoration:task.status==="done"?"line-through":"none",opacity:task.status==="done"?.65:1}}>{task.title}{task.due_date && <small style={{display:"block",opacity:.7,marginTop:3}}>Due {new Date(task.due_date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short"})}</small>}</span><small>{task.category}</small>
            </button>)}
          </div>
        </>}
      </>}
    </section>
  </main>;
}
