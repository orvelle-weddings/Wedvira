import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MODEL = "openai/gpt-6-astra";
const MAX_MESSAGE_LENGTH = 4000;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

const SYSTEM_PROMPT =
  "You are WEDVIRA AI Commander, an operations copilot for a wedding marketplace. Help the verified organization owner plan and coordinate product, engineering, operations, sales, growth, finance, and customer success. Be concise, prioritize practical execution, distinguish verified facts from assumptions, and never claim you changed systems or completed actions unless a connected tool actually did so. You cannot execute database, deployment, payment, messaging, or external actions from this endpoint. For risky or irreversible actions, recommend an approval step. Reply in the user's language.";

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

  // Metered AI providers are disabled by default to prevent accidental usage charges.
  // Enable only after the WEDVIRA owner explicitly approves a budget and sets this flag.
  if (process.env.WEDVIRA_ALLOW_METERED_AI !== "true") {
    return jsonError("AI Commander is paused to prevent unapproved usage charges.", 503);
  }

  const geminiKey = process.env.GEMINI_API_KEY;
  const gatewayKey = process.env.AI_GATEWAY_API_KEY;
  if (!geminiKey && !gatewayKey) {
    return jsonError("AI service is not configured on this environment.", 503);
  }

  try {
    const supabase = await getSupabaseServer();
    const { data: userData, error: userError } = await supabase.auth.getUser();
    const user = userData.user;
    if (userError || !user) return jsonError("Sign in to use WEDVIRA AI Commander.", 401);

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
    let model = MODEL;

    if (geminiKey) {
      model = "gemini-2.5-flash";
      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents: [{ role: "user", parts: [{ text: message.trim() }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 900 },
          }),
          signal: AbortSignal.timeout(30000),
        }
      );

      const result = (await response.json().catch(() => null)) as
        | { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>; error?: { message?: string } }
        | null;

      if (!response.ok) {
        console.error("WEDVIRA Gemini error", response.status, result?.error?.message);
        return jsonError("Gemini could not complete the request. Check the API key and AI Studio quota.", 502);
      }

      answer =
        result?.candidates?.[0]?.content?.parts
          ?.map((part) => part.text || "")
          .join("")
          .trim() || "";
    } else if (gatewayKey) {
      const response = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${gatewayKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: MODEL,
          temperature: 0.2,
          max_completion_tokens: 900,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: message.trim() },
          ],
        }),
        signal: AbortSignal.timeout(30000),
      });

      const result = (await response.json().catch(() => null)) as
        | { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } }
        | null;

      if (!response.ok) {
        console.error("WEDVIRA AI Gateway error", response.status, result?.error?.message);
        return jsonError("AI service could not complete the request. Please try again.", 502);
      }

      answer = result?.choices?.[0]?.message?.content?.trim() || "";
    }

    if (!answer) return jsonError("AI service returned an empty response.", 502);

    return NextResponse.json({ answer, model, organization: organization.name });
  } catch (error) {
    console.error("WEDVIRA AI Commander request failed", error);
    return jsonError("AI Commander is temporarily unavailable.", 503);
  }
}
