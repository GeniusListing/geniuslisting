// src/branding/BrandingProvider.tsx
"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { bestTextColor } from "@/lib/colorUtils";

type Branding = {
  primary_color?: string | null;
  secondary_color?: string | null;
  font_family?: string | null;
  logo_url?: string | null;
  headshot_url?: string | null;
};

const BrandingContext = createContext<{ branding: Branding | null }>({
  branding: null,
});

function BrandingProvider({ children }: { children: React.ReactNode }) {
  const supabase = supabaseBrowser;
  const [branding, setBranding] = useState<Branding | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || !mounted) return;

      const { data, error } = await supabase
        .from("agent_branding")
        .select(
          "primary_color, secondary_color, font_family, logo_url, headshot_url"
        )
        .eq("user_id", user.id)
        .single();

      if (!error && mounted) setBranding(data ?? {});
    })();
    return () => {
      mounted = false;
    };
  }, [supabase]);

  useEffect(() => {
    const root = document.documentElement;
    if (!branding) return;

    if (branding.primary_color)
      root.style.setProperty("--brand-primary", branding.primary_color);
    if (branding.secondary_color)
      root.style.setProperty("--brand-secondary", branding.secondary_color);
    if (branding.font_family)
      root.style.setProperty("--brand-font", branding.font_family);

    const p = (branding.primary_color || "").trim();
    if (p.startsWith("#"))
      root.style.setProperty(
        "--brand-text",
        bestTextColor(p) === "white" ? "#fff" : "#000"
      );

    const s = (branding.secondary_color || "").trim();
    if (s.startsWith("#"))
      root.style.setProperty(
        "--brand2-text",
        bestTextColor(s) === "white" ? "#fff" : "#000"
      );
  }, [branding]);

  const value = useMemo(() => ({ branding }), [branding]);
  return (
    <BrandingContext.Provider value={value}>
      {children}
    </BrandingContext.Provider>
  );
}

export default BrandingProvider;
export const useBranding = () => useContext(BrandingContext);
