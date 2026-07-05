"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Icon } from "@/components/shared/Icon";
import { buttonClass } from "@/components/shared/ui/Button";
import { logError } from "@/lib/logger";

/**
 * Segment error boundary for the public app. Catches render/data errors in any
 * public route and shows a branded, recoverable fallback (inside the Navbar +
 * Footer chrome from the layout) instead of a bare Next.js crash screen.
 */
export default function PublicError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logError("public-error-boundary", error, { digest: error.digest });
  }, [error]);

  return (
    <main className="flex-grow flex flex-col items-center justify-center text-center px-6 py-24 min-h-[60vh]">
      <div className="w-16 h-16 rounded-2xl bg-lime-soft flex items-center justify-center mb-6">
        <Icon name="warning" className="text-3xl text-court-green" fill />
      </div>
      <h1 className="font-headline-md text-headline-md text-deep-ink uppercase mb-3">
        Something went wrong
      </h1>
      <p className="font-body-md text-body-md text-on-surface-variant max-w-md mb-8">
        We hit an unexpected error loading this page. It&apos;s not you — please try again, and if it
        keeps happening, head back home.
      </p>
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <button onClick={reset} className={buttonClass("accent", "md")}>
          <Icon name="refresh" /> Try again
        </button>
        <Link href="/" className={buttonClass("outline", "md")}>
          Back to home
        </Link>
      </div>
    </main>
  );
}
