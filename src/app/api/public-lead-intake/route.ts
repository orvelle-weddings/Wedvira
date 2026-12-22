import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 20_000;

/**
 * Same-origin preview-safe proxy for the public enquiry intake.
 * The browser only receives the public Supabase key; the service-role key
 * remains inside the existing Supabase Edge Function.
 */
export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return NextResponse.json({ error: "Content-Type must be application/json." }, {
      status: 415,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Enquiry is too large." }, {
      status: 413,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: "WEDVIRA enquiry service is not configured." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }

  let endpoint: URL;
  try {
    endpoint = new URL("/functions/v1/public-lead-intake", supabaseUrl);
  } catch {
    return NextResponse.json({ error: "WEDVIRA enquiry service is not configured." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }

  try {
    const forwardedFor = request.headers.get("x-forwarded-for");
    const upstreamHeaders = new Headers({
      "Content-Type": "application/json",
      apikey: supabaseKey,
      "Cache-Control": "no-store",
    });
    // Preserve Vercel's client IP chain for the existing server-side rate limiter.
    if (forwardedFor) upstreamHeaders.set("x-forwarded-for", forwardedFor);

    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: upstreamHeaders,
      body: raw,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const body = await upstream.text();
    return new NextResponse(body, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") ?? "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({
      error: "Unable to submit your enquiry right now. Please try again.",
    }, {
      status: 502,
      headers: { "Cache-Control": "no-store" },
    });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      Allow: "POST, OPTIONS",
      "Cache-Control": "no-store",
    },
  });
}
