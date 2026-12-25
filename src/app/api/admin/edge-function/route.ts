import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };
const allowedFunctions = new Set([
  "admin-dashboard",
  "admin-leads",
  "admin-notifications",
  "notification-worker",
  "admin-lead-handoff",
  "match-wedding-lead",
  "convert-consented-lead",
  "admin-vendor-applications",
]);
const allowedMethods = new Set(["GET", "POST", "PATCH"]);

type ProxyRequest = {
  slug?: unknown;
  method?: unknown;
  query?: unknown;
  body?: unknown;
};

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("application/json")) {
      return NextResponse.json({ error: "Content-Type must be application/json." }, { status: 415, headers: noStore });
    }
    const origin = request.headers.get("origin");
    // Next's internal request URL can use the container bind address (0.0.0.0)
    // instead of the browser-facing Host header. Compare Origin to the
    // externally visible host, while honoring the trusted proxy protocol.
    const host = request.headers.get("host");
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const protocol = forwardedProto === "https" || forwardedProto === "http"
      ? forwardedProto
      : request.nextUrl.protocol.replace(":", "");
    const expectedOrigin = host ? `${protocol}://${host}` : request.nextUrl.origin;
    if (!origin || origin !== expectedOrigin) {
      return NextResponse.json({ error: "A same-origin browser request is required." }, { status: 403, headers: noStore });
    }
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 24_000) {
      return NextResponse.json({ error: "Admin request is too large." }, { status: 413, headers: noStore });
    }

    let input: ProxyRequest;
    try {
      input = JSON.parse(raw) as ProxyRequest;
    } catch {
      return NextResponse.json({ error: "Invalid admin request." }, { status: 400, headers: noStore });
    }

    const slug = typeof input.slug === "string" ? input.slug : "";
    const method = typeof input.method === "string" ? input.method.toUpperCase() : "GET";
    if (!allowedFunctions.has(slug)) {
      return NextResponse.json({ error: "This admin operation is not available." }, { status: 403, headers: noStore });
    }
    if (!allowedMethods.has(method)) {
      return NextResponse.json({ error: "Unsupported admin request method." }, { status: 405, headers: noStore });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publishableKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !publishableKey) {
      return NextResponse.json({ error: "WEDVIRA connection is not configured." }, { status: 503, headers: noStore });
    }

    const supabase = await getSupabaseServer();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Please sign in to continue." }, { status: 401, headers: noStore });
    }
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session?.access_token) {
      return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401, headers: noStore });
    }

    const endpoint = new URL(`/functions/v1/${slug}`, supabaseUrl);
    if (input.query !== undefined) {
      if (!input.query || typeof input.query !== "object" || Array.isArray(input.query)) {
        return NextResponse.json({ error: "Invalid admin query parameters." }, { status: 400, headers: noStore });
      }
      for (const [key, value] of Object.entries(input.query as Record<string, unknown>)) {
        if (typeof value !== "string" || key.length > 80 || value.length > 500) {
          return NextResponse.json({ error: "Invalid admin query parameter." }, { status: 400, headers: noStore });
        }
        endpoint.searchParams.set(key, value);
      }
    }

    const headers = new Headers({
      apikey: publishableKey,
      Authorization: `Bearer ${session.access_token}`,
      "Cache-Control": "no-store",
    });
    let body: string | undefined;
    if (method !== "GET") {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(input.body ?? {});
      if (new TextEncoder().encode(body).byteLength > 20_000) {
        return NextResponse.json({ error: "Admin request body is too large." }, { status: 413, headers: noStore });
      }
    }

    const upstream = await fetch(endpoint, {
      method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const responseText = await upstream.text();
    let responseBody: unknown;
    try {
      responseBody = responseText ? JSON.parse(responseText) : {};
    } catch {
      responseBody = { error: responseText.slice(0, 2000) || "Admin service returned an unreadable response." };
    }
    return NextResponse.json(responseBody, { status: upstream.status, headers: noStore });
  } catch {
    return NextResponse.json({ error: "Unable to reach the WEDVIRA admin service. Please try again." }, { status: 502, headers: noStore });
  }
}
