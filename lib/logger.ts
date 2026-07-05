/**
 * Tiny server-side logger. Errors go to `console.error`, which Vercel captures in
 * its function logs — no external service, no new deps. Keep the shape stable so
 * logs are greppable: `[picklewhere:<scope>] <message>`.
 *
 * Used by the API error wrapper (`lib/apiError.ts`) and the App Router error
 * boundaries so nothing fails silently.
 */
export function logError(scope: string, err: unknown, meta?: Record<string, unknown>) {
  const message = err instanceof Error ? err.message : String(err);
  const stack = err instanceof Error ? err.stack : undefined;
  // Single structured line; extra fields are best-effort and never throw.
  console.error(`[picklewhere:${scope}] ${message}`, {
    ...(meta ?? {}),
    ...(stack ? { stack } : {}),
  });
}
