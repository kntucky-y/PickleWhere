/**
 * One-time cleanup: drop the legacy collections that are no longer used —
 *   `admins` + `players`  → replaced by the unified `users` collection
 *   `slots`               → replaced by derived availability (lib/availability.ts)
 *
 * SAFETY: refuses to drop `admins`/`players` unless every email in them is
 * already present in `users` (so migrate-users must have run first).
 *
 *   export PATH="/opt/homebrew/opt/node@20/bin:$PATH"
 *   MONGODB_URI="<atlas-uri>" npx tsx scripts/drop-legacy.ts
 */
import { config } from "dotenv";
config({ path: ".env.local" });
import mongoose from "mongoose";

async function main() {
  const uri = process.argv[2] || process.env.MONGODB_URI;
  if (!uri) throw new Error("No MongoDB URI (set MONGODB_URI or pass as arg).");
  // Small pool: these scripts run sequentially, and against Atlas they'd
  // otherwise open the driver's default 100 connections on top of prod.
  await mongoose.connect(uri, { maxPoolSize: 5 });
  const db = mongoose.connection.db;
  if (!db) throw new Error("No database handle after connect.");
  const names = (await db.listCollections().toArray()).map((c) => c.name);

  // Verify migration completeness before dropping account collections.
  for (const col of ["admins", "players"]) {
    if (!names.includes(col)) continue;
    const docs = await db.collection(col).find({}, { projection: { email: 1 } }).toArray();
    for (const d of docs) {
      if (!(await db.collection("users").findOne({ email: d.email }))) {
        throw new Error(`${d.email} from "${col}" is not in "users" — run migrate-users first.`);
      }
    }
  }

  for (const col of ["admins", "players", "slots"]) {
    if (names.includes(col)) {
      await db.collection(col).drop();
      console.log(`  dropped ${col}`);
    } else {
      console.log(`  ${col} already absent`);
    }
  }

  const left = (await db.listCollections().toArray()).map((c) => c.name).sort();
  console.log("remaining collections:", left.join(", "));
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error("✖", e.message);
  process.exit(1);
});
