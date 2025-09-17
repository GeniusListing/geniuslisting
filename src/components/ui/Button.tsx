// src/components/ui/Button.tsx
import * as React from "react";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "neutral" | "link";
};

export function Button({
  className = "",
  style,
  variant = "primary",
  ...props
}: Props) {
  if (variant === "link") {
    return (
      <button
        className={[
          "inline-flex items-center text-sm underline underline-offset-2",
          "hover:opacity-90 focus:outline-none focus:ring-2",
          className,
        ].join(" ")}
        // Use brand color for link text; fallback to blue
        style={{
          color: "var(--brand-primary, #1976d2)",
          ...(style || {}),
        }}
        {...props}
      />
    );
  }

  // Neutral stays Tailwind gray
  if (variant === "neutral") {
    return (
      <button
        className={[
          "inline-flex items-center rounded-2xl px-4 py-2 font-medium transition-colors",
          "bg-gray-200 text-gray-800 hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-gray-300",
          className,
        ].join(" ")}
        style={style}
        {...props}
      />
    );
  }

  // Primary / Secondary use CSS variables directly for bg + readable text
  const bgVar =
    variant === "primary"
      ? "var(--brand-primary, #1976d2)"
      : "var(--brand-secondary, #ffc107)";
  const textVar =
    variant === "primary"
      ? "var(--brand-text, #ffffff)"
      : "var(--brand2-text, #000000)";
  const ringVar =
    variant === "primary"
      ? "rgba(25, 118, 210, 0.4)"
      : "rgba(255, 193, 7, 0.4)";

  return (
    <button
      className={[
        "inline-flex items-center rounded-2xl px-4 py-2 font-medium transition-colors",
        "hover:opacity-90 focus:outline-none focus:ring-2",
        className,
      ].join(" ")}
      style={{
        backgroundColor: bgVar,
        color: textVar,
        // emulate focus ring color without relying on Tailwind’s custom color
        boxShadow: `0 0 0 0 var(--_ring, transparent)`,
        ...(style || {}),
      }}
      onFocus={(e) => {
        // quick visual ring using outline—no Tailwind color dependency
        (e.currentTarget.style as any).outline = `2px solid ${ringVar}`;
        (e.currentTarget.style as any).outlineOffset = `2px`;
      }}
      onBlur={(e) => {
        (e.currentTarget.style as any).outline = `none`;
        (e.currentTarget.style as any).outlineOffset = `0`;
      }}
      {...props}
    />
  );
}
