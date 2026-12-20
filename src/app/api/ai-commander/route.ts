import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MODEL = "openai/gpt-6-astra";
const MAX_MESSAGE_LENGTH = 4000;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return jsonError("Cross-origin request blocked.", 403);
    } catch {
      return jsonError("Invalid request origin.", 403);
    }
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("A valid JSON body is required.", 400);
  }

  const message =
    body && typeof body === "object" && "message" in body
      ? (body as { message?: unknown }).message
      : undefined;

  if (typeof message !== "string" || !message.trim()) {
    return jsonError("Please enter a message.", 400);
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return jsonError("Message is too long. Keep it under 4,000 characters.", 413);
  }

  const geminiKey = process.env.GEMINI_API_KEY;
  const gatewayKey = process.env.AI_GATEWAY_API_KEY;
  if (!geminiKey && !gatewayKey) return jsonError("AI service is not configured on this environment.", 503);

  try {
    const supabase = await getSupabaseServer();
    const { data: userData, error: userError } = await supabase.auth.getUser();
    const user = userData.user;
    if (userError || !user) return jsonError("Sign in to use WEDVIRA AI Commander.", 401);

    // Authorize from database membership, never from user-editable metadata.
    const { data: organization, error: organizationError } = await supabase
      .from("organizations")
      .select("id, name")
      .eq("slug", "wedvira")
      .eq("created_by", user.id)
      .eq("status", "active")
      .maybeSingle();

    if (organizationError || !organization) {
      return jsonError("WEDVIRA organization owner access is required.", 403);
    }

    const { data: membership, error: membershipError } = await supabase
      .from("organization_members")
      .select("role")
      .eq("organization_id", organization.id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (membershipError || membership?.role !== "owner") {
      return jsonError("WEDVIRA owner permission is required.", 403);
    }

    let answer = "";

    if (geminiKey) {
      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiKey,
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{
                text: "You are WEDVIRA AI Commander, an operations copilot for a wedding marketplace. Help the verified organization owner plan and coordinate product, engineering, operations, sales, growth, finance, and customer success. Be concise, prioritize practical execution, distinguish verified facts from assumptions, and never claim you changed systems or completed actions unless a connected tool actually did so. You cannot execute database, deployment, payment, messaging, or external actions from this endpoint. For risky or irreversible actions, recommend an approval step. Reply in the user's language."
              }]
            },
            contents: [{ role: "user", parts: [{ text: message.trim() }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 900 }
          }),
          signal: AbortSignal.timeout(30000),
        }
      );

      const result = (await response.json().catch(() => null)) as
        | { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>; error?: { message?: string } }
        | null;

  

    return NextResponse.json({
      answer,
      model: geminiKey ? "gemini-2.5-flash" : MODEL,
      organization: organization.name,
    });
  } catch (error) {
    console.error("WEDVIRA AI Commander request failed", error);
    return jsonError("AI Commander is temporarily unavailable.", 503);
  }
}
