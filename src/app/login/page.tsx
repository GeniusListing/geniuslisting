"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Auth } from "@supabase/auth-ui-react";
import { ThemeSupa } from "@supabase/auth-ui-shared";
import { supabaseBrowser } from "@/lib/supabase/browser";

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export default function LoginPage() {
  const router = useRouter();
  const supabase = supabaseBrowser; // ✅ instance, not a function

  useEffect(() => {
    // After sign-in, 1) sync server cookies, 2) verify, 3) navigate
    const { data: sub } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === "SIGNED_IN" && session) {
          try {
            // Step 1: ask server to set sb-* cookies
            const res = await fetch("/api/auth/session", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                event,
                session: {
                  access_token: session.access_token,
                  refresh_token: session.refresh_token,
                },
              }),
            });

            // Step 2: light verification (server can read cookies)
            let ok = res.ok;
            if (ok) {
              const h = await fetch("/api/history", { method: "GET" }).catch(
                () => null
              );
              ok = !!h?.ok;
            }

            // Step 3: navigate; hard nav so server sees fresh cookies
            if (ok) window.location.assign("/dashboard");
            else window.location.assign("/dashboard");
          } catch {
            window.location.assign("/dashboard");
          }
        }
      }
    );

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [router, supabase]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <h1 className="text-xl font-semibold mb-4">Sign in to GeniusListing</h1>
        <Auth
          supabaseClient={supabase}
          appearance={{ theme: ThemeSupa }}
          redirectTo={`${appUrl}/auth/callback`}
        />
      </div>
    </div>
  );
}
