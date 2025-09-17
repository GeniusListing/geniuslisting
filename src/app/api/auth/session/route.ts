// src/app/api/auth/session/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

async function makeSupabaseServer() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get: (name: string) => cookieStore.get(name)?.value,
        set(name: string, value: string, options: CookieOptions) {
          cookieStore.set({ name, value, ...options });
        },
        remove(name: string, options: CookieOptions) {
          cookieStore.set({ name, value: "", ...options, expires: new Date(0) });
        },
      },
    }
  );
}

type SessionLike = { access_token: string; refresh_token: string };

export async function GET() {
  return NextResponse.json({ ok: true, route: "/api/auth/session" });
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const event = body?.event as
      | "INITIAL_SESSION"
      | "SIGNED_IN"
      | "TOKEN_REFRESHED"
      | "SIGNED_OUT"
      | undefined;

    const supabase = await makeSupabaseServer();

    if (event === "SIGNED_OUT") {
      await supabase.auth.signOut();
      return NextResponse.json({ ok: true, eventHandled: "SIGNED_OUT" });
    }

    if (body?.session?.access_token && body?.session?.refresh_token) {
      await supabase.auth.setSession(body.session as SessionLike);
      return NextResponse.json({ ok: true, eventHandled: event ?? null, via: "session" });
    }

    if (body?.access_token && body?.refresh_token) {
      await supabase.auth.setSession({
        access_token: body.access_token,
        refresh_token: body.refresh_token,
      } as SessionLike);
      return NextResponse.json({ ok: true, eventHandled: event ?? null, via: "tokens" });
    }

    return NextResponse.json(
      { ok: false, reason: "missing session or tokens" },
      { status: 400 }
    );
  } catch (err: any) {
    console.error("[/api/auth/session] ERROR:", err?.message || err);
    return NextResponse.json(
      { ok: false, error: String(err?.message || err) },
      { status: 500 }
    );
  }
}
