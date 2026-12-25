import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "no-store" };

export async function GET() {
  const supabase = await getSupabaseServer();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in to resume your saved enquiry." }, { status: 401, headers: noStore });
  const db = supabase as any;
  const { data, error } = await db.from("customer_enquiry_drafts").select("draft_data,updated_at").eq("customer_id", user.id).maybeSingle();
  if (error) return NextResponse.json({ error: "Unable to load your saved enquiry." }, { status: 500, headers: noStore });
  return NextResponse.json({ draft: data ?? null }, { headers: noStore });
}

export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) return NextResponse.json({ error: "Content-Type must be application/json." }, { status: 415, headers: noStore });
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 16000) return NextResponse.json({ error: "Draft is too large." }, { status: 413, headers: noStore });
  let body: Record<string, unknown>;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid draft." }, { status: 400, headers: noStore }); }
  const draft = body.draft;
  if (!draft || typeof draft !== "object" || Array.isArray(draft)) return NextResponse.json({ error: "Draft must be an object." }, { status: 400, headers: noStore });
  const data = draft as Record<string, unknown>;
  if (Array.isArray(data.event_types) && data.event_types.length > 20) return NextResponse.json({ error: "You can save up to 20 functions." }, { status: 400, headers: noStore });
  if (Array.isArray(data.event_details) && data.event_details.length > 20) return NextResponse.json({ error: "You can save up to 20 function details." }, { status: 400, headers: noStore });
  const supabase = await getSupabaseServer();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in to save your enquiry." }, { status: 401, headers: noStore });
  const db = supabase as any;
  const { error } = await db.from("customer_enquiry_drafts").upsert({ customer_id: user.id, draft_data: data, updated_at: new Date().toISOString() }, { onConflict: "customer_id" });
  if (error) return NextResponse.json({ error: "Unable to save your enquiry draft." }, { status: 500, headers: noStore });
  return NextResponse.json({ ok: true }, { headers: noStore });
}
