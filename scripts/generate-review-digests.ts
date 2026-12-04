/**
 * Writes the "What players say" summary (Court.reviewDigest) for every active
 * court with enough reviews. New reviews keep it current after this; run it once
 * per database for the reviews that already exist. Courts whose reviews haven't
 * changed since their last summary are skipped — pass --force to rewrite all.
 *
 * Run with: npm run ai:digests   (needs MONGODB_URI and GROQ_API_KEY in .env.local)
 */
import { config } from "dotenv";
import type { DigestOutcome } from "../lib/reviewDigest";

config({ path: ".env.local" });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const force = process.argv.includes("--force");
  // Imported only now: lib/env reads process.env when it loads, and static
  // imports would run before config() above.
  const { default: mongoose } = await import("mongoose");
  const { isGroqConfigured } = await import("../lib/env");
  const { connectDB } = await import("../lib/db");
  const { AiUnavailableError } = await import("../lib/groq");
  const { refreshReviewDigest } = await import("../lib/reviewDigest");
  const { default: Court } = await import("../models/Court");

  if (!isGroqConfigured) {
    console.error("GROQ_API_KEY isn't set in .env.local, so there's nothing to summarise with.");
    process.exit(1);
  }

  await connectDB();
  const courts = await Court.find({ isActive: true })
    .select("name")
    .sort({ name: 1 })
    .lean<{ _id: unknown; name: string }[]>();

  const tally: Record<DigestOutcome | "failed", number> = {
    updated: 0,
    unchanged: 0,
    cleared: 0,
    "too-few": 0,
    failed: 0,
  };

  for (const court of courts) {
    let outcome: DigestOutcome | "failed" = "failed";
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        outcome = await refreshReviewDigest(String(court._id), { force });
        break;
      } catch (err) {
        if (err instanceof AiUnavailableError && err.reason === "rate_limited" && attempt < 3) {
          console.log("  Groq rate limit hit, waiting a minute…");
          await sleep(60_000);
          continue;
        }
        console.error(`  ${court.name}: ${err instanceof Error ? err.message : String(err)}`);
        break;
      }
    }
    tally[outcome]++;
    console.log(`${outcome.padEnd(10)}${court.name}`);
    // Space out the calls that reached Groq: the free tier allows only a few
    // thousand tokens a minute, and one summary uses a couple of thousand.
    if (outcome === "updated") await sleep(8_000);
  }

  console.log(tally);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
