// src/app/dashboard/layout.tsx
import { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

async function getUserOnServer() {
  // Next 15: await cookies()
  const cookieStore = await cookies();

  // Build a read-only cookie adapter (required for SSR auth.getUser())
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        // Writing cookies inside a layout is not allowed → no-ops
        set(_name: string, _value: string, _options: CookieOptions) {},
        remove(_name: string, _options: CookieOptions) {},
      },
    }
  );

  const { data, error } = await supabase.auth.getUser();
  if (error) {
    // optional: console.error("[dashboard/layout] getUser error:", error.message);
    return null;
  }
  return data.user ?? null;
}

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getUserOnServer();
  if (!user) redirect("/login");
  return <>{children}</>;
}
