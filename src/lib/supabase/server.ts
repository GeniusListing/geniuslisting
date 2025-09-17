// src/lib/supabase/server.ts
import { cookies } from "next/headers";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

/**
 * Create a Supabase server client. Set readOnly=true in places
 * that aren't allowed to write cookies (layouts/pages).
 */
export async function supabaseServer(readOnly = false) {
  // Next.js 15: cookies() must be awaited in layouts/pages/route handlers
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          if (readOnly) return; // no-ops in layouts/pages
          cookieStore.set({ name, value, ...options });
        },
        remove(name: string, options: CookieOptions) {
          if (readOnly) return; // no-ops in layouts/pages
          cookieStore.set({ name, value: "", ...options, expires: new Date(0) });
        },
      },
    }
  );
}
