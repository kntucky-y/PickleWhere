/**
 * One-off Mailgun connectivity test.
 * Usage: npx tsx scripts/test-email.ts you@example.com
 */
import { config } from "dotenv";
config({ path: ".env.local" });

async function main() {
  const to = process.argv[2];
  if (!to) {
    console.error("Usage: tsx scripts/test-email.ts <recipient@email>");
    process.exit(1);
  }
  const { sendBookingConfirmation } = await import("../lib/mailgun");
  try {
    const res = await sendBookingConfirmation({
      to,
      playerName: "Test Player",
      courtName: "Smash Arena",
      date: "Jun 28, 2026",
      time: "10:00 AM – 11:00 AM",
      bookingRef: "PW-TEST1234",
    });
    console.log("✔ Mailgun response:", JSON.stringify(res, null, 2));
  } catch (e: any) {
    console.error("✖ Mailgun error:", e?.status, e?.message || e);
    if (e?.details) console.error("  details:", e.details);
    process.exit(1);
  }
}
main();
