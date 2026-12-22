import "jsr:@supabase/functions-js/edge-runtime.d.ts";

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
type Provider = "openrouter" | "gemini" | "groq" | "cloudflare";
type NormalizedResult = {
  id: string;
  object: "chat.completion";
  created: number;
  model: string;
  provider: Provider;
  choices: Array<{ index: number; message: { role: "assistant"; content: string }; finish_reason: string }>;
};

const allowedOrigins = new Set([
  "https://www.wedvira.com",
  "https://wedvira.com",
  "https://app.wedvira.com",
]);
const baseHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const allowedRoles = new Set(["system", "user", "assistant"]);
const providerNames = new Set<Provider>(["openrouter", "gemini", "groq", "cloudflare"]);

function normalizeText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) return value.map((part) => {
    if (typeof part === "string") return part;
    if (part && typeof part === "object" && "text" in part) return String((part as { text?: unknown }).text ?? "");
    return "";
  }).join("").trim();
  return "";
}

function getConfiguredProviders(): Provider[] {
  const raw = Deno.env.get("WEDVIRA_AI_PROVIDER_ORDER") ?? "openrouter,gemini,groq,cloudflare";
  const requested = raw.split(",").map((item) => item.trim().toLowerCase()).filter((item): item is Provider =>
    providerNames.has(item as Provider)
  );
  const unique = [...new Set(requested)];
  return unique.length ? unique : ["openrouter", "gemini", "groq", "cloudflare"];
}

function isConfigured(provider: Provider): boolean {
  if (provider === "openrouter") return Boolean(Deno.env.get("OPENROUTER_API_KEY"));
  if (provider === "gemini") return Boolean(Deno.env.get("GEMINI_API_KEY"));
  if (provider === "groq") return Boolean(Deno.env.get("GROQ_API_KEY"));
  return Boolean(Deno.env.get("CLOUDFLARE_ACCOUNT_ID") && Deno.env.get("CLOUDFLARE_API_TOKEN"));
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  return await response.json().catch(() => ({})) as Record<string, unknown>;
}

async function callOpenAICompatible(
  provider: Provider,
  endpoint: string,
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  maxTokens: number,
  extraHeaders: Record<string, string> = {},
): Promise<NormalizedResult> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json", ...extraHeaders },
    body: JSON.stringify({ model, messages, max_tokens: maxTokens, stream: false, temperature: 0.2 }),
    signal: AbortSignal.timeout(25000),
  });
  const payload = await readJson(response);
  if (!response.ok) throw new Error(`${provider} returned HTTP ${response.status}`);
  const choices = payload.choices as Array<{ message?: { content?: unknown }; finish_reason?: string }> | undefined;
  const answer = normalizeText(choices?.[0]?.message?.content);
  if (!answer) throw new Error(`${provider} returned an empty response`);
  return {
    id: String(payload.id ?? crypto.randomUUID()),
    object: "chat.completion",
    created: Number(payload.created ?? Math.floor(Date.now() / 1000)),
    model: String(payload.model ?? model),
    provider,
    choices: [{ index: 0, message: { role: "assistant", content: answer }, finish_reason: String(choices?.[0]?.finish_reason ?? "stop") }],
  };
}

async function callGemini(messages: ChatMessage[], maxTokens: number): Promise<NormalizedResult> {
  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) throw new Error("gemini is not configured");
  const model = Deno.env.get("WEDVIRA_GEMINI_MODEL") ?? "gemini-2.5-flash";
  const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n");
  const contents = messages.filter((m) => m.role !== "system").map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
      contents,
      generationConfig: { temperature: 0.2, maxOutputTokens: maxTokens },
    }),
    signal: AbortSignal.timeout(25000),
  });
  const payload = await readJson(response);
  if (!response.ok) throw new Error(`gemini returned HTTP ${response.status}`);
  const candidates = payload.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined;
  const answer = normalizeText(candidates?.[0]?.content?.parts?.map((part) => part.text ?? ""));
  if (!answer) throw new Error("gemini returned an empty response");
  return {
    id: crypto.randomUUID(), object: "chat.completion", created: Math.floor(Date.now() / 1000), model, provider: "gemini",
    choices: [{ index: 0, message: { role: "assistant", content: answer }, finish_reason: "stop" }],
  };
}

async function callProvider(provider: Provider, messages: ChatMessage[], maxTokens: number): Promise<NormalizedResult> {
  if (provider === "openrouter") {
    const key = Deno.env.get("OPENROUTER_API_KEY");
    if (!key) throw new Error("openrouter is not configured");
    return await callOpenAICompatible(
      provider,
      "https://openrouter.ai/api/v1/chat/completions",
      key,
      Deno.env.get("WEDVIRA_OPENROUTER_MODEL") ?? "openrouter/free",
      messages,
      maxTokens,
      { "HTTP-Referer": "https://www.wedvira.com", "X-Title": "WEDVIRA AI Command Center" },
    );
  }
  if (provider === "gemini") return await callGemini(messages, maxTokens);
  if (provider === "groq") {
    const key = Deno.env.get("GROQ_API_KEY");
    if (!key) throw new Error("groq is not configured");
    return await callOpenAICompatible(
      provider, "https://api.groq.com/openai/v1/chat/completions", key,
      Deno.env.get("WEDVIRA_GROQ_MODEL") ?? "llama-3.3-70b-versatile", messages, maxTokens,
    );
  }
  const account = Deno.env.get("CLOUDFLARE_ACCOUNT_ID");
  const token = Deno.env.get("CLOUDFLARE_API_TOKEN");
  if (!account || !token) throw new Error("cloudflare is not configured");
  const model = Deno.env.get("WEDVIRA_CLOUDFLARE_MODEL") ?? "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/ai/run/${encodeURIComponent(model)}`, {
    method: "POST",
    headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messages, max_tokens: maxTokens, temperature: 0.2 }),
    signal: AbortSignal.timeout(25000),
  });
  const payload = await readJson(response);
  if (!response.ok || payload.success === false) throw new Error(`cloudflare returned HTTP ${response.status}`);
  const result = payload.result as { response?: unknown; output_text?: unknown } | undefined;
  const answer = normalizeText(result?.response ?? result?.output_text);
  if (!answer) throw new Error("cloudflare returned an empty response");
  return {
    id: crypto.randomUUID(), object: "chat.completion", created: Math.floor(Date.now() / 1000), model, provider: "cloudflare",
    choices: [{ index: 0, message: { role: "assistant", content: answer }, finish_reason: "stop" }],
  };
}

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

  let body: { messages?: ChatMessage[]; max_tokens?: number; provider?: string };
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
  if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 12) {
    return json({ error: "messages must contain 1 to 12 items" }, 400);
  }
  for (const message of body.messages) {
    if (!message || !allowedRoles.has(message.role) || typeof message.content !== "string" || message.content.length > 12000) {
      return json({ error: "Invalid message format or message too long" }, 400);
    }
  }
  if (body.provider && !providerNames.has(body.provider as Provider)) return json({ error: "Unsupported provider" }, 400);

  const requested = Number(body.max_tokens) || 1200;
  const maxTokens = Math.min(Math.max(requested, 1200), 2000);
  const order = getConfiguredProviders();
  const providers = body.provider
    ? [body.provider as Provider, ...order.filter((item) => item !== body.provider)]
    : order;
  const configured = providers.filter(isConfigured);
  if (!configured.length) return json({ error: "No AI providers are configured on the server." }, 503);

  const failures: string[] = [];
  for (const provider of configured) {
    try {
      const result = await callProvider(provider, body.messages, maxTokens);
      return json({ ...result, fallback_used: failures.length > 0, attempted_providers: [...failures.map((item) => item.split(":")[0]), provider] });
    } catch (error) {
      // Log provider name and failure category only. Never log credentials or upstream response bodies.
      const reason = error instanceof Error ? error.message : "request failed";
      failures.push(`${provider}:${reason}`);
      console.warn("WEDVIRA AI provider failed; trying next configured provider", { provider });
    }
  }
  return json({
    error: "All configured AI providers are temporarily unavailable.",
    attempted_providers: failures.map((item) => item.split(":")[0]),
  }, 502);
});
