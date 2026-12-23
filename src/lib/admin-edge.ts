type AdminMethod = "GET" | "POST" | "PATCH";
type AdminOptions = {
  method?: AdminMethod;
  query?: Record<string, string>;
  body?: unknown;
};

export async function invokeAdminFunction<T = Record<string, unknown>>(
  slug: string,
  options: AdminOptions = {},
): Promise<{ data: T | null; error: Error | null }> {
  try {
    const response = await fetch("/api/admin/edge-function", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({
        slug,
        method: options.method ?? "GET",
        query: options.query,
        body: options.body,
      }),
    });
    const data = await response.json().catch(() => null) as T | null;
    if (!response.ok) {
      const message = data && typeof data === "object" && "error" in data && typeof data.error === "string"
        ? data.error
        : `Admin service returned HTTP ${response.status}.`;
      return { data, error: new Error(message) };
    }
    return { data, error: null };
  } catch (cause) {
    return {
      data: null,
      error: cause instanceof Error ? cause : new Error("Unable to reach the WEDVIRA admin service."),
    };
  }
}
