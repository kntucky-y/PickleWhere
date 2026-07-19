/**
 * One-time migration: merge the legacy `admins` and `players` collections into
 * the unified `users` collection. Preserves each document's _id so existing
 * references (Court.adminId, Booking.playerId, Payment.verifiedBy,
 * PartnerApplication.ownerId) keep resolving.
 *
 * Idempotent: re-running upserts by _id and won't duplicate. Run with:
 *   npm run migrate-users   (MONGODB_URI points at the target DB)
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;

async function main() {
  if (!MONGODB_URI) {
    console.error("✖ MONGODB_URI is not set.");
    process.exit(1);
  }
  // Small pool: these scripts run sequentially, and against Atlas they'd
  // otherwise open the driver's default 100 connections on top of prod.
  await mongoose.connect(MONGODB_URI, { maxPoolSize: 5 });
  const db = mongoose.connection.db;
  if (!db) throw new Error("No database handle after connect.");
  console.log("✔ connected to MongoDB");

  const collections = (await db.listCollections().toArray()).map((c) => c.name);
  const users = db.collection("users");

  let admins = 0;
  if (collections.includes("admins")) {
    for (const a of await db.collection("admins").find({}).toArray()) {
      await users.updateOne(
        { _id: a._id },
        {
          $set: {
            name: a.name,
            email: a.email,
            passwordHash: a.passwordHash,
            role: a.role, // "ADMIN" | "OWNER"
            ...(a.courtId ? { courtId: a.courtId } : {}),
            isActive: a.isActive ?? true,
            createdAt: a.createdAt ?? new Date(),
            updatedAt: a.updatedAt ?? new Date(),
          },
        },
        { upsert: true }
      );
      admins++;
    }
  }

  let players = 0;
  if (collections.includes("players")) {
    for (const p of await db.collection("players").find({}).toArray()) {
      await users.updateOne(
        { _id: p._id },
        {
          $set: {
            name: p.name,
            email: p.email,
            passwordHash: p.passwordHash,
            role: "PLAYER",
            ...(p.phone ? { phone: p.phone } : {}),
            isActive: true,
            createdAt: p.createdAt ?? new Date(),
            updatedAt: p.updatedAt ?? new Date(),
          },
        },
        { upsert: true }
      );
      players++;
    }
  }

  const total = await users.countDocuments({});
  console.log(`✔ migrated ${admins} admins + ${players} players → users (${total} total)`);
  console.log("  Legacy 'admins'/'players' collections left intact; drop them once verified.");

  await mongoose.disconnect();
  console.log("\n🎉 User migration complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
