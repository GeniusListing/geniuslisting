"use client";

import { useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { Button } from "@/components/ui/Button";
import AppNav from "@/components/app-nav";

type Branding = {
  logo_url: string | null;
  headshot_url: string | null;
  primary_color: string;
  secondary_color: string;
  font_family: string;
};

const DEFAULTS: Branding = {
  logo_url: null,
  headshot_url: null,
  primary_color: "#1976d2" /* Genius Listing blue */,
  secondary_color: "#ffc107" /* Genius Listing gold */,
  font_family: "system-ui",
};

export default function BrandingPage() {
  const supabase = supabaseBrowser;

  // brand state
  const [brand, setBrand] = useState<Branding>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // previews
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [headshotPreview, setHeadshotPreview] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);

  // auth/session
  const [userId, setUserId] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const [logoName, setLogoName] = useState<string>("");
  const headshotInputRef = useRef<HTMLInputElement | null>(null);
  const [headshotName, setHeadshotName] = useState<string>("");

  function openLogoPicker() {
    logoInputRef.current?.click();
  }
  function openHeadshotPicker() {
    headshotInputRef.current?.click();
  }
  async function onLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setLogoName(f.name);
    await onFileChange(e, "logo_url"); // reuses your uploader
  }

  async function deleteLogo() {
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user?.id;
    if (!uid) {
      setToast("Not signed in");
      setTimeout(() => setToast(null), 1200);
      return;
    }
    const exts = ["png", "jpg", "jpeg", "webp", "svg"];
    const toRemove = exts.map((ext) => `${uid}/logo.${ext}`);

    const { error } = await supabase.storage.from("branding").remove(toRemove);
    if (error) {
      console.error("[branding logo delete error]", error);
      setToast("Delete failed");
      setTimeout(() => setToast(null), 1200);
      return;
    }

    setBrand((b) => ({ ...b, logo_url: null }));
    setLogoPreview(null);
    setLogoName("");
    setToast("Logo removed");
    setTimeout(() => setToast(null), 1200);
  }

  async function onHeadshotChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setHeadshotName(f.name);
    await onFileChange(e, "headshot_url");
  }
  async function deleteHeadshot() {
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user?.id;
    if (!uid) {
      setToast("Not signed in");
      setTimeout(() => setToast(null), 1200);
      return;
    }

    // remove common extensions just in case
    const exts = ["png", "jpg", "jpeg", "webp", "svg"];
    const toRemove = exts.map((ext) => `${uid}/headshot.${ext}`);

    const { error } = await supabase.storage.from("branding").remove(toRemove);
    if (error) {
      console.error("[branding headshot delete error]", error);
      setToast("Delete failed");
      setTimeout(() => setToast(null), 1200);
      return;
    }

    setBrand((b) => ({ ...b, headshot_url: null }));
    setHeadshotPreview(null);
    setHeadshotName("");
    setToast("Headshot removed");
    setTimeout(() => setToast(null), 1200);
  }

  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/login";
  };

  // 1) Resolve user once on mount (client guard)
  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      const uid = data.user?.id ?? null;
      setUserId(uid);
      setAuthReady(true);
      if (!uid && typeof window !== "undefined") {
        window.location.href = "/login";
      }
    });
    return () => {
      active = false;
    };
  }, [supabase]);

  // 2) Load current branding (safe JSON)
  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/branding", { cache: "no-store" });
        const text = await res.text();
        let json: any = null;
        if (text && text.trim()) {
          try {
            json = JSON.parse(text);
          } catch {
            /* ignore parse error */
          }
        }
        if (res.ok && (json === null || typeof json === "object")) {
          if (json) setBrand((b) => ({ ...b, ...json }));
        } else {
          console.error("GET /api/branding not ok:", res.status);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // 3) Apply CSS vars to this page for a quick branded feel
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--brand-primary", brand.primary_color);
    root.style.setProperty("--brand-secondary", brand.secondary_color);
    root.style.setProperty("--brand-font", brand.font_family);
  }, [brand]);

  // 4) Upload helper (uses resolved userId; local preview then public URL)
  async function uploadToBranding(
    file: File,
    key: "logo" | "headshot"
  ): Promise<string | null> {
    setUploading(true);
    try {
      if (!userId) {
        setToast("Not signed in");
        console.warn("[branding upload] no userId");
        return null;
      }

      // instant local preview
      const localPreview = URL.createObjectURL(file);
      if (key === "logo") setLogoPreview(localPreview);
      else setHeadshotPreview(localPreview);

      const ext = (file.name.split(".").pop() || "png").toLowerCase();
      const path = `${userId}/${key}.${ext}`;

      console.log("[branding upload] start", { userId, path, file });

      const { data: upData, error: upErr } = await supabase.storage
        .from("branding")
        .upload(path, file, { upsert: true, cacheControl: "3600" });

      if (upErr) {
        console.error("[branding upload error]", upErr);
        setToast(`Upload failed: ${upErr.message}`);
        return null;
      }

      console.log("[branding upload ok]", { upData });

      const { data } = supabase.storage.from("branding").getPublicUrl(path);
      const publicUrl = data?.publicUrl
        ? `${data.publicUrl}?t=${Date.now()}`
        : null;

      if (publicUrl) {
        if (key === "logo") setLogoPreview(publicUrl);
        else setHeadshotPreview(publicUrl);
      } else {
        console.warn("[branding publicUrl missing]", { path, data });
      }

      console.log("[branding publicUrl]", publicUrl);

      return publicUrl;
    } finally {
      setUploading(false); // <-- End uploading
    }
  }

  async function onFileChange(
    e: React.ChangeEvent<HTMLInputElement>,
    dest: "logo_url" | "headshot_url"
  ) {
    const f = e.target.files?.[0];
    if (!f) return;
    const url = await uploadToBranding(
      f,
      dest === "logo_url" ? "logo" : "headshot"
    );
    if (url) setBrand((b) => ({ ...b, [dest]: url }));
  }

  // 5) Save branding to DB via API
  async function save() {
    setSaving(true);
    try {
      const res = await fetch("/api/branding", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(brand),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setToast("Branding saved");
    } catch (e: any) {
      setToast(`Save failed: ${e?.message || "Unknown error"}`);
    } finally {
      setSaving(false);
      setTimeout(() => setToast(null), 1400);
    }
  }

  // 6) Debug: list files under this userId (optional)
  async function debugList() {
    if (!userId) {
      console.log("No user");
      return;
    }
    const { data, error } = await supabase.storage
      .from("branding")
      .list(userId, {
        limit: 100,
      });
    console.log("[branding list]", { userId, data, error });
  }

  async function deleteFromBranding(key: "logo" | "headshot") {
    if (!userId) {
      setToast("Not signed in");
      return;
    }

    // 1) Try to get exact key from the saved URL (best case)
    const urlFromState = key === "logo" ? brand.logo_url : brand.headshot_url;
    const keysToDelete: string[] = [];

    if (urlFromState) {
      try {
        const u = new URL(urlFromState);
        // Supabase public path pattern:
        // /storage/v1/object/public/branding/<uid>/<filename>
        const path = u.pathname;
        const marker = "/storage/v1/object/public/branding/";
        const idx = path.indexOf(marker);
        if (idx !== -1) {
          // Extract the object key AFTER the marker
          const objectKey = decodeURIComponent(path.slice(idx + marker.length));
          if (objectKey && objectKey.startsWith(userId + "/")) {
            keysToDelete.push(objectKey);
          }
        }
      } catch {
        // non-URL or blob URL; ignore and fallback to list
      }
    }

    // 2) If we still don't have a key, list the user's folder and match by prefix
    if (keysToDelete.length === 0) {
      const { data: list, error: listErr } = await supabase.storage
        .from("branding")
        .list(userId || undefined, { limit: 100 });

      if (listErr) {
        console.error("[branding delete list error]", listErr);
        setToast(`Delete failed: ${listErr.message}`);
        return;
      }

      // Find any files named like "logo.*" or "headshot.*"
      const prefix = key === "logo" ? "logo." : "headshot.";
      for (const item of list || []) {
        if (item.name?.startsWith(prefix)) {
          keysToDelete.push(`${userId}/${item.name}`);
        }
      }
    }

    if (keysToDelete.length === 0) {
      setToast("No matching file to delete.");
      return;
    }

    // 3) Remove using correct signature: string[]
    const { data: delRes, error: delErr } = await supabase.storage
      .from("branding")
      .remove(keysToDelete);

    if (delErr) {
      console.error("[branding delete error]", delErr);
      setToast(`Delete failed: ${delErr.message}`);
      return;
    }

    // Clear previews + state; require Save to persist nulls
    if (key === "logo") setLogoPreview(null);
    else setHeadshotPreview(null);

    setBrand((b) => ({
      ...b,
      [key === "logo" ? "logo_url" : "headshot_url"]: null,
    }));

    setToast(
      `${key === "logo" ? "Logo" : "Headshot"} deleted (remember to Save)`
    );
  }

  // ---------- Render ----------
  if (!authReady || loading) {
    return (
      <main className="p-6 max-w-3xl">
        <div className="text-sm text-gray-500">Loading branding…</div>
      </main>
    );
  }

  if (!userId) return null; // redirected already

  return (
    <main
      className="p-6 max-w-3xl space-y-6"
      style={{ fontFamily: "var(--brand-font)" }}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-2xl font-semibold">Branding Settings</h1>
        <AppNav onSignOut={handleLogout} />
      </div>

      {/* Logo */}
      <section
        className="border rounded p-4 space-y-3"
        style={{ borderColor: "var(--brand-primary)" }}
      >
        <div className="flex items-center justify-between">
          <div className="font-medium">Logo</div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            {brand.logo_url || logoPreview ? (
              <>
                <Button
                  variant="secondary"
                  type="button"
                  onClick={openLogoPicker}
                >
                  Replace
                </Button>
                <Button variant="neutral" type="button" onClick={deleteLogo}>
                  Delete
                </Button>
              </>
            ) : (
              <Button
                variant="secondary"
                type="button"
                onClick={openLogoPicker}
              >
                Upload logo
              </Button>
            )}
          </div>
        </div>

        {/* Preview */}
        {brand.logo_url || logoPreview ? (
          <>
            <img
              src={logoPreview || brand.logo_url!}
              alt="Logo"
              className="h-14 object-contain"
            />
            <div className="text-xs text-gray-500 break-all">
              {(logoPreview || brand.logo_url) ?? ""}
            </div>
          </>
        ) : (
          <div className="text-sm text-gray-500">No logo uploaded</div>
        )}

        {/* Optional: show chosen filename */}
        {logoName ? (
          <div className="text-xs text-gray-600 truncate max-w-[16rem]">
            {logoName}
          </div>
        ) : null}

        {/* Hidden input (triggered by Upload/Replace buttons) */}
        <input
          ref={logoInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          aria-label="Upload logo"
          onChange={onLogoChange}
        />
      </section>

      {/* Headshot */}
      <section
        className="border rounded p-4 space-y-3"
        style={{ borderColor: "var(--brand-primary)" }}
      >
        <div className="flex items-center justify-between">
          <div className="font-medium">Headshot</div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            {/* Show Upload when none exists; show Replace when we have one */}
            {brand.headshot_url || headshotPreview ? (
              <>
                <Button
                  variant="secondary"
                  type="button"
                  onClick={openHeadshotPicker}
                >
                  Replace
                </Button>
                <Button
                  variant="neutral"
                  type="button"
                  onClick={deleteHeadshot}
                >
                  Delete
                </Button>
              </>
            ) : (
              <Button
                variant="secondary"
                type="button"
                onClick={openHeadshotPicker}
              >
                Upload headshot
              </Button>
            )}
          </div>
        </div>

        {/* Preview */}
        {brand.headshot_url || headshotPreview ? (
          <>
            <img
              src={headshotPreview || brand.headshot_url!}
              alt="Headshot"
              className="h-20 w-20 rounded-full object-cover"
            />
            <div className="text-xs text-gray-500 break-all">
              {(headshotPreview || brand.headshot_url) ?? ""}
            </div>
          </>
        ) : (
          <div className="text-sm text-gray-500">No headshot uploaded</div>
        )}

        {/* Optional: show the chosen filename as a small pill */}
        {headshotName ? (
          <div className="text-xs text-gray-600 truncate max-w-[16rem]">
            {headshotName}
          </div>
        ) : null}

        {/* Hidden input (triggered by Upload/Replace buttons) */}
        <input
          ref={headshotInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          aria-label="Upload headshot"
          onChange={onHeadshotChange}
        />
      </section>

      {/* Colors */}
      <section
        className="border rounded p-4 space-y-3"
        style={{ borderColor: "var(--brand-primary)" }}
      >
        <div className="font-medium">Colors</div>
        <div className="flex items-center gap-4 flex-wrap">
          <label className="text-sm">Primary</label>
          <input
            type="color"
            value={brand.primary_color}
            onChange={(e) =>
              setBrand((b) => ({ ...b, primary_color: e.target.value }))
            }
          />
        </div>
        <div className="flex items-center gap-4 flex-wrap mt-2">
          <label className="text-sm">Secondary</label>
          <input
            type="color"
            value={brand.secondary_color}
            onChange={(e) =>
              setBrand((b) => ({ ...b, secondary_color: e.target.value }))
            }
          />
        </div>
      </section>

      {/* Font */}
      <section
        className="border rounded p-4 space-y-3"
        style={{ borderColor: "var(--brand-primary)" }}
      >
        <div className="font-medium">Font family</div>
        <select
          className="border rounded px-3 py-2"
          value={brand.font_family}
          onChange={(e) =>
            setBrand((b) => ({ ...b, font_family: e.target.value }))
          }
        >
          <option value="system-ui">System UI</option>
          <option value="Inter, ui-sans-serif, system-ui">Inter</option>
          <option value="Geist, ui-sans-serif, system-ui">Geist</option>
          <option value="Arial, Helvetica, sans-serif">Arial</option>
          <option value="Georgia, serif">Georgia</option>
          <option value="Roboto, system-ui">Roboto</option>
        </select>
      </section>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={debugList}
          className="rounded bg-gray-200 px-3 py-1 text-sm"
        >
          Debug: List files
        </button>

        <Button
          variant="secondary"
          onClick={save}
          disabled={saving || uploading}
        >
          {saving ? "Saving…" : uploading ? "Uploading…" : "Save Branding"}
        </Button>

        {toast && <span className="text-sm">{toast}</span>}
      </div>
    </main>
  );
}
