"use client";

import { Toaster } from "sonner";
import { useTheme } from "next-themes";

/** Sonner toaster that follows the active light/dark theme. */
export function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      position="bottom-right"
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      toastOptions={{
        style: { borderRadius: 12, fontFamily: "var(--font-space-grotesk)" },
      }}
    />
  );
}
