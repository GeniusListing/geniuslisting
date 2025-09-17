// src/lib/colorUtils.ts

// Convert hex (#rrggbb) → [r,g,b] 0–255
function hexToRgb(hex: string): [number, number, number] {
  let clean = hex.replace("#", "");
  if (clean.length === 3) {
    clean = clean.split("").map(c => c + c).join("");
  }
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

// Calculate luminance (0 = black, 1 = white)
function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const chan = c / 255;
    return chan <= 0.03928
      ? chan / 12.92
      : Math.pow((chan + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Decide text color (black or white) for given bg
export function bestTextColor(bgHex: string): "black" | "white" {
  return luminance(bgHex) > 0.5 ? "black" : "white";
}
