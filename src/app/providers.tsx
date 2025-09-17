"use client";

import React, { useEffect } from "react";
import { supabaseBrowser } from "../lib/supabase/browser"; // relative path is safest
import BrandingProvider from "../branding/BrandingProvider";

export default function Providers({ children }: { children: React.ReactNode }) {
  // 🔄 Keep cookies in sync globally (refresh + sign out)
  useEffect(() => {
    const { data: sub } = supabaseBrowser.auth.onAuthStateChange(
      (event, session) => {
        if (event === "TOKEN_REFRESHED" || event === "SIGNED_OUT") {
          fetch("/api/auth/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              event,
              session: session
                ? {
                    access_token: session.access_token,
                    refresh_token: session.refresh_token,
                  }
                : undefined,
            }),
          }).catch(() => {});
        }
      }
    );

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  // 🔗 Wrap with BrandingProvider so CSS vars apply everywhere
  return <BrandingProvider>{children}</BrandingProvider>;
}
