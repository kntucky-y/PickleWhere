"use client";

import { ThemeProvider as NextThemeProvider } from "next-themes";

/**
 * App-wide light/dark theme. `attribute="class"` toggles `.dark` on <html>
 * (Tailwind `darkMode: "class"`); next-themes injects a tiny inline script so
 * the correct theme is set before paint (no flash). Defaults to the OS setting.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
    </NextThemeProvider>
  );
}
