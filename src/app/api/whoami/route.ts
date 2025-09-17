import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

export async function GET() {
  const cookieStore = await cookies();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get: (name: string) => cookieStore.get(name)?.value,
        set(_name: string, _value: string, _options: CookieOptions) {
          /* no-op in API route */
        },
        remove(_name: string, _options: CookieOptions) {
          /* no-op in API route */
        },
      },
    }
  );

  const { data, error } = await supabase.auth.getUser();

  return NextResponse.json({
    user: data.user ?? null,
    error: error?.message ?? null,
  });
}
