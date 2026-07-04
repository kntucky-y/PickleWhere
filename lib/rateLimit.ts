import { NextResponse } from "next/server";
import { connectDB } from "./db";
import RateLimit from "@/models/RateLimit";

/** Best-effort client IP from proxy headers (Vercel sets x-forwarded-for). */
export function clientIp(headers: Headers | Record<string, string | undefined>): string {
  const get = (k: string) =>
    headers instanceof Headers ? headers.get(k) : (headers[k] ?? headers[k.toLowerCase()]);
  const xff = get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return get("x-real-ip") || "unknown";
}

/**
 * Fixed-window rate limit backed by MongoDB. Increments a per-bucket counter
 * atomically; the bucket TTL-expires when the window ends. Fails **open** on any
 * DB error so a transient hiccup can't take the whole API down.
 */
export async function rateLimit(
  identifier: string,
  { limit, windowSec }: { limit: number; windowSec: number }
): Promise<{ ok: boolean; retryAfter: number }> {
  try {
    await connectDB();
    const now = Date.now();
    const bucket = Math.floor(now / (windowSec * 1000));
    const key = `${identifier}:${bucket}`;
    const expiresAt = new Date((bucket + 1) * windowSec * 1000);
    const doc = await RateLimit.findOneAndUpdate(
      { key },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
      { upsert: true, new: true }
    ).lean<{ count: number }>();
    const count = doc?.count ?? 1;
    if (count > limit) {
      return { ok: false, retryAfter: Math.max(1, Math.ceil((expiresAt.getTime() - now) / 1000)) };
    }
    return { ok: true, retryAfter: 0 };
  } catch {
    return { ok: true, retryAfter: 0 };
  }
}

/**
 * Route-handler guard. Returns a 429 NextResponse when the caller is over the
 * limit, or null when the request may proceed. Key is `name:ip[:extra]`.
 */
export async function enforceRateLimit(
  req: Request,
  name: string,
  opts: { limit: number; windowSec: number },
  extra?: string
): Promise<NextResponse | null> {
  const id = `${name}:${clientIp(req.headers)}${extra ? `:${extra}` : ""}`;
  const { ok, retryAfter } = await rateLimit(id, opts);
  if (ok) return null;
  return NextResponse.json(
    { error: "Too many requests. Please slow down and try again in a bit." },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );
}
