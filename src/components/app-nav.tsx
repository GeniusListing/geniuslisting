"use client";

import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";

type Props = { onSignOut: () => void };

export default function AppNav({ onSignOut }: Props) {
  const pathname = usePathname();
  const router = useRouter();

  const onDash = pathname === "/dashboard";
  const onBrand = pathname?.startsWith("/dashboard/branding");

  return (
    <nav className="flex items-center gap-2">
      <Button
        variant={onDash ? "primary" : "secondary"}
        onClick={() => router.push("/dashboard")}
        aria-current={onDash ? "page" : undefined}
      >
        Dashboard
      </Button>

      <Button
        variant={onBrand ? "primary" : "secondary"}
        onClick={() => router.push("/dashboard/branding")}
        aria-current={onBrand ? "page" : undefined}
      >
        Branding
      </Button>

      <Button variant="neutral" onClick={onSignOut}>
        Sign out
      </Button>
    </nav>
  );
}
