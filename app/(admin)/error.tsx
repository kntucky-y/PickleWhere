"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Icon } from "@/components/shared/Icon";
import { buttonClass } from "@/components/shared/ui/Button";
import { logError } from "@/lib/logger";

/**
 * Segment error boundary for the admin app. The admin layout is just an auth
 * provider (no shell), so this renders as a standalone centered screen.
 */
export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logError("admin-error-boundary", error, { digest: error.digest });
  }, [error]);

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-background text-center px-6">
      <div className="w-16 h-16 rounded-2xl bg-lime-soft flex items-center justify-center mb-6">
        <Icon name="warning" className="text-3xl text-court-green" fill />
      </div>
      <h1 className="font-headline-md text-headline-md text-deep-ink uppercase mb-3">
        Something went wrong
      </h1>
      <p className="font-body-md text-body-md text-on-surface-variant max-w-md mb-8">
        The dashboard hit an unexpected error. Try again, or return to the admin home.
      </p>
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <button onClick={reset} className={buttonClass("accent", "md")}>
          <Icon name="refresh" /> Try again
        </button>
        <Link href="/admin" className={buttonClass("outline", "md")}>
          Admin home
        </Link>
      </div>
    </main>
  );
}
