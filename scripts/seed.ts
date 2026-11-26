/**
 * Seed script — populates demo data so every page has something to show.
 * Run with: npm run seed   (requires MONGODB_URI in .env.local)
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import Court from "../models/Court";
import CourtUnit from "../models/CourtUnit";
import Booking from "../models/Booking";
import Payment from "../models/Payment";
import User from "../models/User";
import Blackout from "../models/Blackout";
import Review from "../models/Review";
import { generateBookingRef, toDateStr } from "../lib/utils";
import { priceForHour } from "../lib/pricing";

type SurfaceType = "hard" | "wood" | "synthetic" | "concrete" | "acrylic";

/**
 * Build the individual playing courts for a venue. To showcase the feature we
 * vary type and pricing: indoor venues (and any with lights) get night pricing,
 * and multi-court venues get one "odd one out" of the opposite type at a flat
 * rate. Capped at 4 units to keep seed slot volume reasonable.
 */
function buildUnits(court: {
  isIndoor: boolean;
  surfaceType: SurfaceType;
  pricePerHour: number;
  numberOfCourts: number;
  amenities: string[];
}) {
  const count = Math.min(Math.max(court.numberOfCourts, 1), 4);
  const base = court.pricePerHour;
  const nightPremium = court.isIndoor || court.amenities.includes("Lights") ? 150 : 0;
  const units = [];
  for (let i = 0; i < count; i++) {
    const variant = count >= 2 && i === count - 1; // last court is the contrast
    const isIndoor = variant ? !court.isIndoor : court.isIndoor;
    const surfaceType: SurfaceType = variant
      ? isIndoor
        ? "hard"
        : "concrete"
      : court.surfaceType;
    const day = base;
    // Night pricing applies to indoor units only; the contrast court stays flat.
    const night = nightPremium && isIndoor && !variant ? base + nightPremium : day;
    units.push({
      label: `Court ${i + 1}`,
      isIndoor,
      surfaceType,
      pricing: { day, night, nightStart: 18 },
    });
  }
  return units;
}

const MONGODB_URI = process.env.MONGODB_URI;

// Local dummy photo used for every court (cards + detail gallery). Drop your
// image at public/images/court.jpg and it shows everywhere — no remote host.
const COURT_PHOTO = "/images/court.jpg";

const ALL_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * Real Cebu pickleball venues compiled from public web listings (Sugbo.ph,
 * cebupickleballcourts.com, Pickleheads, venue pages). Coordinates are
 * approximate (area-level) and rates are illustrative — a live Google Maps /
 * Geocoding key would later refine these. Not authoritative booking data.
 */
const courts = [
  {
    name: "The Courts of Cebu",
    slug: "the-courts-of-cebu",
    description:
      "Eight indoor US-standard pickleball courts in the heart of Cebu City. Bright, well-ventilated, with paddle rentals and on-site parking.",
    address: "Pres. Magsaysay St., Cebu City",
    city: "Cebu City",
    municipality: "Cebu City",
    coordinates: { lat: 10.3185, lng: 123.9003 },
    pricePerHour: 550,
    surfaceType: "hard" as const,
    isIndoor: true,
    numberOfCourts: 8,
    operatingHours: { open: "10:00", close: "22:00", days: ALL_DAYS },
    amenities: ["Parking", "Air-conditioned", "Restrooms", "Paddle Rental", "Water Station"],
    rating: 4.9,
    reviewCount: 64,
    isBookable: true,
  },
  {
    name: "Nomads Pickleball Cebu",
    slug: "nomads-pickleball-cebu",
    description:
      "Two indoor painted pickleball courts open 24 hours. A laid-back, community-first spot with paddle rentals and parking.",
    address: "Kasambagan, Cebu City",
    city: "Cebu City",
    municipality: "Cebu City",
    coordinates: { lat: 10.3261, lng: 123.9114 },
    pricePerHour: 450,
    surfaceType: "acrylic" as const,
    isIndoor: true,
    numberOfCourts: 2,
    operatingHours: { open: "00:00", close: "23:00", days: ALL_DAYS },
    amenities: ["Parking", "Paddle Rental", "Restrooms", "Open Play"],
    rating: 4.7,
    reviewCount: 33,
    isBookable: true,
  },
  {
    name: "Velocity Pickleball Hub",
    slug: "velocity-pickleball-hub",
    description:
      "Six premium courts beside QC Pavilion along Gorordo Avenue. No membership needed — book online and play. Cebu City's flagship hub.",
    address: "Gorordo Ave (beside QC Pavilion), Cebu City",
    city: "Cebu City",
    municipality: "Cebu City",
    coordinates: { lat: 10.3253, lng: 123.9038 },
    pricePerHour: 500,
    surfaceType: "synthetic" as const,
    isIndoor: true,
    numberOfCourts: 6,
    operatingHours: { open: "06:00", close: "23:00", days: ALL_DAYS },
    amenities: ["Parking", "Air-conditioned", "Restrooms", "Paddle Rental", "Pro Shop", "Water Station"],
    rating: 4.8,
    reviewCount: 52,
    isBookable: true,
  },
  {
    name: "HQ Pickleball Cebu",
    slug: "hq-pickleball-cebu",
    description:
      "One of the few 24-hour outdoor pickleball courts in Cebu City, right along Archbishop Reyes Avenue. Lights for night play.",
    address: "Archbishop Reyes Ave, Cebu City",
    city: "Cebu City",
    municipality: "Cebu City",
    coordinates: { lat: 10.3168, lng: 123.9056 },
    pricePerHour: 350,
    surfaceType: "acrylic" as const,
    isIndoor: false,
    numberOfCourts: 3,
    operatingHours: { open: "00:00", close: "23:00", days: ALL_DAYS },
    amenities: ["Parking", "Lights", "Water Station", "Open Play"],
    rating: 4.6,
    reviewCount: 41,
    isBookable: true,
  },
  {
    name: "Qusina PIQLE QLUB",
    slug: "qusina-piqle-qlub",
    description:
      "Two outdoor painted courts in Banilad with open play and parking. Casual vibe, easy to drop in, great value for friendly games.",
    address: "Banilad, Cebu City",
    city: "Cebu City",
    municipality: "Cebu City",
    coordinates: { lat: 10.3399, lng: 123.9133 },
    pricePerHour: 300,
    surfaceType: "concrete" as const,
    isIndoor: false,
    numberOfCourts: 2,
    operatingHours: { open: "06:00", close: "22:00", days: ALL_DAYS },
    amenities: ["Parking", "Open Play", "Restrooms"],
    rating: 4.4,
    reviewCount: 18,
    isBookable: true,
  },
  {
    name: "Pickaball Sports Center",
    slug: "pickaball-sports-center",
    description:
      "Seven indoor US-standard pickleball courts in Mandaue, open 24 hours with showers, rentals, and ample parking. A serious player's home base.",
    address: "AS Fortuna St, Mandaue City",
    city: "Mandaue City",
    municipality: "Mandaue City",
    coordinates: { lat: 10.3357, lng: 123.9362 },
    pricePerHour: 600,
    surfaceType: "hard" as const,
    isIndoor: true,
    numberOfCourts: 7,
    operatingHours: { open: "00:00", close: "23:00", days: ALL_DAYS },
    amenities: ["Parking", "Air-conditioned", "Showers", "Paddle Rental", "Restrooms", "Pro Shop"],
    rating: 4.9,
    reviewCount: 58,
    isBookable: true,
  },
  {
    name: "SMASH Sports Facilities",
    slug: "smash-sports-facilities",
    description:
      "Three indoor US-standard courts in Mandaue with daily open play and rentals. Friendly staff and a steady stream of games.",
    address: "Hernan Cortes St, Mandaue City",
    city: "Mandaue City",
    municipality: "Mandaue City",
    coordinates: { lat: 10.3289, lng: 123.9417 },
    pricePerHour: 500,
    surfaceType: "hard" as const,
    isIndoor: true,
    numberOfCourts: 3,
    operatingHours: { open: "07:00", close: "23:00", days: ALL_DAYS },
    amenities: ["Parking", "Air-conditioned", "Paddle Rental", "Open Play", "Water Station"],
    rating: 4.7,
    reviewCount: 36,
    isBookable: true,
  },
  {
    name: "Pickle at The Kiln",
    slug: "pickle-at-the-kiln",
    description:
      "Four indoor US-standard courts at The Kiln in Banilad, Mandaue. Clean, covered, and convenient with parking and restrooms.",
    address: "The Kiln, Banilad, Mandaue City",
    city: "Mandaue City",
    municipality: "Mandaue City",
    coordinates: { lat: 10.3431, lng: 123.9201 },
    pricePerHour: 550,
    surfaceType: "synthetic" as const,
    isIndoor: true,
    numberOfCourts: 4,
    operatingHours: { open: "07:00", close: "22:00", days: ALL_DAYS },
    amenities: ["Parking", "Air-conditioned", "Restrooms", "Paddle Rental"],
    rating: 4.8,
    reviewCount: 29,
    isBookable: true,
  },
  {
    name: "Cebu Sports Hub",
    slug: "cebu-sports-hub",
    description:
      "Three indoor hard courts in Mandaue with lights and online booking for courts and equipment. Solid all-rounder for groups.",
    address: "Subangdaku, Mandaue City",
    city: "Mandaue City",
    municipality: "Mandaue City",
    coordinates: { lat: 10.3204, lng: 123.9285 },
    pricePerHour: 450,
    surfaceType: "hard" as const,
    isIndoor: true,
    numberOfCourts: 3,
    operatingHours: { open: "07:00", close: "22:00", days: ALL_DAYS },
    amenities: ["Parking", "Lights", "Restrooms", "Paddle Rental"],
    rating: 4.5,
    reviewCount: 22,
    isBookable: true,
  },
  {
    name: "Dink House Lapu-Lapu",
    slug: "dink-house-lapu-lapu",
    description:
      "A modern semi-covered facility with premium synthetic surfaces, an on-site cafe, and showers. Professional play in Lapu-Lapu.",
    address: "ML Quezon Hwy, Lapu-Lapu City",
    city: "Lapu-Lapu City",
    municipality: "Lapu-Lapu City",
    coordinates: { lat: 10.3103, lng: 123.9494 },
    pricePerHour: 400,
    surfaceType: "synthetic" as const,
    isIndoor: true,
    numberOfCourts: 3,
    operatingHours: { open: "06:00", close: "23:00", days: ALL_DAYS },
    amenities: ["Parking", "Air-conditioned", "Paddle Rental", "Cafe", "Showers"],
    rating: 4.8,
    reviewCount: 41,
    isBookable: true,
  },
  {
    // Discovery-only: operator hasn't joined PickleWhere — shows on the map but
    // cannot be booked. Demonstrates the "nearby courts without bookings" case.
    name: "Game Changer Sports Facility",
    slug: "game-changer-sports-facility",
    description:
      "Standard-sized pickleball courts in Banilad, Mandaue. Listed for discovery — reservations are handled directly via their Facebook page.",
    address: "Banilad, Mandaue City",
    city: "Mandaue City",
    municipality: "Mandaue City",
    coordinates: { lat: 10.3445, lng: 123.9168 },
    pricePerHour: 400,
    surfaceType: "hard" as const,
    isIndoor: true,
    numberOfCourts: 2,
    operatingHours: { open: "08:00", close: "22:00", days: ALL_DAYS },
    amenities: ["Parking", "Restrooms"],
    rating: 4.3,
    reviewCount: 12,
    isBookable: false,
  },
  {
    // Discovery-only.
    name: "Talisay Community Courts",
    slug: "talisay-community-courts",
    description:
      "Public outdoor courts in Talisay. Listed for discovery — this operator has not yet joined PickleWhere for online booking.",
    address: "Tabunok, Talisay City",
    city: "Talisay City",
    municipality: "Talisay City",
    coordinates: { lat: 10.2447, lng: 123.8494 },
    pricePerHour: 100,
    surfaceType: "concrete" as const,
    isIndoor: false,
    numberOfCourts: 2,
    operatingHours: { open: "06:00", close: "20:00", days: ALL_DAYS },
    amenities: ["Parking"],
    rating: 4.2,
    reviewCount: 9,
    isBookable: false,
  },
];

function dateStr(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return toDateStr(d); // local calendar date — matches the booking UI
}

/** Demo seed is destructive — only allow it against a local database. */
function assertLocalDb(uri: string) {
  const host = (uri.match(/^mongodb(?:\+srv)?:\/\/(?:[^@/]+@)?([^/?]+)/)?.[1] ?? "").toLowerCase();
  const isLocal = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|mongo)(:|$)/.test(host);
  if (!isLocal && process.env.ALLOW_REMOTE_SEED !== "1") {
    console.error(
      `✖ Refusing to seed a non-local database (host: ${host}).\n` +
        `  'npm run seed' wipes all collections — it's for local dev only.\n` +
        `  Point MONGODB_URI at localhost, or set ALLOW_REMOTE_SEED=1 to override.`
    );
    process.exit(1);
  }
}

async function main() {
  if (!MONGODB_URI) {
    console.error("✖ MONGODB_URI is not set. Add it to .env.local and retry.");
    process.exit(1);
  }
  assertLocalDb(MONGODB_URI);
  // Small pool: these scripts run sequentially, and against Atlas they'd
  // otherwise open the driver's default 100 connections on top of prod.
  await mongoose.connect(MONGODB_URI, { maxPoolSize: 5 });
  console.log("✔ connected to MongoDB");

  await Promise.all([
    Court.deleteMany({}),
    Booking.deleteMany({}),
    Payment.deleteMany({}),
    User.deleteMany({}),
    CourtUnit.deleteMany({}),
    Blackout.deleteMany({}),
    Review.deleteMany({}),
  ]);
  console.log("✔ cleared existing collections");

  // Build venues + their individual courts (units). Venue summary fields
  // (price/type/count) are denormalised from the units so search & cards work.
  const createdCourts = [];
  const unitsByCourt: Record<string, any[]> = {};
  for (const c of courts) {
    const unitSpecs = buildUnits(c);
    const venueIsIndoor = unitSpecs.some((u) => u.isIndoor);
    const fromPrice = Math.min(...unitSpecs.map((u) => u.pricing.day));

    const court = await Court.create({
      ...c,
      isIndoor: venueIsIndoor,
      surfaceType: unitSpecs[0].surfaceType,
      numberOfCourts: unitSpecs.length,
      pricePerHour: fromPrice,
      photos: [COURT_PHOTO, COURT_PHOTO, COURT_PHOTO, COURT_PHOTO],
      contactName: "Court Manager",
      contactPhone: "0917 123 4567",
      contactEmail: `hello@${c.slug}.ph`,
      gcashNumber: "0917 555 0123",
      gcashName: c.name,
      paymentMethods: [
        { type: "GCASH", accountName: c.name, accountNumber: "0917 555 0123" },
        {
          type: "QRPH",
          accountName: c.name,
          accountNumber: "0917 555 0123",
          qrUrl: "https://placehold.co/300x300/004B23/CCFF00/png?text=QRPH",
        },
      ],
      isActive: true,
    });
    createdCourts.push(court);

    // Discovery-only venues still list their courts but get no bookable slots.
    const units = await CourtUnit.insertMany(
      unitSpecs.map((u) => ({ ...u, courtId: court._id, isActive: true }))
    );
    unitsByCourt[String(court._id)] = units;
  }
  console.log(`✔ seeded ${createdCourts.length} venues with their courts (units)`);

  // Reviews — each court gets a handful; its rating + reviewCount are DERIVED
  // from them (recomputed below), so the cached fields on Court reflect reality.
  const REVIEWERS = [
    "Miguel Santos", "Andrea Reyes", "Paolo Cruz", "Bea Villanueva", "Carlo Mendoza",
    "Isabella Tan", "Rafael Lim", "Nicole Garcia", "Diego Ramos", "Sophia Uy",
    "Marco dela Cruz", "Kyla Fernandez", "Enzo Aquino", "Trisha Gonzales", "Josh Navarro",
    "Camille Ong", "Gabriel Yu", "Patricia Sy", "Leandro Chua", "Mika Bautista",
  ];
  const COMMENTS = [
    "Great courts and super easy to book — will play here again.",
    "Well-maintained surface and friendly staff.",
    "Booking was smooth and the lights are perfect for night games.",
    "Clean facilities and fair pricing. Highly recommend.",
    "Courts play true and parking was convenient.",
    "Paddle rental saved me since I forgot mine. Nice touch.",
    "Loved the vibe — good for casual games with friends.",
    "Payment was verified quickly and the slot was confirmed right away.",
    "Solid indoor setup with great ventilation.",
    "A bit busy on weekends but worth it for the quality.",
    "Staff were accommodating and the courts were spotless.",
    "Best pickleball spot in the area, hands down.",
  ];
  const RATINGS = [5, 5, 5, 4, 4, 4, 3, 5, 4, 5]; // weighted toward 4–5
  const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

  let reviewTotal = 0;
  for (const court of createdCourts) {
    const n = 8 + Math.floor(Math.random() * 9); // 8–16 reviews
    const names = [...REVIEWERS].sort(() => Math.random() - 0.5).slice(0, n);
    const docs = names.map((name) => {
      const createdAt = new Date(Date.now() - (1 + Math.floor(Math.random() * 160)) * 86_400_000);
      return { courtId: court._id, playerName: name, rating: pick(RATINGS), comment: pick(COMMENTS), createdAt, updatedAt: createdAt };
    });
    await Review.insertMany(docs);
    reviewTotal += docs.length;

    // Derive rating (1-decimal average) + reviewCount from the reviews.
    const [agg] = await Review.aggregate<{ avg: number; count: number }>([
      { $match: { courtId: court._id } },
      { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
    ]);
    court.rating = agg ? Math.round(agg.avg * 10) / 10 : 0;
    court.reviewCount = agg ? agg.count : 0;
    await court.save();
  }
  console.log(`✔ seeded ${reviewTotal} reviews and derived court ratings`);

  // Platform admin (no court) + one owner per bookable court.
  const passwordHash = await bcrypt.hash("PickleWhere!!!!", 10);
  await User.create({
    email: "adminpicklewhere@gmail.com",
    passwordHash,
    role: "ADMIN",
    name: "Platform Admin",
  });

  // Demo player account for quick login testing.
  await User.create({
    email: "jestergatchalian@gmail.com",
    passwordHash: await bcrypt.hash("kentucky123", 10),
    role: "PLAYER",
    name: "Jester Gatchalian",
    isActive: true,
  });
  console.log("✔ seeded player login (jestergatchalian@gmail.com · kentucky123)");

  const bookableCourts = createdCourts.filter((c) => c.isBookable);
  for (const court of bookableCourts) {
    const owner = await User.create({
      courtId: court._id,
      email: `owner@${court.slug}.ph`,
      passwordHash,
      role: "OWNER",
      name: `${court.name} Owner`,
    });
    court.adminId = owner._id;
  }
  await Promise.all(bookableCourts.map((c) => c.save()));
  const demoOwner = `owner@${bookableCourts[0].slug}.ph`;
  console.log(
    `✔ seeded admins (admin: adminpicklewhere@gmail.com · owner: ${demoOwner} · password: see passwordHash in scripts/seed.ts)`
  );

  // Availability is now derived from bookings + operating hours — no slot rows.

  // A sample PENDING booking + payment awaiting verification at the first venue.
  const venue = createdCourts.find((c) => c.isBookable)!;
  const firstUnit = unitsByCourt[String(venue._id)][0];
  const sampleHour = 10;
  const sampleAmount = priceForHour(firstUnit.pricing, sampleHour);
  const booking = await Booking.create({
    courtId: venue._id,
    unitId: firstUnit._id,
    unitLabel: firstUnit.label,
    bookingRef: generateBookingRef(),
    date: dateStr(1),
    startTime: `${sampleHour}:00`,
    endTime: `${sampleHour + 1}:00`,
    durationHours: 1,
    amount: sampleAmount,
    playerName: "Erina Seno",
    playerEmail: "paulseno550@gmail.com",
    playerPhone: "0917 222 3344",
    status: "PENDING",
  });
  const payment = await Payment.create({
    bookingId: booking._id,
    courtId: venue._id,
    amount: sampleAmount,
    gcashRef: "7000000231",
    screenshotUrl: "https://placehold.co/600x800/004B23/CCFF00/png?text=GCash+Receipt",
    status: "PENDING",
  });
  booking.paymentId = payment._id;
  await booking.save();
  console.log(`✔ seeded sample pending booking ${booking.bookingRef}`);

  await mongoose.disconnect();
  console.log("\n🎉 Seed complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
