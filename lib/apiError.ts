import { NextRequest, NextResponse } from "next/server";
import { logError } from "./logger";

/**
 * Shared error handling for API route handlers.
 *
 * - `ApiError` — throw one anywhere inside a handler to return a specific status
 *   + client-safe message (e.g. `throw new ApiError(502, "Couldn't upload…")`).
 * - `apiHandler` — wraps a handler so ANY thrown error becomes a structured JSON
 *   response instead of an unhandled 500 the client can't parse. Known
 *   `ApiError`s pass through their status/message; everything else is logged
 *   server-side and returned as a generic 500. Rate limiting, Zod validation and
 *   auth checks inside the handler are untouched — they already return their own
 *   `NextResponse` and short-circuit.
 * - `parseJson` — `req.json()` that turns malformed bodies into a clean 400
 *   instead of an unstructured `SyntaxError` 500.
 */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// Generic over the context so each route keeps its exact `{ params }` shape
// (dynamic `[id]`/`[ref]` routes) and Next's generated route type checks pass.
export function apiHandler<Ctx>(
  handler: (req: NextRequest, ctx: Ctx) => Promise<NextResponse> | NextResponse
) {
  return async (req: NextRequest, ctx: Ctx): Promise<NextResponse> => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof ApiError) {
        return NextResponse.json({ error: err.message }, { status: err.status });
      }
      // Unexpected: log with request context (Vercel logs) and don't leak internals.
      logError("api", err, { method: req.method, path: req.nextUrl?.pathname });
      return NextResponse.json(
        { error: "Something went wrong. Please try again." },
        { status: 500 }
      );
    }
  };
}

/** Parse a JSON body, converting a malformed payload into a 400 (not a 500). */
export async function parseJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "Malformed request body");
  }
}
