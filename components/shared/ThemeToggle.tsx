"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { Icon } from "./Icon";

/**
 * Sun/moon theme toggle. `resolvedTheme` accounts for the "system" default.
 * Renders a neutral placeholder until mounted to avoid a hydration mismatch.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const isDark = resolvedTheme === "dark";
  const base = cn(
    "inline-flex items-center justify-center rounded-full w-10 h-10 transition-colors",
    "text-on-surface-variant hover:text-court-green hover:bg-surface-container",
    className
  );

  if (!mounted) {
    return <span className={base} aria-hidden="true" />;
  }

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className={base}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
    >
      <Icon name={isDark ? "light_mode" : "dark_mode"} className="text-2xl" />
    </button>
  );
}
