// src/lib/downloadAll.ts
import JSZip from "jszip";
import { saveAs } from "file-saver";

/** Logical types your bundle can contain */
export type AssetKind = "text" | "binary" | "url";

/** A single file to include in the zip */
export type BundleAsset = {
  /** Where it lands inside the zip, e.g. "texts/listing.txt" or "branding/logo.png" */
  path: string;
  /** Content depends on kind:
   *  - "text": string
   *  - "binary": Blob | ArrayBuffer | Uint8Array
   *  - "url": string (we'll fetch it as binary) */
  content: string | Blob | ArrayBuffer | Uint8Array;
  kind: AssetKind;
  /** Optional explicit MIME type for "binary" if needed (helps readers) */
  mimeType?: string;
};

/** Options to customize the zip */
export type BundleOptions = {
  /** Add a manifest.json at the root with metadata about this export */
  manifest?: {
    listingAddress?: string | null;
    style?: string | null;
    createdAt?: string; // ISO
    extra?: Record<string, unknown>;
  };
  /** Optional progress callback (0..1) for UI spinners */
  onProgress?: (progress: number) => void;
  /** Zip filename (default: "geniuslisting-assets.zip") */
  zipName?: string;
};

/** Safe helper to fetch a URL to ArrayBuffer (e.g. branding logo/headshot) */
async function fetchBinary(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`fetch failed: ${res.status}`);
  return await res.arrayBuffer();
}

/** Build a zip blob from assets (but don't download it) */
export async function buildZipBlob(
  assets: BundleAsset[],
  opts: BundleOptions = {}
): Promise<Blob> {
  const zip = new JSZip();

  // Add manifest.json if requested
  if (opts.manifest) {
    const { manifest } = opts;
    zip.file(
      "manifest.json",
      JSON.stringify(
        {
          app: "GeniusListing.ai",
          version: 1,
          createdAt: manifest.createdAt ?? new Date().toISOString(),
          listingAddress: manifest.listingAddress ?? null,
          style: manifest.style ?? null,
          ...(manifest.extra ?? {}),
        },
        null,
        2
      ),
      { compression: "DEFLATE" }
    );
  }

  // Add assets
  for (const asset of assets) {
    if (asset.kind === "text") {
      zip.file(asset.path, String(asset.content), {
        compression: "DEFLATE",
      });
    } else if (asset.kind === "binary") {
      zip.file(asset.path, asset.content as Blob | ArrayBuffer | Uint8Array, {
        binary: true,
        compression: "DEFLATE",
      });
    } else {
      // kind === "url" -> fetch as binary
      const buf = await fetchBinary(String(asset.content));
      zip.file(asset.path, buf, { binary: true, compression: "DEFLATE" });
    }
  }

  // Generate blob with optional progress callback
  const blob = await zip.generateAsync(
    { type: "blob" },
    (meta) => opts.onProgress?.(meta.percent / 100)
  );

  return blob;
}

/** Build + trigger download */
export async function downloadZip(
  assets: BundleAsset[],
  opts: BundleOptions = {}
) {
  const blob = await buildZipBlob(assets, opts);
  saveAs(blob, opts.zipName ?? "geniuslisting-assets.zip");
}
