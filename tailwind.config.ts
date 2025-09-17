// tailwind.config.ts
import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

export default {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx}",
    "./src/components/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: "var(--brand-primary)",
        brand2: "var(--brand-secondary)",
      },
      fontFamily: {
        brand: ["var(--brand-font)"],
      },
    },
  },
  plugins: [
    plugin(({ addUtilities }) => {
      addUtilities({
        // Background helpers
        ".bg-brand":  { backgroundColor: "var(--brand-primary)" },
        ".bg-brand2": { backgroundColor: "var(--brand-secondary)" },

        // Text helpers (optional but handy)
        ".text-brand":  { color: "var(--brand-primary)" },
        ".text-brand2": { color: "var(--brand-secondary)" },

        // Ring color helpers (optional)
        ".ring-brand":  { "--tw-ring-color": "color-mix(in oklab, var(--brand-primary) 40%, transparent)" },
        ".ring-brand2": { "--tw-ring-color": "color-mix(in oklab, var(--brand-secondary) 40%, transparent)" },
      });
    }),
  ],
} satisfies Config;
