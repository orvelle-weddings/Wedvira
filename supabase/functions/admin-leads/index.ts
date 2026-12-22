import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set(["https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com"]);
const isAllowedOrigin = (origin: string) => allowedOrigins.has(origin) || /^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/.test(origin);
const statuses = ["new", "contacted", "qualified", "closed", "spam"];

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  const headers: Record<string, string> = {
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, PATCH, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  };
  if (isAllowedOrigin(origin)) headers["Access-Control-Allow-Origin"] = origin;
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (!["GET", "PATCH"].includes(req.method)) return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });
  if (origin && !isAllowedOrigin(origin)) return new Response(JSON.stringify({ error: "Origin not allowed" }), { status: 403, headers });

  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token || token === authorization) return new Response(JSON.stringify({ error: "Sign-in required" }), { status: 401, headers });

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) throw new Error("Server configuration missing");
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return new Response(JSON.stringify({ error: "Invalid session" }), { status: 401, headers });
    const userId = authData.user.id;

    const { data: org, error: orgError } = await admin.from("organizations").select("id,name,slug,status")
      .eq("slug", "wedvira").eq("status", "active").maybeSingle();
    if (orgError) throw orgError;
    if (!org) return new Response(JSON.stringify({ error: "WEDVIRA workspace is not provisioned yet" }), { status: 409, headers });

    const { data: membership, error: membershipError } = await admin.from("organization_members")
      .select("role").eq("organization_id", org.id).eq("user_id", userId).maybeSingle();
    if (membershipError) throw membershipError;
    if (!membership || !["owner", "admin", "manager"].includes(membership.role)) {
      return new Response(JSON.stringify({ error: "You do not have permission to manage company enquiries" }), { status: 403, headers });
    }

    if (req.method === "PATCH") {
      const body = await req.json();
      const leadId = String(body.lead_id ?? "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(leadId)) {
        return new Response(JSON.stringify({ error: "A valid lead_id is required" }), { status: 400, headers });
      }
      const patch: Record<string, unknown> = {};
      if (Object.prototype.hasOwnProperty.call(body, "status")) {
        if (!statuses.includes(body.status)) return new Response(JSON.stringify({ error: "Invalid lead status" }), { status: 400, headers });
        patch.status = body.status;
      }
      if (Object.prototype.hasOwnProperty.call(body, "assigned_to")) {
        if (body.assigned_to === null || body.assigned_to === "") patch.assigned_to = null;
        else {
          const assignee = String(body.assigned_to);
          const { data: target, error } = await admin.from("organization_members").select("user_id,role")
            .eq("organization_id", org.id).eq("user_id", assignee).maybeSingle();
          if (error) throw error;
          if (!target || !["owner", "admin", "manager", "member"].includes(target.role)) return new Response(JSON.stringify({ error: "Assignee must be an active WEDVIRA team member" }), { status: 400, headers });
          patch.assigned_to = assignee;
        }
      }
      if (Object.prototype.hasOwnProperty.call(body, "follow_up_at")) {
        if (body.follow_up_at === null || body.follow_up_at === "") patch.follow_up_at = null;
        else {
          const d = new Date(body.follow_up_at);
          if (Number.isNaN(d.getTime())) return new Response(JSON.stringify({ error: "Invalid follow-up date/time" }), { status: 400, headers });
          patch.follow_up_at = d.toISOString();
        }
      }
      if (Object.prototype.hasOwnProperty.call(body, "internal_notes")) {
        const note = body.internal_notes === null ? null : String(body.internal_notes);
        if (note !== null && note.length > 5000) return new Response(JSON.stringify({ error: "Notes must be 5,000 characters or less" }), { status: 400, headers });
        patch.internal_notes = note;
      }
      if (!Object.keys(patch).length) return new Response(JSON.stringify({ error: "No supported fields supplied" }), { status: 400, headers });

      const { data: updated, error: updateError } = await admin.from("lead_inquiries").update(patch)
        .eq("id", leadId).eq("organization_id", org.id)
        .select("id,full_name,status,assigned_to,follow_up_at,internal_notes,updated_at").maybeSingle();
      if (updateError) throw updateError;
      if (!updated) return new Response(JSON.stringify({ error: "Enquiry not found in this workspace" }), { status: 404, headers });
      return new Response(JSON.stringify({ ok: true, lead: updated }), { status: 200, headers });
    }

    const params = new URL(req.url).searchParams;
    const requestedLimit = Number(params.get("limit") ?? "25");
    const limit = Number.isInteger(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 50) : 25;
    const requestedPage = Number(params.get("page") ?? "1");
    const page = Number.isInteger(requestedPage) ? Math.max(requestedPage, 1) : 1;
    const status = params.get("status");
    const eventType = (params.get("event_type") ?? "").trim().slice(0, 60);
    const eventDate = (params.get("event_date") ?? "").trim();
    const cityFilter = (params.get("city") ?? "").trim().slice(0, 120);
    const budgetMin = params.get("budget_min");
    const budgetMax = params.get("budget_max");
    const rawSearch = (params.get("search") ?? "").trim().replace(/[^\p{L}\p{N} .@+_-]/gu, "").replace(/\s+/g, " ").slice(0, 100);
    const offset = (page - 1) * limit;

    let query = admin.from("lead_inquiries")
      .select("id,full_name,phone,email,city,event_date,guest_count,budget_min,budget_max,event_details,categories,message,source,status,assigned_to,follow_up_at,internal_notes,consent_to_contact,consent_to_share,converted_at,converted_project_id,converted_enquiry_id,created_at,updated_at", { count: "exact" })
      .eq("organization_id", org.id).order("created_at", { ascending: false }).range(offset, offset + limit - 1);
    if (status && statuses.includes(status)) query = query.eq("status", status);
    if (eventType) query = query.contains("event_types", [eventType]);
    if (eventDate && /^\\d{4}-\\d{2}-\\d{2}$/.test(eventDate)) query = query.contains("event_details", [{ date: eventDate }]);
    if (cityFilter) query = query.ilike("city", "%" + cityFilter.replace(/[\\%_]/g, "") + "%");
    if (budgetMin && Number.isFinite(Number(budgetMin))) query = query.gte("budget_max", Number(budgetMin));
    if (budgetMax && Number.isFinite(Number(budgetMax))) query = query.lte("budget_min", Number(budgetMax));
    if (rawSearch) {
      const pattern = "%" + rawSearch + "%";
      query = query.or("full_name.ilike." + pattern + ",phone.ilike." + pattern + ",email.ilike." + pattern + ",city.ilike." + pattern);
    }
    const { data: leads, error: leadsError, count } = await query;
    if (leadsError) throw leadsError;

    const { data: members, error: membersError } = await admin.from("organization_members")
      .select("user_id,role").eq("organization_id", org.id).in("role", ["owner", "admin", "manager", "member"]);
    if (membersError) throw membersError;
    const team = await Promise.all((members ?? []).map(async (member) => {
      const { data } = await admin.auth.admin.getUserById(member.user_id);
      const metadata = data?.user?.user_metadata ?? {};
      const label = String(metadata.full_name ?? metadata.name ?? data?.user?.email?.split("@")[0] ?? "Team member");
      return { id: member.user_id, label, role: member.role };
    }));

    const { count: newCount, error: newError } = await admin.from("lead_inquiries").select("id", { count: "exact", head: true }).eq("organization_id", org.id).eq("status", "new");
    if (newError) throw newError;
    const now = new Date().toISOString();
    const { count: dueCount, error: dueError } = await admin.from("lead_inquiries").select("id", { count: "exact", head: true })
      .eq("organization_id", org.id).lte("follow_up_at", now).not("status", "in", '("closed","spam")');
    if (dueError) throw dueError;
    const startToday = new Date(); startToday.setUTCHours(0,0,0,0);
    const { count: todayCount, error: todayError } = await admin.from("lead_inquiries").select("id", { count: "exact", head: true })
      .eq("organization_id", org.id).gte("created_at", startToday.toISOString());
    if (todayError) throw todayError;
    const { count: overallCount, error: overallError } = await admin.from("lead_inquiries").select("id", { count: "exact", head: true }).eq("organization_id", org.id);
    if (overallError) throw overallError;
    const filteredTotal = count ?? 0;
    return new Response(JSON.stringify({
      ok: true, organization: org, total: overallCount ?? 0, filtered_total: filteredTotal,
      page, page_size: limit, total_pages: Math.max(1, Math.ceil(filteredTotal / limit)),
      summary: { new: newCount ?? 0, follow_ups_due: dueCount ?? 0, received_today: todayCount ?? 0 },
      team, leads: leads ?? []
    }), { status: 200, headers });
  } catch (error) {
    console.error("admin-leads failed", error);
    return new Response(JSON.stringify({ error: "Unable to process enquiries right now" }), { status: 500, headers });
  }
});