import { z } from "zod";
import { env, isGroqConfigured } from "./env";
import { logError } from "./logger";
import { rateLimit } from "./rateLimit";

/**
 * Server-only Groq client for the AI features (court search, review summaries).
 *
 * Import this from route handlers and scripts only — never from a client
 * component. `GROQ_API_KEY` has no NEXT_PUBLIC_ prefix, so Next never inlines it
 * into a browser bundle, but keeping the import graph server-side is what keeps
 * the key out of reach.
 *
 * Every call asks for strict JSON-schema output and re-validates the reply with
 * zod, because the model's text is untrusted input like any other: callers get
 * typed data or an `AiUnavailableError`, never raw model text.
 */

const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

// One budget across every AI feature, below Groq's free-tier daily request cap.
// Per-IP limits stop one visitor; this stops many visitors together from burning
// the whole day's quota (and bounds the bill if the key moves to a paid plan).
const DAILY_BUDGET = 900;

export type AiFailure = "not_configured" | "budget" | "rate_limited" | "timeout" | "upstream" | "invalid_output";

/** The AI couldn't answer. Callers degrade to their non-AI behaviour. */
export class AiUnavailableError extends Error {
  constructor(public reason: AiFailure) {
    super(`AI unavailable: ${reason}`);
    this.name = "AiUnavailableError";
  }
}

const completionSchema = z.object({
  choices: z
    .array(z.object({ message: z.object({ content: z.string().nullable().optional() }) }))
    .min(1),
});

export async function groqJson<T>({
  task,
  system,
  user,
  schema,
  parse,
  maxTokens = 700,
  timeoutMs = 8000,
}: {
  /** Short label for logs and the schema name, e.g. "court_search". */
  task: string;
  system: string;
  /** Pass untrusted text JSON-encoded, so it can't break out of its field. */
  user: string;
  /** JSON Schema for strict mode: every property required, no extras. */
  schema: Record<string, unknown>;
  parse: z.ZodType<T>;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<T> {
  if (!isGroqConfigured) throw new AiUnavailableError("not_configured");

  const budget = await rateLimit("groq:day", { limit: DAILY_BUDGET, windowSec: 86_400 });
  if (!budget.ok) throw new AiUnavailableError("budget");

  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: env.GROQ_MODEL,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        response_format: {
          type: "json_schema",
          json_schema: { name: task, strict: true, schema },
        },
        temperature: 0.2,
        max_completion_tokens: maxTokens,
        // GPT-OSS models think before answering; these tasks are simple, so keep
        // that short — it's most of the latency and token use.
        ...(env.GROQ_MODEL.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
      }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    logError("groq", timedOut ? "request timed out" : "network error", { task });
    throw new AiUnavailableError(timedOut ? "timeout" : "upstream");
  }

  if (!res.ok) {
    // Status only: an error body can echo the prompt, which holds the user's text.
    logError("groq", `HTTP ${res.status}`, { task });
    throw new AiUnavailableError(res.status === 429 ? "rate_limited" : "upstream");
  }

  try {
    const completion = completionSchema.parse(await res.json());
    const content = completion.choices[0].message.content;
    if (!content) throw new Error("empty reply");
    return parse.parse(JSON.parse(content));
  } catch {
    logError("groq", "reply failed validation", { task });
    throw new AiUnavailableError("invalid_output");
  }
}
