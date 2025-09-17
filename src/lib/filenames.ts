// src/lib/filenames.ts
export function sanitizeFilename(input: string, fallback = "file"): string {
  const clean = input
    .trim()
    .replace(/[/\\?%*:|"<>]/g, "-") // Windows-invalid chars
    .replace(/\s+/g, "_")
    .slice(0, 100); // keep it friendly
  return clean || fallback;
}
