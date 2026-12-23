import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";

type CookieUpdate = { name: string; value: string; options?: any };

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const requestedNext = url.searchParams.get("next") ?? "/my-weddings";
  let next = "/my-weddings";
  if (requestedNext.startsWith("/") && !requestedNext.startsWith("//") && !requestedNext.includes(String.fromCharCode(92))) {
    try {
      const candidate = new URL(requestedNext, url.origin);
      if (candidate.origin === url.origin) next = `${candidate.pathname}${candidate.search}${candidate.hash}`;
    } catch {
      // Keep the safe default for malformed redirect targets.
    }
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    const target = new URL("/login", url.origin);
    target.searchParams.set("error", "auth_config");
    return NextResponse.redirect(target);
  }

  // Collect every cookie mutation from the Supabase exchange and apply them
  // directly to the final redirect. Replacing an intermediate NextResponse
  // can otherwise discard earlier/chunked auth cookie updates.
  const cookieUpdates: CookieUpdate[] = [];
  const supabase = createServerClient(
    supabaseUrl,
    supabaseKey,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (values: CookieUpdate[]) => {
          values.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            cookieUpdates.push({ name, value, options });
          });
        },
      },
    }
  );

  let authError: { message: string } | null = null;
  if (code) {
    const result = await supabase.auth.exchangeCodeForSession(code);
    authError = result.error;
  } else if (tokenHash && type) {
    const result = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    authError = result.error;
  } else {
    authError = { message: "The sign-in link is incomplete or expired." };
  }

  if (authError) {
    const target = new URL("/login", url.origin);
    target.searchParams.set("error", "auth_callback");
    target.searchParams.set("reason", authError.message.slice(0, 160));
    const redirect = NextResponse.redirect(target);
    cookieUpdates.forEach(({ name, value, options }) => redirect.cookies.set(name, value, options));
    redirect.headers.set("Cache-Control", "private, no-store");
    return redirect;
  }

  const redirect = NextResponse.redirect(new URL(next, url.origin));
  cookieUpdates.forEach(({ name, value, options }) => redirect.cookies.set(name, value, options));
  redirect.headers.set("Cache-Control", "private, no-store");
  return redirect;
}
