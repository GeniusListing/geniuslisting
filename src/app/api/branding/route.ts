// src/app/api/branding/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

// IMPORTANT: There must be NO default export in this file.
// Only named exports like GET/PUT are allowed in App Router route handlers.

async function makeSupabaseServer() {
  // Next 15: cookies() must be awaited
  const cookieStore = await cookies();

  // Build a cookie adapter that EXACTLY matches what @supabase/ssr expects
  const cookieAdapter = {
    get(name: string): string | undefined {
      return cookieStore.get(name)?.value;
    },
    set(name: string, value: string, options: CookieOptions): void {
      cookieStore.set({ name, value, ...options });
    },
    remove(name: string, options: CookieOptions): void {
      cookieStore.set({ name, value: "", ...options, expires: new Date(0) });
    },
  } satisfies {
    get(name: string): string | undefined;
    set(name: string, value: string, options: CookieOptions): void;
    remove(name: string, options: CookieOptions): void;
  };

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: cookieAdapter }
  );
}

export async function GET() {
  try {
    const supabase = await makeSupabaseServer();
    const { data: { user } } = await supabase.auth.getUser();

    // Always return JSON
    if (!user) return NextResponse.json(null, { status: 200 });

    const { data, error } = await supabase
      .from("agent_branding")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      console.error("[/api/branding GET]", error.message);
      return NextResponse.json(null, { status: 200 });
    }

    return NextResponse.json(data ?? null, { status: 200 });
  } catch (e: any) {
    console.error("[/api/branding GET]", e?.message || e);
    return NextResponse.json(null, { status: 200 });
  }
}

export async function PUT(req: Request) {
  try {
    const supabase = await makeSupabaseServer();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const patch = {
      user_id: user.id,
      logo_url: body.logo_url ?? null,
      headshot_url: body.headshot_url ?? null,
      primary_color: body.primary_color ?? "#111827",
      secondary_color: body.secondary_color ?? "#2563eb",
      font_family: body.font_family ?? "system-ui",
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("agent_branding")
      .upsert(patch, { onConflict: "user_id" })
      .select()
      .maybeSingle();

    if (error) {
      console.error("[/api/branding PUT]", error.message);
      return NextResponse.json({ error: "Save failed" }, { status: 400 });
    }

    return NextResponse.json(data, { status: 200 });
  } catch (e: any) {
    console.error("[/api/branding PUT]", e?.message || e);
    return NextResponse.json({ error: "Save failed" }, { status: 400 });
  }
}
