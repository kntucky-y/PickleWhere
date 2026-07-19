/**
 * Import the real Metro Cebu courts as a clean slate. Every court is loaded as
 * DISCOVERY-ONLY (not bookable, no owner) since no owner has reached out yet.
 *
 * Clears courts + their units/slots/bookings/payments, then inserts the dataset
 * in scripts/data/cebu-courts.json. Players, partner applications and OTP tokens
 * are left untouched. Also ensures a platform admin account exists so the DB is
 * immediately usable.
 *
 * Run with: npm run import:courts   (MONGODB_URI must point at the target DB)
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { readFileSync } from "fs";
import { join } from "path";
import Court from "../models/Court";
import CourtUnit from "../models/CourtUnit";
import Booking from "../models/Booking";
import Payment from "../models/Payment";
import User from "../models/User";

const MONGODB_URI = process.env.MONGODB_URI;

// Fallback photo so cards/detail render for venues without their own images yet.
const COURT_PHOTO =
  "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=1200&q=80";

type CourtRow = {
  name: string;
  slug: string;
  description?: string;
  address: string;
  city: string;
  municipality: string;
  coordinates: { lat: number; lng: number };
  pricePerHour: number;
  surfaceType: string;
  isIndoor: boolean;
  numberOfCourts: number;
  operatingHours: { open: string; close: string; days: string[] };
  amenities: string[];
  photos: string[];
  rating: number;
  reviewCount: number;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  gcashNumber?: string;
  gcashName?: string;
};

async function main() {
  if (!MONGODB_URI) {
    console.error("✖ MONGODB_URI is not set. Point it at your target DB and retry.");
    process.exit(1);
  }

  const rows: CourtRow[] = JSON.parse(
    readFileSync(join(__dirname, "data", "cebu-courts.json"), "utf8")
  );

  // Small pool: these scripts run sequentially, and against Atlas they'd
  // otherwise open the driver's default 100 connections on top of prod.
  await mongoose.connect(MONGODB_URI, { maxPoolSize: 5 });
  console.log("✔ connected to MongoDB");

  // Clean slate for everything that references a court.
  await Promise.all([
    Court.deleteMany({}),
    CourtUnit.deleteMany({}),
    Booking.deleteMany({}),
    Payment.deleteMany({}),
  ]);
  console.log("✔ cleared courts, units, bookings, payments");

  const docs = rows.map((r) => ({
    ...r,
    photos: r.photos && r.photos.length > 0 ? r.photos : [COURT_PHOTO],
    // Forced: discovery-only, visible, ownerless — regardless of the sheet.
    isBookable: false,
    isActive: true,
    adminId: undefined,
    paymentMethods: [],
  }));
  await Court.insertMany(docs, { ordered: false });

  const lgus = Array.from(new Set(rows.map((r) => r.city))).sort();
  console.log(`✔ imported ${docs.length} discovery courts across ${lgus.length} LGUs`);
  console.log(`   LGUs: ${lgus.join(", ")}`);

  // Ensure the platform admin matches the configured credentials (idempotent).
  const email = (process.env.ADMIN_EMAIL || "adminpicklewhere@gmail.com").toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  let admin = await User.findOne({ role: "ADMIN" });
  if (!admin) {
    await User.create({
      email,
      passwordHash: await bcrypt.hash(password || "changeme123", 10),
      role: "ADMIN",
      name: "Platform Admin",
      isActive: true,
    });
    console.log(`✔ created platform admin: ${email}`);
    if (!password) console.log("   ⚠ default password 'changeme123' — set ADMIN_PASSWORD and re-run.");
  } else {
    admin.email = email;
    admin.isActive = true;
    if (password) admin.passwordHash = await bcrypt.hash(password, 10);
    await admin.save();
    console.log(`✔ platform admin set to ${email}${password ? " (password updated)" : ""}`);
  }

  await mongoose.disconnect();
  console.log("\n🎉 Import complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
