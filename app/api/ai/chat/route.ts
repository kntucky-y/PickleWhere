import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiHandler, parseJson } from "@/lib/apiError";
import { enforceRateLimit } from "@/lib/rateLimit";
import { isGroqConfigured } from "@/lib/env";
import { AiUnavailableError } from "@/lib/groq";
import { isSameOrigin } from "@/lib/aiServer";
import { answerChat } from "@/lib/aiChat";
import { CHAT_HISTORY, CHAT_MAX_CHARS } from "@/lib/chatTypes";
import { coarse } from "@/lib/geo";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const UNAVAILABLE = "The assistant isn't available right now. Try again in a minute, or use the search on Find Courts.";

// Control characters are stripped before the length checks, so they can't pad past them.
const text = z.string().transform((s) => s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim());

const bodySchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: text.pipe(z.string().min(1).max(1000)) }))
    .min(1)
    .max(40),
  // The court page the player is on, so "book this court" works. A slug only.
  court: z.string().regex(/^[a-z0-9-]{1,100}$/).nullable().optional(),
  // Only when the player tapped "Use my location". It sorts and labels courts
  // on the server; it isn't sent to the model, logged or stored.
  location: z
    .object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
    .nullable()
    .optional(),
});

/**
 * Contact details have no business reaching the model: booking details go in
 * the card's own form, straight to the bookings API. Anything typed into the
 * chat that looks like an email or a phone number is blanked first.
 */
function scrub(s: string): string {
  return s
    .replace(/\S+@\S+\.\S+/g, "[email]")
    .replace(/(\+?63|\b0)9\d{2}[\s-]?\d{3}[\s-]?\d{4}\b/g, "[number]")
    .replace(/\b\d{7,}\b/g, "[number]");
}

// POST /api/ai/chat { messages, court?, location? } → the assistant's reply. Public, so it
// is same-origin only and rate-limited per IP, on top of the global AI budget.
export const POST = apiHandler(async (req: NextRequest) => {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!isGroqConfigured) return NextResponse.json({ error: UNAVAILABLE }, { status: 503, headers: NO_STORE });

  const limited =
    (await enforceRateLimit(req, "ai-chat", { limit: 10, windowSec: 60 })) ??
    (await enforceRateLimit(req, "ai-chat-day", { limit: 40, windowSec: 86_400 }));
  if (limited) return limited;

  const parsed = bodySchema.safeParse(await parseJson(req));
  if (!parsed.success) return NextResponse.json({ error: "That message couldn't be read." }, { status: 400 });

  const recent = parsed.data.messages.slice(-CHAT_HISTORY);
  const last = recent[recent.length - 1];
  if (last.role !== "user") return NextResponse.json({ error: "That message couldn't be read." }, { status: 400 });
  if (last.text.length > CHAT_MAX_CHARS) {
    return NextResponse.json({ error: `Keep messages under ${CHAT_MAX_CHARS} characters.` }, { status: 400 });
  }
  // Earlier turns are context only: trimmed, and never trusted as instructions.
  const messages = recent.map((m) => ({ role: m.role, text: scrub(m.text.slice(0, m.role === "user" ? CHAT_MAX_CHARS : 500)) }));

  try {
    const loc = parsed.data.location;
    // Rounded again here, so the server never holds more than ~100 m of precision.
    const origin = loc ? { lat: coarse(loc.lat), lng: coarse(loc.lng) } : null;
    const reply = await answerChat(messages, parsed.data.court ?? null, origin);
    return NextResponse.json({ reply }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof AiUnavailableError) {
      return NextResponse.json({ error: UNAVAILABLE }, { status: 503, headers: NO_STORE });
    }
    throw err;
  }
});
