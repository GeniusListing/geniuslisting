"use client";

import React, { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { H1 } from "@/components/ui/Heading"; // Adjust the path as needed
import { Button } from "@/components/ui/Button";
import AppNav from "@/components/app-nav";
import { CopyDownload } from "@/components/utility/copydownload";
import { downloadZip, type BundleAsset } from "@/lib/downloadAll";
import { sanitizeFilename } from "@/lib/filenames";

type AiPayload = {
  listing_description: string;
  social_captions: string[];
  email: { subject: string; body: string };
};

type HistoryRow = {
  id: string;
  created_at: string;
  address: string | null;
  email_subject: string | null;
};

type Branding = {
  primary_color: string;
  secondary_color: string;
  font_family: string;
  logo_url?: string | null;
  headshot_url?: string | null;
};

const DEFAULT_BRANDING: Branding = {
  primary_color: "#1976d2" /* Genius Listing blue */,
  secondary_color: "#ffc107" /* Genius Listing gold */,
  font_family: "system-ui",
};

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function asEmailTxt(subject: string, body: string) {
  return `Subject: ${subject || ""}\n\n${body || ""}`;
}

const STYLES = [
  { id: "professional", label: "Professional (default)" },
  { id: "luxury", label: "Luxury Editorial" },
  { id: "playful", label: "Playful & Friendly" },
  { id: "social_punchy", label: "Social-Media Punchy" },
  { id: "investor", label: "Investor-Oriented" },
];

export default function Dashboard() {
  const supabase = supabaseBrowser;

  const [authChecking, setAuthChecking] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<AiPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [overFreeLimit, setOverFreeLimit] = useState(false);

  const [branding, setBranding] = useState<Branding>(DEFAULT_BRANDING);
  const [applyBrandTheme, setApplyBrandTheme] = useState(false);
  // Zip progress + include-brand-assets toggle
  const [includeBrandAssets, setIncludeBrandAssets] = useState(false);
  const [zipBusy, setZipBusy] = useState(false);
  const [zipPct, setZipPct] = useState(0);

  // ---------- Auth guard ----------
  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        window.location.href = "/login";
        return;
      }
      setUserEmail(data.user.email ?? null);
      setAuthChecking(false);
    })();
  }, [supabase]);

  // ---------- Branding ----------
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/branding", { cache: "no-store" });
        const txt = await res.text();
        const json = txt ? JSON.parse(txt) : null;
        if (json) setBranding({ ...DEFAULT_BRANDING, ...json });
      } catch {
        /* ignore */
      }
    })();
  }, []);

  // Only set CSS variables if brand theme is applied
  useEffect(() => {
    const root = document.documentElement;
    if (applyBrandTheme) {
      root.style.setProperty("--brand-primary", branding.primary_color);
      root.style.setProperty("--brand-secondary", branding.secondary_color);
      root.style.setProperty("--brand-font", branding.font_family);
    } else {
      root.style.setProperty("--brand-primary", DEFAULT_BRANDING.primary_color);
      root.style.setProperty(
        "--brand-secondary",
        DEFAULT_BRANDING.secondary_color
      );
      root.style.setProperty("--brand-font", DEFAULT_BRANDING.font_family);
    }
  }, [branding, applyBrandTheme]);

  // ---------- History ----------
  useEffect(() => {
    (async () => {
      setLoadingHistory(true);
      setHistoryError(null);
      try {
        const res = await fetch("/api/history", { method: "GET" });
        if (!res.ok) throw new Error(`History HTTP ${res.status}`);
        const json = await res.json();
        setHistory(Array.isArray(json) ? json : []);
        setOverFreeLimit((Array.isArray(json) ? json : []).length > 1);
      } catch (e: any) {
        setHistoryError(e?.message || "Failed to load history");
      } finally {
        setLoadingHistory(false);
      }
    })();
  }, []);

  // ---------- Actions ----------
  async function handleLogout() {
    await supabase.auth.signOut();
    window.location.href = "/login";
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setData(null);

    const form = e.currentTarget as HTMLFormElement & {
      mlsOrUrl: { value: string };
      style: { value: string };
    };

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: form.mlsOrUrl.value || "123 Main St",
          beds: 3,
          baths: 2,
          sqft: 1650,
          features: "updated kitchen, large yard",
          style: form.style.value || "professional",
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: AiPayload = await res.json();
      setData(json);

      // Refresh history
      try {
        const hRes = await fetch("/api/history");
        if (hRes.ok) {
          const hJson = await hRes.json();
          setHistory(Array.isArray(hJson) ? hJson : []);
          setOverFreeLimit((Array.isArray(hJson) ? hJson : []).length > 1);
        }
      } catch {
        /* ignore */
      }
    } catch (err: any) {
      setError(err.message || "Generation failed");
    } finally {
      setLoading(false);
    }
  }

  async function copy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setToast("Copied to clipboard");
      setTimeout(() => setCopied(null), 1200);
      setTimeout(() => setToast(null), 1400);
    } catch {
      setError("Copy failed. Try selecting the text manually.");
      setTimeout(() => setError(null), 1500);
    }
  }
  function handleDownload(filename: string, content: string) {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
  // tiny helper to guess an extension from a URL (best effort)
  function guessExt(url: string) {
    const m = url.toLowerCase().match(/\.(png|jpe?g|webp|gif|svg)(\?|#|$)/);
    return m ? `.${m[1]}` : ".png";
  }

  async function handleDownloadAllZip(
    payload: AiPayload,
    includeBrand: boolean
  ) {
    try {
      setZipBusy(true);
      setZipPct(0);
      setToast("Preparing… 0%");

      const address = (payload as any).address || "listing";
      const base = sanitizeFilename(address, "listing");

      // Build text assets
      const assets: BundleAsset[] = [
        {
          path: `${base}/texts/listing_description.txt`,
          content: payload.listing_description || "",
          kind: "text",
        },
        {
          path: `${base}/texts/captions.txt`,
          content: (payload.social_captions || []).join("\n\n"),
          kind: "text",
        },
        {
          path: `${base}/texts/email.txt`,
          content: `Subject: ${payload.email?.subject || ""}\n\n${
            payload.email?.body || ""
          }`,
          kind: "text",
        },
      ];

      if (includeBrand) {
        // Fetch current branding on demand
        try {
          const res = await fetch("/api/branding", { cache: "no-store" });
          if (res.ok) {
            const b = await res.json();
            if (b?.logo_url) {
              assets.push({
                path: `${base}/branding/logo${guessExt(b.logo_url)}`,
                content: b.logo_url,
                kind: "url",
              });
            }
            if (b?.headshot_url) {
              assets.push({
                path: `${base}/branding/headshot${guessExt(b.headshot_url)}`,
                content: b.headshot_url,
                kind: "url",
              });
            }
          }
        } catch {
          // non-fatal: continue without brand assets
        }
      }

      // Trigger zip download
      await downloadZip(assets, {
        zipName: `${base}_assets.zip`,
        manifest: {
          listingAddress: address,
          style: (payload as any).style || null,
          extra: {
            items: {
              listing_description: true,
              captions: (payload.social_captions || []).length,
              email: !!payload.email,
            },
          },
        },
        onProgress: (p) => {
          const pct = Math.max(0, Math.min(100, Math.round(p * 100)));
          setZipPct(pct);
          setToast(`Preparing… ${pct}%`);
        },
      });

      setToast("Download started");
      setTimeout(() => setToast(null), 1500);
    } catch {
      setToast("Export failed");
      setTimeout(() => setToast(null), 2000);
    } finally {
      setZipBusy(false);
    }
  }

  // ---------- Render ----------
  if (authChecking) {
    return (
      <main className="p-6 max-w-3xl">
        <div className="text-sm text-gray-500">Checking your session…</div>
      </main>
    );
  }

  // Helper for conditional brand styles
  const brandSectionStyle = applyBrandTheme
    ? {
        background: "#fff",
        fontFamily: "var(--brand-font)",
        borderColor: "var(--brand-primary)",
      }
    : { borderColor: DEFAULT_BRANDING.primary_color };

  const brandBannerStyle = applyBrandTheme
    ? { borderColor: "var(--brand-secondary)", color: "var(--brand-secondary)" }
    : {
        borderColor: DEFAULT_BRANDING.secondary_color,
        color: DEFAULT_BRANDING.secondary_color,
      };

  const brandButtonStyle = applyBrandTheme
    ? { backgroundColor: "var(--brand-secondary)" }
    : {};

  return (
    <main
      className="p-6 max-w-3xl"
      style={applyBrandTheme ? { fontFamily: "var(--brand-font)" } : undefined}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <H1>GeniusListing Dashboard</H1>
          {userEmail && (
            <div className="text-sm text-gray-500">
              Signed in as {userEmail}
            </div>
          )}
        </div>

        <div className="flex items-center gap-4">
          {/* Keep theme preview toggle on the right */}
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={applyBrandTheme}
              onChange={(e) => setApplyBrandTheme(e.target.checked)}
            />
            Preview brand theme
          </label>

          {/* Replace both buttons with AppNav */}
          <AppNav onSignOut={handleLogout} />
        </div>
      </div>

      {/* Free-tier banner */}
      {overFreeLimit && (
        <div className="mb-4 rounded border border-red-400 bg-red-50 text-red-700 p-3 text-sm font-semibold">
          You’ve used your free allotment. In the next phase, we’ll add a Pro
          plan for unlimited properties.
        </div>
      )}

      <p className="text-sm text-gray-500 mb-6">
        Paste a property reference and generate a marketing package.
      </p>

      {/* Form */}
      <form className="space-y-3 max-w-xl" onSubmit={onSubmit}>
        <input
          name="mlsOrUrl"
          placeholder="Address or MLS #"
          className="w-full border rounded px-3 py-2"
          style={brandSectionStyle}
        />

        <div className="flex items-center gap-3">
          <label className="text-sm text-gray-600 w-24" htmlFor="style">
            Style
          </label>
          <select
            id="style"
            name="style"
            className="border rounded px-3 py-2 flex-1"
            style={brandSectionStyle}
          >
            {STYLES.map((s) => (
              <option value={s.id} key={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <Button type="submit" disabled={loading}>
          {loading ? "Generating…" : "Generate Marketing Package"}
        </Button>

        {loading && (
          <div className="text-sm text-gray-500">Working on your package…</div>
        )}
      </form>

      {error && (
        <div className="mt-4 border border-red-300 bg-red-50 text-red-700 p-3 rounded">
          {error}
        </div>
      )}

      {/* Results */}
      {data ? (
        <div className="mt-6 space-y-6">
          {data && (
            <div className="mt-4 flex items-center justify-between">
              <label className="flex items-center gap-2 text-sm text-gray-600">
                <input
                  type="checkbox"
                  checked={includeBrandAssets}
                  onChange={(e) => setIncludeBrandAssets(e.target.checked)}
                />
                Include branding assets (logo, headshot)
              </label>

              <Button
                variant="secondary"
                onClick={() => handleDownloadAllZip(data, includeBrandAssets)}
                disabled={zipBusy}
                aria-busy={zipBusy}
              >
                {zipBusy ? `Preparing… ${zipPct}%` : "Download All (.zip)"}
              </Button>
            </div>
          )}

          {/* Listing Description */}
          <section className="border rounded p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Listing Description</h2>
              <CopyDownload
                copyKey="desc"
                content={data.listing_description}
                filename="listing_description.txt"
                onCopy={copy}
                onDownload={handleDownload}
              />
            </div>
            <p className="mt-2 whitespace-pre-wrap">
              {data.listing_description}
            </p>
          </section>

          {/* Social Captions */}
          <section className="border rounded p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Social Captions</h2>
              <CopyDownload
                copyKey="social_all"
                content={(data.social_captions || []).join("\n\n")}
                filename="captions.txt"
                onCopy={copy}
                onDownload={handleDownload}
                copyLabel={copied === "social_all" ? "Copied!" : "Copy All"}
              />
            </div>

            {data.social_captions?.length ? (
              <ul className="list-disc pl-5 space-y-2 mt-2">
                {data.social_captions.map((c, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="flex-1">{c}</span>
                    {/* Optionally keep per-item actions minimal or remove to reduce clutter */}
                    <CopyDownload
                      className="shrink-0"
                      copyKey={`social_${i}`}
                      content={c}
                      filename={`caption_${i + 1}.txt`}
                      onCopy={copy}
                      onDownload={handleDownload}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-sm text-gray-500 mt-2">No captions.</div>
            )}
          </section>

          {/* Email */}
          <section className="border rounded p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Email Draft</h2>
              <CopyDownload
                copyKey="email_all"
                content={`Subject: ${data.email?.subject}\n\n${data.email?.body}`}
                filename="email_draft.txt"
                onCopy={copy}
                onDownload={handleDownload}
                copyLabel={copied === "email_all" ? "Copied!" : "Copy All"}
              />
            </div>

            <div className="mt-2">
              <div className="flex items-center justify-between">
                <div className="font-medium">Subject</div>
                <CopyDownload
                  copyKey="email_subject"
                  content={data.email?.subject || ""}
                  filename="email_subject.txt"
                  onCopy={copy}
                  onDownload={handleDownload}
                />
              </div>
              <div className="text-gray-800 mt-1">{data.email?.subject}</div>
            </div>

            <div className="mt-3">
              <div className="flex items-center justify-between">
                <div className="font-medium">Body</div>
                <CopyDownload
                  copyKey="email_body"
                  content={data.email?.body || ""}
                  filename="email_body.txt"
                  onCopy={copy}
                  onDownload={handleDownload}
                />
              </div>
              <div className="whitespace-pre-wrap mt-1">{data.email?.body}</div>
            </div>
          </section>
        </div>
      ) : (
        !loading && (
          <div className="mt-6 text-sm text-gray-500">
            No content yet — generate your first package above.
          </div>
        )
      )}

      {/* Recent Generations */}
      <section className="mt-8 border rounded p-4" style={brandSectionStyle}>
        <h2 className="font-semibold mb-3">Recent Generations</h2>
        {loadingHistory ? (
          <div className="text-sm text-gray-500">Loading…</div>
        ) : historyError ? (
          <div className="text-sm text-red-600">{historyError}</div>
        ) : history.length === 0 ? (
          <div className="text-sm text-gray-500">
            No generations yet — try creating one above!
          </div>
        ) : (
          <ul className="space-y-2">
            {history.map((h) => (
              <li
                key={h.id}
                className="text-sm flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="font-medium truncate">
                    {h.address || "(no address)"}
                  </div>
                  <div className="text-gray-500">
                    {new Date(h.created_at).toLocaleString()}
                  </div>
                </div>
                <div className="text-gray-700 truncate max-w-md">
                  {h.email_subject}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Tiny toast */}
      {toast && (
        <div className="fixed right-4 bottom-4 bg-black text-white text-sm px-3 py-2 rounded">
          {toast}
        </div>
      )}
      <div className="mt-4 p-3 text-white bg-[var(--brand-primary)] rounded">
        Tailwind works (arbitrary var color)
      </div>
      <div className="mt-2 p-3 text-white bg-brand rounded">
        Tailwind + config works (named color)
      </div>
    </main>
  );
}
