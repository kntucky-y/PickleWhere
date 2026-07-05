"use client";

import { useEffect } from "react";
import { logError } from "@/lib/logger";

/**
 * Root error boundary — catches crashes in the root layout itself (where the
 * segment `error.tsx` files can't help). It replaces the whole document, so it
 * ships its own <html>/<body> and uses inline styles with literal brand colors
 * (the design-system CSS/tokens may not be present when the root fails).
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logError("global-error-boundary", error, { digest: error.digest });
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          padding: "24px",
          backgroundColor: "#08502B",
          color: "#ffffff",
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif",
        }}
      >
        <p
          style={{
            color: "#B5DD3F",
            textTransform: "uppercase",
            letterSpacing: "0.1em",
            fontWeight: 700,
            fontSize: "14px",
            margin: "0 0 12px",
          }}
        >
          PickleWhere
        </p>
        <h1
          style={{
            textTransform: "uppercase",
            fontSize: "28px",
            lineHeight: 1.15,
            margin: "0 0 16px",
            maxWidth: "28rem",
          }}
        >
          Something went wrong
        </h1>
        <p style={{ opacity: 0.85, maxWidth: "26rem", margin: "0 0 32px", fontSize: "16px" }}>
          The app hit an unexpected error. Please try again — it should only take a moment.
        </p>
        <button
          onClick={reset}
          style={{
            cursor: "pointer",
            border: "none",
            borderRadius: "9999px",
            padding: "14px 32px",
            backgroundColor: "#B5DD3F",
            color: "#16223D",
            textTransform: "uppercase",
            fontWeight: 700,
            fontSize: "14px",
          }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
