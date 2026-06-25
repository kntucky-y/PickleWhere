/**
 * Seed script — populates demo data so every page has something to show.
 * Run with: npm run seed   (requires MONGODB_URI in .env.local)
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import Court from "../models/Court";
import Slot from "../models/Slot";
import Booking from "../models/Booking";
import Payment from "../models/Payment";
import Admin from "../models/Admin";
import { generateBookingRef } from "../lib/utils";

const MONGODB_URI = process.env.MONGODB_URI;

const COURT_PHOTO =
  "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=1200&q=80";

const courts = [
  {
    name: "Smash Arena",
    slug: "smash-arena",
    description:
      "A brightly lit indoor facility with four pro hardwood courts, air-conditioning, and a full pro shop. Cebu City's premier competitive pickleball venue.",
    address: "123 Osmeña Blvd, Cebu City",
    city: "Cebu City",
    municipality: "Cebu City",
    coordinates: { lat: 10.3157, lng: 123.8854 },
    pricePerHour: 200,
    surfaceType: "wood" as const,
    isIndoor: true,
    numberOfCourts: 4,
    operatingHours: { open: "06:00", close: "22:00", days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] },
    amenities: ["Parking", "Air-conditioned", "Restrooms", "Paddle Rental", "Water Station", "Pro Shop"],
    rating: 4.9,
    reviewCount: 38,
    isBookable: true,
  },
  {
    name: "Net Gain Courts",
    slug: "net-gain-courts",
    description:
      "Outdoor acrylic courts under the Cebu sun with night lighting for evening play. Relaxed, community-driven, and great value.",
    address: "456 AS Fortuna St, Mandaue City",
    city: "Mandaue City",
    municipality: "Mandaue City",
    coordinates: { lat: 10.3236, lng: 123.9223 },
    pricePerHour: 150,
    surfaceType: "acrylic" as const,
    isIndoor: false,
    numberOfCourts: 2,
    operatingHours: { open: "07:00", close: "21:00", days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] },
    amenities: ["Parking", "Lights", "Water Station"],
    rating: 4.7,
    reviewCount: 24,
    isBookable: true,
  },
  {
    name: "Dink House",
    slug: "dink-house",
    description:
      "A modern semi-covered facility with premium synthetic surfaces, an on-site cafe, and showers. Professional play in Lapu-Lapu.",
    address: "789 ML Quezon Hwy, Lapu-Lapu City",
    city: "Lapu-Lapu City",
    municipality: "Lapu-Lapu City",
    coordinates: { lat: 10.3103, lng: 123.9494 },
    pricePerHour: 300,
    surfaceType: "synthetic" as const,
    isIndoor: true,
    numberOfCourts: 3,
    operatingHours: { open: "06:00", close: "23:00", days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] },
    amenities: ["Parking", "Air-conditioned", "Paddle Rental", "Cafe", "Showers"],
    rating: 4.8,
    reviewCount: 41,
    isBookable: true,
  },
  {
    // Discovery-only: operator hasn't joined PickleWhere — shows on the map but
    // cannot be booked. Demonstrates the "nearby courts without bookings" case.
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
    operatingHours: { open: "06:00", close: "20:00", days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] },
    amenities: ["Parking"],
    rating: 4.2,
    reviewCount: 9,
    isBookable: false,
  },
];

function dateStr(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

async function main() {
  if (!MONGODB_URI) {
    console.error("✖ MONGODB_URI is not set. Add it to .env.local and retry.");
    process.exit(1);
  }
  await mongoose.connect(MONGODB_URI);
  console.log("✔ connected to MongoDB");

  await Promise.all([
    Court.deleteMany({}),
    Slot.deleteMany({}),
    Booking.deleteMany({}),
    Payment.deleteMany({}),
    Admin.deleteMany({}),
  ]);
  console.log("✔ cleared existing collections");

  const createdCourts = [];
  for (const c of courts) {
    const court = await Court.create({
      ...c,
      photos: [COURT_PHOTO, COURT_PHOTO, COURT_PHOTO, COURT_PHOTO],
      contactName: "Court Manager",
      contactPhone: "0917 123 4567",
      contactEmail: `hello@${c.slug}.ph`,
      gcashNumber: "0917 555 0123",
      gcashName: c.name,
      isActive: true,
    });
    createdCourts.push(court);
  }
  console.log(`✔ seeded ${createdCourts.length} courts`);

  // Owner + staff admin for the first bookable court (Smash Arena).
  const passwordHash = await bcrypt.hash("password123", 10);
  const owner = await Admin.create({
    courtId: createdCourts[0]._id,
    email: "owner@smasharena.ph",
    passwordHash,
    role: "OWNER",
    name: "Alex Owner",
  });
  await Admin.create({
    courtId: createdCourts[0]._id,
    email: "staff@smasharena.ph",
    passwordHash,
    role: "STAFF",
    name: "Sam Staff",
  });
  // Owners for the other two bookable courts.
  for (const court of createdCourts.slice(1, 3)) {
    await Admin.create({
      courtId: court._id,
      email: `owner@${court.slug}.ph`,
      passwordHash,
      role: "OWNER",
      name: `${court.name} Owner`,
    });
    court.adminId = owner._id;
  }
  createdCourts[0].adminId = owner._id;
  await Promise.all(createdCourts.slice(0, 3).map((c) => c.save()));
  console.log("✔ seeded admins (login: owner@smasharena.ph / password123)");

  // Slots: hourly, today → +13 days, for the 3 bookable courts.
  const slotsByCourt: Record<string, any[]> = {};
  for (const court of createdCourts.filter((c) => c.isBookable)) {
    const [openH] = court.operatingHours.open.split(":").map(Number);
    const [closeH] = court.operatingHours.close.split(":").map(Number);
    const docs = [];
    for (let day = 0; day < 14; day++) {
      for (let h = openH; h < closeH; h++) {
        // make a couple of slots "taken" deterministically for realism
        const taken = (h === 9 || h === 16) && day < 3;
        docs.push({
          courtId: court._id,
          date: dateStr(day),
          startTime: `${String(h).padStart(2, "0")}:00`,
          endTime: `${String(h + 1).padStart(2, "0")}:00`,
          durationHours: 1,
          maxBookings: court.numberOfCourts,
          currentBookings: taken ? court.numberOfCourts : 0,
          isAvailable: !taken,
          price: court.pricePerHour,
        });
      }
    }
    const created = await Slot.insertMany(docs);
    slotsByCourt[String(court._id)] = created;
  }
  console.log("✔ seeded slots (14 days, hourly)");

  // A sample PENDING booking + payment awaiting verification at Smash Arena.
  const smash = createdCourts[0];
  const sampleSlot = slotsByCourt[String(smash._id)].find(
    (s) => s.date === dateStr(1) && s.startTime === "10:00"
  );
  const booking = await Booking.create({
    courtId: smash._id,
    slotId: sampleSlot._id,
    bookingRef: generateBookingRef(),
    date: sampleSlot.date,
    startTime: sampleSlot.startTime,
    endTime: sampleSlot.endTime,
    durationHours: 1,
    amount: smash.pricePerHour,
    playerName: "Lady Cruz",
    playerEmail: "lady@example.com",
    playerPhone: "0917 222 3344",
    status: "PENDING",
  });
  const payment = await Payment.create({
    bookingId: booking._id,
    courtId: smash._id,
    amount: smash.pricePerHour,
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
