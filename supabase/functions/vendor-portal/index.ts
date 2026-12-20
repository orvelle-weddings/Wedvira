import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const allowed = new Set(["https://wedvira-preview.vercel.app","https://www.wedvira.com","https://wedvira.com","https://app.wedvira.com","https://wedvira-manpdwwbv-jivman09-6872.vercel.app","https://wedvira-b2oriarhp-jivman09-6872.vercel.app","https://wedvira-new.vercel.app","https://wedvira-new-jivman09-6872.vercel.app"]);
const isAllowedOrigin = (origin: string | null) => !!origin && (allowed.has(origin) || /^https:\/\/wedvira-[a-z0-9-]+-jivman09-6872\.vercel\.app$/.test(origin));
const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": isAllowedOrigin(origin) ? origin! : "https://www.wedvira.com",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, PATCH, POST, DELETE, OPTIONS",
  "Vary": "Origin",
});
const reply = (body: unknown, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (!["GET", "PATCH", "POST", "DELETE"].includes(req.method)) return reply({ error: "Method not allowed" }, 405, origin);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const auth = req.headers.get("Authorization");
  if (!url || !anon || !service) return reply({ error: "Portal is not configured" }, 503, origin);
  if (!auth) return reply({ error: "Sign-in required" }, 401, origin);

  const userRes = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: auth } });
  if (!userRes.ok) return reply({ error: "Invalid or expired session" }, 401, origin);
  const user = await userRes.json();
  const headers = { apikey: service, Authorization: `Bearer ${service}` };

  const memberRes = await fetch(`${url}/rest/v1/organization_members?user_id=eq.${encodeURIComponent(user.id)}&select=organization_id,role,organizations!inner(id,name,organization_type,status)`, { headers });
  const members = await memberRes.json();
  if (!memberRes.ok) return reply({ error: "Could not verify vendor workspace" }, 500, origin);
  const vendorMember = Array.isArray(members) ? members.find((m: any) => m.organizations?.organization_type === "vendor" && m.organizations?.status === "active") : null;
  if (!vendorMember) {
    const appRes = await fetch(`${url}/rest/v1/vendor_applications?user_id=eq.${encodeURIComponent(user.id)}&select=id,business_name,category,city,application_status,created_at&order=created_at.desc&limit=1`, { headers });
    const apps = await appRes.json();
    if (!appRes.ok) return reply({ error: "Could not load vendor application" }, 500, origin);
    return reply({ application: Array.isArray(apps) ? apps[0] ?? null : null, vendor: null, services: [] }, 200, origin);
  }

  const orgId = vendorMember.organization_id;
  if (req.method === "GET") {
    const profileRes = await fetch(`${url}/rest/v1/vendor_profiles?organization_id=eq.${encodeURIComponent(orgId)}&select=id,display_name,slug,tagline,description,primary_category,categories,starting_price,years_experience,verification_status,is_published&limit=1`, { headers });
    const profiles = await profileRes.json();
    if (!profileRes.ok) return reply({ error: "Could not load vendor profile" }, 500, origin);
    const profile = Array.isArray(profiles) ? profiles[0] ?? null : null;
    let services: unknown[] = [];
    if (profile?.id) {
      const sr = await fetch(`${url}/rest/v1/vendor_services?vendor_id=eq.${encodeURIComponent(profile.id)}&select=id,name,description,category,price_from,price_to,is_active&order=created_at.desc`, { headers });
      services = await sr.json();
      if (!sr.ok) return reply({ error: "Could not load vendor services" }, 500, origin);
    }
    return reply({ application: null, organization: vendorMember.organizations, role: vendorMember.role, vendor: profile, services }, 200, origin);
  }

  // Read-only vendor members may view the workspace, but only operational roles can change it.
  if (!["owner", "admin", "manager"].includes(vendorMember.role)) {
    return reply({ error: "You do not have permission to manage vendor services or profile" }, 403, origin);
  }

  if (req.method === "POST") {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return reply({ error: "Invalid request body" }, 400, origin);
    const name = String(body.name ?? "").trim();
    const category = String(body.category ?? "").trim().toLowerCase();
    const description = body.description ? String(body.description).trim() : null;
    const price_from = body.price_from === null || body.price_from === undefined || body.price_from === "" ? null : Number(body.price_from);
    const price_to = body.price_to === null || body.price_to === undefined || body.price_to === "" ? null : Number(body.price_to);
    const allowedCategories = new Set(["venue","photography","videography","makeup","decor","catering","jewellery","mehendi","music","entertainment","planner","other"]);
    if (name.length < 2 || name.length > 160 || !allowedCategories.has(category)) return reply({ error: "Enter a valid service name and category" }, 400, origin);
    if (description && description.length > 2000) return reply({ error: "Description is too long" }, 400, origin);
    if ((price_from !== null && (!Number.isFinite(price_from) || price_from < 0)) || (price_to !== null && (!Number.isFinite(price_to) || price_to < 0)) || (price_from !== null && price_to !== null && price_to < price_from)) return reply({ error: "Enter a valid price range" }, 400, origin);
    const profileRes = await fetch(`${url}/rest/v1/vendor_profiles?organization_id=eq.${encodeURIComponent(orgId)}&select=id&limit=1`, { headers });
    const profiles = await profileRes.json();
    if (!profileRes.ok || !profiles?.[0]?.id) return reply({ error: "Vendor profile is not ready yet" }, 409, origin);
    const insertRes = await fetch(`${url}/rest/v1/vendor_services`, { method: "POST", headers: { ...headers, "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify({ vendor_id: profiles[0].id, name, category, description, price_from, price_to, currency: "INR", is_active: true }) });
    const created = await insertRes.json();
    if (!insertRes.ok) return reply({ error: "Could not create service" }, 500, origin);
    return reply({ service: Array.isArray(created) ? created[0] ?? null : null }, 201, origin);
  }

  if (req.method === "DELETE") {
    const body = await req.json().catch(() => null);
    const serviceId = String(body?.service_id ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(serviceId)) return reply({ error: "Valid service_id required" }, 400, origin);
    const profileRes = await fetch(`${url}/rest/v1/vendor_profiles?organization_id=eq.${encodeURIComponent(orgId)}&select=id&limit=1`, { headers });
    const profiles = await profileRes.json();
    if (!profileRes.ok || !profiles?.[0]?.id) return reply({ error: "Vendor profile is not ready" }, 409, origin);
    const delRes = await fetch(`${url}/rest/v1/vendor_services?id=eq.${encodeURIComponent(serviceId)}&vendor_id=eq.${encodeURIComponent(profiles[0].id)}`, { method: "DELETE", headers });
    if (!delRes.ok) return reply({ error: "Could not remove service" }, 500, origin);
    return reply({ ok: true }, 200, origin);
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return reply({ error: "Invalid request body" }, 400, origin);
  const allowedFields = ["tagline", "description", "starting_price", "years_experience", "categories"];
  const patch: Record<string, unknown> = {};
  for (const key of allowedFields) if (Object.prototype.hasOwnProperty.call(body, key)) patch[key] = (body as Record<string, unknown>)[key];
  const orgBody = (body as Record<string, unknown>).organization;
  const orgPatch: Record<string, unknown> = {};
  if (orgBody !== undefined) {
    if (!orgBody || typeof orgBody !== "object" || Array.isArray(orgBody)) return reply({ error: "Invalid organization details" }, 400, origin);
    const o = orgBody as Record<string, unknown>;
    for (const key of ["legal_name","phone","email","website_url","service_city","service_areas"]) {
      if (Object.prototype.hasOwnProperty.call(o,key)) orgPatch[key] = o[key];
    }
    if (!Object.keys(orgPatch).length) return reply({ error: "No editable organization fields supplied" }, 400, origin);
    if (typeof orgPatch.legal_name === "string" && (orgPatch.legal_name.trim().length < 2 || orgPatch.legal_name.length > 180)) return reply({ error: "Business name must be 2–180 characters" }, 400, origin);
    if (typeof orgPatch.phone === "string" && !/^[0-9+() -]{8,20}$/.test(orgPatch.phone.trim())) return reply({ error: "Enter a valid business phone number" }, 400, origin);
    if (typeof orgPatch.email === "string" && (orgPatch.email.length > 254 || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(orgPatch.email))) return reply({ error: "Enter a valid business email" }, 400, origin);
    if (typeof orgPatch.website_url === "string") {
      try { const u = new URL(orgPatch.website_url); if (!["http:","https:"].includes(u.protocol)) throw new Error(); }
      catch { return reply({ error: "Enter a valid website URL" }, 400, origin); }
      if (orgPatch.website_url.length > 1000) return reply({ error: "Website URL is too long" }, 400, origin);
    }
    if (typeof orgPatch.service_city === "string" && orgPatch.service_city.trim().length > 120) return reply({ error: "Service city is too long" }, 400, origin);
    if (orgPatch.service_areas !== undefined && (!Array.isArray(orgPatch.service_areas) || orgPatch.service_areas.length > 50 || orgPatch.service_areas.some((v) => typeof v !== "string" || v.trim().length < 1 || v.length > 120))) return reply({ error: "Service areas must be a list of up to 50 valid city/area names" }, 400, origin);
  }
  if (!Object.keys(patch).length && !Object.keys(orgPatch).length) return reply({ error: "No editable profile or organization fields supplied" }, 400, origin);
  if (typeof patch.tagline === "string" && patch.tagline.length > 140) return reply({ error: "Tagline must be 140 characters or less" }, 400, origin);
  if (typeof patch.description === "string" && patch.description.length > 3000) return reply({ error: "Description must be 3000 characters or less" }, 400, origin);
  if (patch.starting_price !== undefined && (typeof patch.starting_price !== "number" || patch.starting_price < 0 || patch.starting_price > 100000000)) return reply({ error: "Invalid starting price" }, 400, origin);
  if (patch.years_experience !== undefined && (!Number.isInteger(patch.years_experience) || Number(patch.years_experience) < 0 || Number(patch.years_experience) > 80)) return reply({ error: "Invalid years of experience" }, 400, origin);
  if (patch.categories !== undefined && (!Array.isArray(patch.categories) || patch.categories.length > 20 || patch.categories.some((v) => typeof v !== "string" || v.length > 60))) return reply({ error: "Invalid categories" }, 400, origin);

  let updatedVendor: unknown = null;
  let updatedOrganization: unknown = null;
  if (Object.keys(patch).length) {
    const updateRes = await fetch(`${url}/rest/v1/vendor_profiles?organization_id=eq.${encodeURIComponent(orgId)}`, {
      method: "PATCH",
      headers: { ...headers, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify(patch),
    });
    const updated = await updateRes.json();
    if (!updateRes.ok) return reply({ error: "Profile update failed" }, 500, origin);
    updatedVendor = Array.isArray(updated) ? updated[0] ?? null : null;
  }
  if (Object.keys(orgPatch).length) {
    const updateOrgRes = await fetch(`${url}/rest/v1/organizations?id=eq.${encodeURIComponent(orgId)}`, {
      method: "PATCH",
      headers: { ...headers, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify(orgPatch),
    });
    const updated = await updateOrgRes.json();
    if (!updateOrgRes.ok) return reply({ error: "Business details update failed" }, 500, origin);
    updatedOrganization = Array.isArray(updated) ? updated[0] ?? null : null;
  }
  return reply({ vendor: updatedVendor, organization: updatedOrganization }, 200, origin);
});