import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const allowedOrigins = new Set(["https://www.wedvira.com", "https://wedvira.com"]);
const baseHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  const corsOrigin = allowedOrigins.has(origin) ? origin : "https://www.wedvira.com";
  const headers = { ...baseHeaders, "Access-Control-Allow-Origin": corsOrigin };

  if (req.method === "OPTIONS") return new Response("ok", { headers });
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
    status, headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (origin && !allowedOrigins.has(origin)) return json({ error: "Origin not allowed" }, 403);

  const apiKey = Deno.env.get("OPENROUTER_API_KEY");
  if (!apiKey) return json({ error: "AI gateway is not configured. Check the OPENROUTER_API_KEY secret." }, 503);

  let body: { messages?: Array<{ role: string; content: string }>; max_tokens?: number };
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }

  if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 12) {
    return json({ error: "messages must contain 1 to 12 items" }, 400);
  }
  const allowedRoles = new Set(["system", "user", "assistant"]);
  for (const message of body.messages) {
    if (!message || !allowedRoles.has(message.role) || typeof message.content !== "string" || message.content.length > 12000) {
      return json({ error: "Invalid message format or message too long" }, 400);
    }
  }

  // Keep a sufficient output budget even if the caller accidentally sends 100 tokens.
  const requested = Number(body.max_tokens) || 1200;
  const max_tokens = Math.min(Math.max(requested, 1200), 2000);

  try {
    const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://www.wedvira.com",
        "X-Title": "WEDVIRA AI Command Center",
      },
      body: JSON.stringify({
        model: "openrouter/free",
        messages: body.messages,
        max_tokens,
        stream: false,
        reasoning: { effort: "low" },
      }),
    });
    const result = await upstream.json();
    if (!upstream.ok) return json({ error: "Free AI provider returned an error", provider_status: upstream.status, details: result }, upstream.status);
    const content = result?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      return json({ error: "The selected free model did not return a text reply. Please retry; the free model pool may have changed.", provider: result?.provider ?? null }, 502);
    }
    return json(result, 200);
  } catch {
    return json({ error: "AI provider temporarily unavailable" }, 502);
  }
});
