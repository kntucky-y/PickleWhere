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
    paymentId: { type: Schema.Types.ObjectId, ref: "Payment" },
    notes: { type: String },
  },
  { timestamps: true }
);

BookingSchema.index({ playerEmail: 1 });
BookingSchema.index({ courtId: 1, status: 1 });
// Drives availability lookups (which hours are taken for a unit on a date).
BookingSchema.index({ unitId: 1, date: 1, status: 1 });

export default mongoose.models.Booking ||
  mongoose.model<IBooking>("Booking", BookingSchema);
