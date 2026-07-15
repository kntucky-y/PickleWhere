import mongoose, { Schema, Document } from "mongoose";

export type BookingStatus = "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED";

export interface IBooking extends Document {
  courtId: mongoose.Types.ObjectId;
  unitId: mongoose.Types.ObjectId; // the individual court booked
  unitLabel?: string; // snapshot of the unit label at booking time
  bookingRef: string;
  date: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  amount: number;
  // Optional link to a registered player account; guests leave this empty.
  playerId?: mongoose.Types.ObjectId;
  playerName: string;
  playerEmail: string;
  playerPhone: string;
  status: BookingStatus;
  // Derived from status (true unless CANCELLED). Backs the double-booking guard
  // index below, since a partial filter can't express `status != CANCELLED`.
  active: boolean;
  paymentId?: mongoose.Types.ObjectId;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const BookingSchema = new Schema<IBooking>(
  {
    courtId: { type: Schema.Types.ObjectId, ref: "Court", required: true },
    unitId: { type: Schema.Types.ObjectId, ref: "CourtUnit", required: true },
    unitLabel: { type: String },
    bookingRef: { type: String, required: true, unique: true },
    date: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    durationHours: { type: Number, default: 1 },
    amount: { type: Number, required: true },
    playerId: { type: Schema.Types.ObjectId, ref: "User" },
    playerName: { type: String, required: true },
    playerEmail: { type: String, required: true },
    playerPhone: { type: String, required: true },
    status: {
      type: String,
      enum: ["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED"],
      default: "PENDING",
    },
    active: { type: Boolean, default: true },
    paymentId: { type: Schema.Types.ObjectId, ref: "Payment" },
    notes: { type: String },
  },
  { timestamps: true }
);

// Keep `active` in sync with status on every save (create + status changes).
BookingSchema.pre<IBooking>("save", function () {
  this.active = this.status !== "CANCELLED";
});

BookingSchema.index({ playerEmail: 1 });
BookingSchema.index({ courtId: 1, status: 1 });
// Drives availability lookups (which hours are taken for a unit on a date).
BookingSchema.index({ unitId: 1, date: 1, status: 1 });
// DB-level double-booking guard: no two ACTIVE bookings may share the same
// (unit, date, start hour). Partial on `active` so cancelled bookings free the
// slot. Backstops the app-level availability re-check against races on the exact
// start hour (multi-hour partial overlaps are still caught by that live check).
BookingSchema.index(
  { unitId: 1, date: 1, startTime: 1 },
  { unique: true, partialFilterExpression: { active: true } }
);

export default mongoose.models.Booking ||
  mongoose.model<IBooking>("Booking", BookingSchema);
